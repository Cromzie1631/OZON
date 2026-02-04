import { readFileSync } from "node:fs";
import { google } from "googleapis";
import { config } from "../config.js";
import { logger } from "../logger.js";
import type { ItemRow } from "../types/index.js";
import { ITEMS_HEADERS } from "../types/index.js";

let sheets: ReturnType<typeof google.sheets> | null = null;

function getSheets() {
  if (!sheets) {
    if (!config.GOOGLE_SHEET_ID || !config.GOOGLE_SERVICE_ACCOUNT_JSON) {
      throw new Error("GOOGLE_SHEET_ID and GOOGLE_SERVICE_ACCOUNT_JSON required");
    }

    let credentials: Record<string, unknown>;
    try {
      const json =
        config.GOOGLE_SERVICE_ACCOUNT_JSON.startsWith("{") ||
        config.GOOGLE_SERVICE_ACCOUNT_JSON.startsWith("base64:")
          ? config.GOOGLE_SERVICE_ACCOUNT_JSON.startsWith("base64:")
            ? JSON.parse(
                Buffer.from(
                  config.GOOGLE_SERVICE_ACCOUNT_JSON.replace(/^base64:/, ""),
                  "base64"
                ).toString()
              )
            : JSON.parse(config.GOOGLE_SERVICE_ACCOUNT_JSON)
            : JSON.parse(
                readFileSync(config.GOOGLE_SERVICE_ACCOUNT_JSON, "utf8")
              );
      credentials = json as Record<string, unknown>;
    } catch (err) {
      logger.error({ err }, "Failed to parse Google credentials");
      throw err;
    }

    const auth = new google.auth.GoogleAuth({
      credentials,
      scopes: ["https://www.googleapis.com/auth/spreadsheets"],
    });

    sheets = google.sheets({ version: "v4", auth });
  }
  return sheets;
}

const SPREADSHEET_ID = () => config.GOOGLE_SHEET_ID!;

export async function appendRow(sheetName: string, values: unknown[]): Promise<void> {
  const s = getSheets();
  await s.spreadsheets.values.append({
    spreadsheetId: SPREADSHEET_ID(),
    range: `${sheetName}!A:Z`,
    valueInputOption: "USER_ENTERED",
    insertDataOption: "INSERT_ROWS",
    requestBody: { values: [values] },
  });
}

export async function getRows(sheetName: string, range?: string): Promise<unknown[][]> {
  const s = getSheets();
  const r = range ?? `${sheetName}!A:Z`;
  const res = await s.spreadsheets.values.get({
    spreadsheetId: SPREADSHEET_ID(),
    range: r,
  });
  return res.data.values ?? [];
}

export async function updateRow(
  sheetName: string,
  rowIndex: number,
  values: unknown[]
): Promise<void> {
  const s = getSheets();
  await s.spreadsheets.values.update({
    spreadsheetId: SPREADSHEET_ID(),
    range: `${sheetName}!A${rowIndex}:${String.fromCharCode(65 + values.length - 1)}${rowIndex}`,
    valueInputOption: "USER_ENTERED",
    requestBody: { values: [values] },
  });
}

export function itemToRow(item: ItemRow): unknown[] {
  return ITEMS_HEADERS.map((h) => {
    const v = item[h as keyof ItemRow];
    if (v === undefined || v === null) return "";
    if (Array.isArray(v)) return v.join(", ");
    if (typeof v === "object") return JSON.stringify(v);
    return String(v);
  });
}

export function rowToItem(row: unknown[], headers: string[]): Partial<ItemRow> {
  const item: Record<string, unknown> = {};
  headers.forEach((h, i) => {
    const v = row[i];
    if (v === "" || v === undefined) return;
    if (h === "year" || h === "pages" || h === "price" || h === "vat" || h === "weightG" || h === "widthMm" || h === "heightMm" || h === "lengthMm" || h === "quantity") {
      item[h] = Number(v);
    } else if (h === "createdBy") {
      item[h] = Number(v);
    } else {
      item[h] = v;
    }
  });
  return item as Partial<ItemRow>;
}

export async function getItems(): Promise<ItemRow[]> {
  const rows = await getRows("items");
  if (rows.length < 2) return [];
  const headers = rows[0] as string[];
  const items: ItemRow[] = [];
  for (let i = 1; i < rows.length; i++) {
    const item = rowToItem(rows[i] as unknown[], headers) as ItemRow;
    if (item.sku) {
      item.id = String(i + 1);
      items.push(item);
    }
  }
  return items;
}

export async function getItemBySheetRow(sheetRow: number): Promise<ItemRow | null> {
  const rows = await getRows("items");
  if (sheetRow < 2 || sheetRow > rows.length) return null;
  const headers = (rows[0] ?? ITEMS_HEADERS) as string[];
  const item = rowToItem(rows[sheetRow - 1] as unknown[], headers) as ItemRow;
  return item.sku ? item : null;
}

export async function addItem(item: ItemRow): Promise<number> {
  const row = itemToRow(item);
  await appendRow("items", row);
  const rows = await getRows("items");
  return rows.length;
}

export async function updateItem(sheetRowIndex: number, item: Partial<ItemRow>): Promise<void> {
  const rows = await getRows("items");
  if (sheetRowIndex < 2 || sheetRowIndex > rows.length) throw new Error("Invalid row index");
  const headers = (rows[0] ?? ITEMS_HEADERS) as string[];
  const existing = rows[sheetRowIndex - 1] as unknown[];
  const updated = headers.map((h, i) => {
    const v = item[h as keyof ItemRow];
    if (v !== undefined) return v;
    return existing[i] ?? "";
  });
  await updateRow("items", sheetRowIndex, updated);
}

export async function auditLog(
  userId: number,
  action: string,
  details: string,
  itemId?: string
): Promise<void> {
  await appendRow("audit", [
    new Date().toISOString(),
    userId,
    action,
    details,
    itemId ?? "",
  ]);
}

export async function exportLog(
  userId: number,
  count: number,
  fileUrl: string
): Promise<void> {
  await appendRow("exports", [new Date().toISOString(), userId, count, fileUrl]);
}

export async function getSettings(): Promise<Record<string, string>> {
  const rows = await getRows("settings");
  const out: Record<string, string> = {};
  for (let i = 1; i < rows.length; i++) {
    const [key, val] = rows[i] as [string?, string?];
    if (key && val) out[key] = val;
  }
  return out;
}

export async function getDicts(): Promise<Record<string, Record<string, string>>> {
  const rows = await getRows("dicts");
  const out: Record<string, Record<string, string>> = {};
  let currentKey = "";
  for (let i = 1; i < rows.length; i++) {
    const [key, fromVal, toVal] = rows[i] as [string?, string?, string?];
    if (key) currentKey = key;
    if (currentKey && fromVal && toVal) {
      if (!out[currentKey]) out[currentKey] = {};
      out[currentKey][fromVal] = toVal;
    }
  }
  return out;
}
