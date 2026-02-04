import type { Conversation } from "@grammyjs/conversations";
import type { Context } from "grammy";
import { uploadFile } from "../../services/s3.js";
import { addPipelineJob, getJob } from "../../queue/index.js";
import { addItem, auditLog, getItems, getSettings } from "../../services/sheets.js";
import { getMainMenu, getConfirmButtons, getPackageButtons, getVatButtons } from "../menu.js";
import { logger } from "../../logger.js";
import type { ItemRow, ItemStatus } from "../../types/index.js";
import { randomUUID } from "node:crypto";

interface AddBookSession {
  photoCover?: string;
  photoBack?: string;
  photoOther?: string;
  imageUrls: string[];
  metadata?: Record<string, unknown>;
  evidence?: Array<{ url: string; score: number }>;
  status?: ItemStatus;
  conflicts?: string[];
  shelf?: string;
  cell?: string;
  box?: string;
  packageType?: string;
  sku?: string;
  price?: number;
  vat?: number;
  weightG?: number;
  widthMm?: number;
  heightMm?: number;
  lengthMm?: number;
  jobId?: string;
}

const DEFAULT_PACKAGES: Record<string, { w: number; width: number; height: number; length: number }> = {
  S: { w: 200, width: 150, height: 20, length: 210 },
  M: { w: 400, width: 200, height: 30, length: 280 },
  L: { w: 800, width: 250, height: 40, length: 350 },
  XL: { w: 1500, width: 300, height: 50, length: 400 },
};

async function getPackageDefaults(): Promise<typeof DEFAULT_PACKAGES> {
  try {
    const s = await getSettings();
    const out = { ...DEFAULT_PACKAGES };
    for (const k of ["S", "M", "L", "XL"]) {
      const w = s[`package_${k}_weight`] ?? s[`package_${k.toLowerCase()}_weight`];
      const width = s[`package_${k}_width`] ?? s[`package_${k.toLowerCase()}_width`];
      const height = s[`package_${k}_height`] ?? s[`package_${k.toLowerCase()}_height`];
      const length = s[`package_${k}_length`] ?? s[`package_${k.toLowerCase()}_length`];
      if (w) out[k].w = parseInt(w, 10);
      if (width) out[k].width = parseInt(width, 10);
      if (height) out[k].height = parseInt(height, 10);
      if (length) out[k].length = parseInt(length, 10);
    }
    return out;
  } catch {
    return DEFAULT_PACKAGES;
  }
}

