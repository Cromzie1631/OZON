import { Bot, session } from "grammy";
import { conversations, createConversation } from "@grammyjs/conversations";
import { config } from "../config.js";
import { logger } from "../logger.js";
import { authMiddleware } from "./middlewares/auth.js";
import { requireRole } from "./middlewares/role.js";
import { getMainMenu } from "./menu.js";
import { addBookConversation } from "./conversations/addBook.js";
import { searchConversation } from "./conversations/searchConversation.js";
import { changeLocationConversation } from "./conversations/changeLocation.js";
import { handleExport } from "./handlers/exportHandler.js";
import { handleReports } from "./handlers/reportsHandler.js";
import { handleAdmin } from "./handlers/adminHandler.js";
import { initSheets } from "../services/initSheets.js";

export function createBot() {
  const bot = new Bot(config.TELEGRAM_BOT_TOKEN);

  bot.use(session({ initial: () => ({}) }));
  bot.use(conversations());
  bot.use(authMiddleware());

  bot.use(createConversation(addBookConversation));
  bot.use(createConversation(searchConversation));
  bot.use(createConversation(changeLocationConversation));

  bot.command("start", async (ctx) => {
    await ctx.reply("📚 BookOzonCabinet — личный кабинет для обработки книг.", {
      reply_markup: { keyboard: getMainMenu(ctx).keyboard },
    });
  });

  bot.hears("➕ Добавить книгу", async (ctx) => {
    await ctx.conversation.enter("addBookConversation");
  });

  bot.hears("🔎 Поиск", async (ctx) => {
    await ctx.conversation.enter("searchConversation");
  });

  bot.hears("📦 Изменить место", async (ctx) => {
    await ctx.conversation.enter("changeLocationConversation");
  });

  bot.hears("📤 Экспорт Ozon", requireRole("MANAGER", "ADMIN"), async (ctx) => {
    await handleExport(ctx);
  });

  bot.hears("📊 Отчёты", requireRole("MANAGER", "ADMIN"), async (ctx) => {
    await handleReports(ctx);
  });

  bot.hears("⚙️ Админка", requireRole("ADMIN"), async (ctx) => {
    await handleAdmin(ctx);
  });

  bot.command("init_sheets", requireRole("ADMIN"), async (ctx) => {
    try {
      await initSheets();
      await ctx.reply("✅ Листы созданы/обновлены.");
    } catch (err) {
      logger.error({ err }, "init_sheets failed");
      await ctx.reply(`Ошибка: ${(err as Error).message}`);
    }
  });

  bot.catch((err) => {
    logger.error({ err }, "Bot error");
  });

  return bot;
}
