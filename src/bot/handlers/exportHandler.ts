import type { Context } from "grammy";
import { getItems } from "../../services/sheets.js";
import { updateItem, exportLog } from "../../services/sheets.js";
import { generateOzonXlsx } from "../../export/ozonXlsx.js";
import { uploadFile } from "../../services/s3.js";
import { InputFile } from "grammy";
import { randomUUID } from "node:crypto";

export async function handleExport(ctx: Context & { userId: number }) {
  await ctx.reply("⏳ Готовлю экспорт...");

  let items: Awaited<ReturnType<typeof getItems>> = [];
  try {
    items = await getItems();
  } catch (err) {
    await ctx.reply("Ошибка доступа к Google Sheets.");
    return;
  }

  const ready = items.filter((it) => it.status === "READY_FOR_EXPORT");
  if (ready.length === 0) {
    await ctx.reply("Нет позиций со статусом READY_FOR_EXPORT для экспорта.");
    return;
  }

  const buffer = await generateOzonXlsx(ready);
  const filename = `ozon_export_${new Date().toISOString().slice(0, 10)}.xlsx`;

  await ctx.replyWithDocument(new InputFile(buffer, filename), {
    caption: `Экспорт: ${ready.length} позиций`,
  });

  const key = `exports/${ctx.userId}/${randomUUID()}.xlsx`;
  let fileUrl = "";
  try {
    fileUrl = await uploadFile(key, buffer, "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
  } catch {
    fileUrl = "upload_failed";
  }

  try {
    await exportLog(ctx.userId, ready.length, fileUrl);
  } catch {
    // ignore
  }

  for (const item of ready) {
    const sheetRow = item.id ? parseInt(item.id, 10) : 0;
    if (sheetRow >= 2) {
      try {
        await updateItem(sheetRow, { status: "EXPORTED" as const });
      } catch {
        // ignore
      }
    }
  }

  await ctx.reply(`✅ Экспорт завершён. Помечено ${ready.length} записей как EXPORTED.`);
}