export async function addBookConversation(
  conversation: Conversation<Context & { userId: number }>,
  ctx: Context & { userId: number }
) {
  const session: AddBookSession = { imageUrls: [] };

  await ctx.reply("📸 Отправьте фото обложки книги:", {
    reply_markup: { remove_keyboard: true },
  });

  const coverMsg = await conversation.waitFor(":photo");
  const coverPhoto = coverMsg.message?.photo?.at(-1);
  if (!coverPhoto) {
    await ctx.reply("Не получилось загрузить фото. Начните заново /start");
    return;
  }

  const coverFile = await coverMsg.getFile();
  const coverBuffer = await coverFile.download();
  const coverKey = `books/${ctx.userId}/${randomUUID()}.jpg`;
  session.photoCover = await uploadFile(coverKey, coverBuffer);
  session.imageUrls.push(session.photoCover);

  await ctx.reply("📸 Теперь отправьте фото задней обложки со штрихкодом:");

  const backMsg = await conversation.waitFor(":photo");
  const backPhoto = backMsg.message?.photo?.at(-1);
  if (!backPhoto) {
    await ctx.reply("Не получилось. Начните заново /start");
    return;
  }

  const backFile = await backMsg.getFile();
  const backBuffer = await backFile.download();
  const backKey = `books/${ctx.userId}/${randomUUID()}.jpg`;
  session.photoBack = await uploadFile(backKey, backBuffer);
  session.imageUrls.push(session.photoBack);

  await ctx.reply("📸 Опционально: фото выходных данных (если ISBN не читается). Или нажмите /skip");

  const otherCtx = await conversation.wait();
  if (otherCtx.message?.photo) {
    const otherPhoto = otherCtx.message.photo.at(-1);
    if (otherPhoto) {
      const otherFile = await otherCtx.getFile();
      const otherBuffer = await otherFile.download();
      const otherKey = `books/${ctx.userId}/${randomUUID()}.jpg`;
      session.photoOther = await uploadFile(otherKey, otherBuffer);
      session.imageUrls.push(session.photoOther);
    }
  }

  const jobId = randomUUID();
  session.jobId = jobId;

  await ctx.reply("⏳ Обрабатываю фото и ищу данные в интернете...");

  try {
    await addPipelineJob({
      jobId,
      imageUrls: session.imageUrls,
      chatId: ctx.chat!.id,
      userId: ctx.userId,
    });
  } catch (err) {
    logger.error({ err }, "Failed to add pipeline job");
    await ctx.reply("Ошибка очереди. Попробуйте позже.");
    return;
  }

  let result: { metadata: Record<string, unknown>; evidence: Array<{ url: string; score: number }>; status: ItemStatus; conflicts?: string[] } | null = null;
  for (let i = 0; i < 60; i++) {
    await new Promise((r) => setTimeout(r, 3000));
    const job = await getJob(jobId);
    const state = await job?.getState();
    if (state === "completed" && job?.returnvalue) {
      result = job.returnvalue as typeof result;
      break;
    }
    if (state === "failed") {
      await ctx.reply("Ошибка обработки. Попробуйте снова.");
      return;
    }
  }

  if (!result) {
    await ctx.reply("Таймаут обработки. Попробуйте позже.");
    return;
  }

  session.metadata = result.metadata as Record<string, unknown>;
  session.evidence = result.evidence;
  session.status = result.status;
  session.conflicts = result.conflicts;

  const isbn = (session.metadata?.isbn ?? session.metadata?.ean) as string | undefined;
  if (isbn) {
    try {
      const existing = await getItems();
      const dup = existing.find((it) => it.isbn === isbn || it.ean === isbn);
      if (dup) {
        await ctx.reply(
          `⚠️ Книга с ISBN ${isbn} уже есть в базе (${dup.sku}). Это новый экземпляр? Добавим как отдельную строку с новым SKU.`
        );
      }
    } catch {
      // ignore
    }
  }

  const m = session.metadata;
  const card = [
    "📋 Предпросмотр:",
    "",
    `📚 ${m.title ?? "—"}`,
    `✍️ ${Array.isArray(m.authors) ? m.authors.join(", ") : m.authors ?? "—"}`,
    `🏢 ${m.publisher ?? "—"}`,
    `📅 ${m.year ?? "—"}`,
    `📖 ISBN: ${m.isbn ?? m.ean ?? "—"}`,
    `📄 Страниц: ${m.pages ?? "—"}`,
    `📍 Направление: ${m.direction ?? "—"}`,
    "",
    session.conflicts?.length ? `⚠️ Замечания: ${session.conflicts.join("; ")}` : "",
  ]
    .filter(Boolean)
    .join("\n");

  const evidenceStr =
    session.evidence?.length && session.evidence[0]?.url
      ? `\n\n🔗 Источник: ${session.evidence[0].url}`
      : "";

  await ctx.reply(card + evidenceStr, {
    reply_markup: { keyboard: getConfirmButtons().keyboard },
  });

  let confirmed = false;
  let isRarity = false;

  while (!confirmed) {
    const choice = await conversation.waitFor(":text");
    const text = choice.message?.text ?? "";

    if (text === "✅ Подтвердить") {
      confirmed = true;
    } else if (text === "⚠️ Раритет/нет ISBN") {
      confirmed = true;
      isRarity = true;
      session.status = "NEEDS_CONFIRMATION";
    } else if (text === "✏️ Исправить поля" || text === "🔁 Повторить поиск") {
      await ctx.reply("Ручное редактирование метаданных — в разработке. Пока подтвердите как есть или отметьте раритет.");
    } else {
      await ctx.reply("Выберите действие кнопкой.");
    }
  }

  await ctx.reply('📍 Куда положили книгу? Введите: Стеллаж, Ячейка или Коробка (например: "Стеллаж A-1" или "Коробка 5"):', {
    reply_markup: { keyboard: getPackageButtons().keyboard },
  });

  const placeCtx = await conversation.waitFor(":text");
  const placeText = placeCtx.message?.text ?? "";

  if (["S", "M", "L", "XL"].includes(placeText)) {
    session.packageType = placeText;
    const defs = await getPackageDefaults();
    const def = defs[placeText];
    session.weightG = def.w;
    session.widthMm = def.width;
    session.heightMm = def.height;
    session.lengthMm = def.length;
  } else if (placeText.toLowerCase().includes("стеллаж")) {
    session.shelf = placeText;
  } else if (placeText.toLowerCase().includes("ячейк") || placeText.toLowerCase().includes("яч")) {
    session.cell = placeText;
  } else if (placeText.toLowerCase().includes("коробк")) {
    session.box = placeText;
  } else {
    session.shelf = placeText;
  }

  await ctx.reply("Введите SKU/Артикул (или /auto для автогенерации):", {
    reply_markup: { remove_keyboard: true },
  });

  const skuCtx = await conversation.waitFor(":text");
  const skuText = skuCtx.message?.text ?? "";

  if (skuText === "/auto") {
    const items = await getItems();
    const maxNum = items.reduce((acc, it) => {
      const m = it.sku?.match(/BOOK-(\d+)/);
      return m ? Math.max(acc, parseInt(m[1], 10)) : acc;
    }, 0);
    session.sku = `BOOK-${String(maxNum + 1).padStart(8, "0")}`;
  } else {
    session.sku = skuText || `BOOK-${Date.now()}`;
  }

  await ctx.reply("Введите цену (руб):");
  const priceCtx = await conversation.waitFor(":text");
  const priceNum = parseFloat(priceCtx.message?.text?.replace(",", ".") ?? "0");
  session.price = isNaN(priceNum) ? undefined : priceNum;

  await ctx.reply("Выберите НДС:", { reply_markup: { keyboard: getVatButtons().keyboard } });
  const vatCtx = await conversation.waitFor(":text");
  const vatText = vatCtx.message?.text ?? "";
  if (vatText.includes("0")) session.vat = 0;
  else if (vatText.includes("10")) session.vat = 10;
  else if (vatText.includes("20")) session.vat = 20;

  const now = new Date().toISOString();
  const item: ItemRow = {
    sku: session.sku!,
    status: session.status ?? "READY_FOR_EXPORT",
    isbn: (session.metadata?.isbn as string) ?? (session.metadata?.ean as string),
    ean: (session.metadata?.ean as string) ?? (session.metadata?.isbn as string),
    title: session.metadata?.title as string,
    authors: Array.isArray(session.metadata?.authors)
      ? (session.metadata.authors as string[]).join(", ")
      : (session.metadata?.authors as string),
    publisher: session.metadata?.publisher as string,
    year: session.metadata?.year as number,
    series: session.metadata?.series as string,
    language: session.metadata?.language as string,
    pages: session.metadata?.pages as number,
    format: session.metadata?.format as string,
    binding: session.metadata?.binding as string,
    annotation: session.metadata?.annotation as string,
    coverAuthor: session.metadata?.coverAuthor as string,
    direction: session.metadata?.direction as string,
    genre: session.metadata?.genre as string,
    price: session.price,
    vat: session.vat ?? 10,
    weightG: session.weightG,
    widthMm: session.widthMm,
    heightMm: session.heightMm,
    lengthMm: session.lengthMm,
    photoMainUrl: session.photoCover,
    photoBackUrl: session.photoBack,
    photoOtherUrl: session.photoOther,
    shelf: session.shelf,
    cell: session.cell,
    box: session.box,
    packageType: session.packageType,
    evidence: session.evidence ? JSON.stringify(session.evidence) : undefined,
    createdBy: ctx.userId,
    createdAt: now,
    updatedAt: now,
  };

  try {
    await addItem(item);
    await auditLog(ctx.userId, "ADD_ITEM", JSON.stringify({ sku: item.sku }), item.sku);
  } catch (err) {
    logger.error({ err }, "Failed to save item");
    await ctx.reply("Ошибка сохранения в Google Sheets. Проверьте настройки.");
    return;
  }

  await ctx.reply(
    `✅ Книга сохранена!\nSKU: ${item.sku}\nМесто: ${item.shelf ?? item.cell ?? item.box ?? "-"}`,
    { reply_markup: { keyboard: getMainMenu(ctx).keyboard } }
  );
}
