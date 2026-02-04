import type { Conversation } from "@grammyjs/conversations";
import type { Context } from "grammy";
import { getItems, updateItem } from "../../services/sheets.js";
import { auditLog } from "../../services/sheets.js";
import { getMainMenu } from "../menu.js";

export async function changeLocationConversation(
  conversation: Conversation<Context & { userId: number }>,
  ctx: Context & { userId: number }
) {
  await ctx.reply("📦 Введите ISBN, EAN или SKU книги:", {
    reply_markup: { remove_keyboard: true },
  });

  const queryCtx = await conversation.waitFor(":text");
  const query = (queryCtx.message?.text ?? "").trim();
  if (!query) {
    await ctx.reply("Пустой запрос.");
    return;
  }

  let items: Awaited<ReturnType<typeof getItems>> = [];
  try {
    items = await getItems();
  } catch {
    await ctx.reply("Ошибка доступа к базе.");
    return;
  }

  const q = query.toLowerCase();
  const item = items.find(
    (it) =>
      it.sku?.toLowerCase() === q ||
      it.isbn === query ||
      it.ean === query
  );

  if (!item) {
    await ctx.reply("Книга не найдена.");
    return;
  }

  await ctx.reply(
    `Найдена: ${item.title ?? item.sku}\n\nВведите новое место (Стеллаж/Ячейка/Коробка):`
  );

  const placeCtx = await conversation.waitFor(":text");
  const place = (placeCtx.message?.text ?? "").trim();

  const { getRows } = await import("../../services/sheets.js");
  const rows = await getRows("items");
  const headers = rows[0] as string[];
  const skuCol = headers.indexOf("sku");
  const arrIndex = rows.findIndex((r, i) => i > 0 && (r as unknown[])[skuCol] === item.sku);
  if (arrIndex < 1) {
    await ctx.reply("Ошибка: строка не найдена.");
    return;
  }
  const sheetRowIndex = arrIndex + 1;

  const text = place.toLowerCase();
  const updates: Record<string, string | undefined> = {};
  if (text.includes("стеллаж")) updates.shelf = place;
  else if (text.includes("ячейк") || text.includes("яч")) updates.cell = place;
  else if (text.includes("коробк")) updates.box = place;
  else updates.shelf = place;

  try {
    await updateItem(sheetRowIndex, updates);
    await auditLog(ctx.userId, "CHANGE_LOCATION", JSON.stringify({ sku: item.sku, ...updates }), item.sku);
  } catch (err) {
    await ctx.reply("Ошибка обновления.");
    return;
  }

  await ctx.reply(`✅ Место обновлено: ${place}`, {
    reply_markup: { keyboard: getMainMenu(ctx).keyboard },
  });
}
