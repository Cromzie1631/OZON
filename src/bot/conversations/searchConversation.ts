import type { Conversation } from "@grammyjs/conversations";
import type { Context } from "grammy";
import { getItems } from "../../services/sheets.js";
import { getMainMenu, getCardActions } from "../menu.js";
import { InlineKeyboard } from "grammy";

export async function searchConversation(
  conversation: Conversation<Context & { userId: number }>,
  ctx: Context & { userId: number }
) {
  await ctx.reply("🔎 Введите запрос (ISBN, SKU, название, автор, издательство или место):", {
    reply_markup: { remove_keyboard: true },
  });

  const queryCtx = await conversation.waitFor(":text");
  const query = (queryCtx.message?.text ?? "").trim().toLowerCase();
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

  const filtered = items.filter((it) => {
    const s = [
      it.isbn,
      it.ean,
      it.sku,
      it.title,
      it.authors,
      it.publisher,
      it.shelf,
      it.cell,
      it.box,
    ]
      .filter(Boolean)
      .join(" ")
      .toLowerCase();
    return s.includes(query);
  });

  const top = filtered.slice(0, 10);
  if (top.length === 0) {
    await ctx.reply("Ничего не найдено.");
    return;
  }

  if (top.length === 1) {
    await showCard(ctx, top[0]);
    return;
  }

  const keyboard = new InlineKeyboard();
  for (let i = 0; i < Math.min(top.length, 10); i++) {
    const it = top[i];
    keyboard.text(
      `${i + 1}. ${(it.title ?? it.sku ?? "?").slice(0, 40)}`,
      `card:${it.sku}`
    );
    if (i < top.length - 1) keyboard.row();
  }

  await ctx.reply(`Найдено ${filtered.length}. Выберите:`, {
    reply_markup: keyboard,
  });

  const choice = await conversation.waitFor("callback_query:data");
  const data = choice.callbackQuery?.data ?? "";
  const sku = data.replace("card:", "");
  const item = items.find((it) => it.sku === sku);
  if (item) {
    await choice.answerCallbackQuery();
    await showCard(choice, item);
  }
}

async function showCard(
  ctx: Context & { userId?: number },
  item: {
    sku?: string;
    title?: string;
    authors?: string;
    publisher?: string;
    isbn?: string;
    shelf?: string;
    cell?: string;
    box?: string;
    status?: string;
    photoMainUrl?: string;
    price?: number;
  }
) {
  const place = [item.shelf, item.cell, item.box].filter(Boolean).join(", ") || "—";
  const card = [
    `📚 ${item.title ?? "—"}`,
    `✍️ ${item.authors ?? "—"}`,
    `🏢 ${item.publisher ?? "—"}`,
    `📖 ISBN: ${item.isbn ?? "—"}`,
    `📍 Место: ${place}`,
    `📦 Статус: ${item.status ?? "—"}`,
    `💰 Цена: ${item.price ?? "—"} ₽`,
  ].join("\n");

  const opts: { caption?: string; reply_markup?: { keyboard: string[][] } } = {
    caption: card,
    reply_markup: { keyboard: getCardActions().keyboard },
  };

  if (item.photoMainUrl) {
    await ctx.replyWithPhoto(item.photoMainUrl, opts);
  } else {
    await ctx.reply(card, { reply_markup: { keyboard: getCardActions().keyboard } });
  }
}
