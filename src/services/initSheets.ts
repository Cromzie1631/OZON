import { readFileSync } from "node:fs";
import { google } from "googleapis";
import { config } from "../config.js";
import { logger } from "../logger.js";
import { ITEMS_HEADERS } from "../types/index.js";

export async function initSheets(): Promise<void> {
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
        : JSON.parse(readFileSync(config.GOOGLE_SERVICE_ACCOUNT_JSON, "utf8"));
    credentials = json as Record<string, unknown>;
  } catch (err) {
    logger.error({ err }, "Failed to parse credentials");
    throw err;
  }

  const auth = new google.auth.GoogleAuth({
    credentials,
    scopes: ["https://www.googleapis.com/auth/spreadsheets"],
  });

  const sheets = google.sheets({ version: "v4", auth });
  const spreadsheetId = config.GOOGLE_SHEET_ID;
  const sheetNames = ["items", "audit", "exports", "dicts", "settings"];

  const { data } = await sheets.spreadsheets.get({ spreadsheetId });
  const existing = new Set((data.sheets ?? []).map((s) => s.properties?.title ?? ""));

  for (const name of sheetNames) {
    if (existing.has(name)) continue;
    await sheets.spreadsheets.batchUpdate({
      spreadsheetId,
      requestBody: {
        requests: [{ addSheet: { properties: { title: name } } }],
      },
    });
    existing.add(name);
  }

  await sheets.spreadsheets.values.update({
    spreadsheetId,
    range: "items!A1",
    valueInputOption: "USER_ENTERED",
    requestBody: { values: [ITEMS_HEADERS as unknown as string[]] },
  });

  await sheets.spreadsheets.values.update({
    spreadsheetId,
    range: "audit!A1",
    valueInputOption: "USER_ENTERED",
    requestBody: { values: [["timestamp", "userId", "action", "details", "itemId"]] },
  });

  await sheets.spreadsheets.values.update({
    spreadsheetId,
    range: "exports!A1",
    valueInputOption: "USER_ENTERED",
    requestBody: { values: [["timestamp", "userId", "count", "fileUrl"]] },
  });

  await sheets.spreadsheets.values.update({
    spreadsheetId,
    range: "dicts!A1",
    valueInputOption: "USER_ENTERED",
    requestBody: { values: [["key", "fromValue", "toValue"]] },
  });

  await sheets.spreadsheets.values.update({
    spreadsheetId,
    range: "settings!A1",
    valueInputOption: "USER_ENTERED",
    requestBody: {
      values: [
        ["key", "value"],
        ["package_S_weight", "200"],
        ["package_S_width", "150"],
        ["package_S_height", "20"],
        ["package_S_length", "210"],
        ["package_M_weight", "400"],
        ["package_M_width", "200"],
        ["package_M_height", "30"],
        ["package_M_length", "280"],
        ["package_L_weight", "800"],
        ["package_L_width", "250"],
        ["package_L_height", "40"],
        ["package_L_length", "350"],
        ["package_XL_weight", "1500"],
        ["package_XL_width", "300"],
        ["package_XL_height", "50"],
        ["package_XL_length", "400"],
        ["default_vat", "10"],
      ],
    },
  });
}
