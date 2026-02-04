import type { Context } from "grammy";

export async function handleAdmin(ctx: Context & { userId: number }) {
  await ctx.reply(
    "⚙️ Админка\n\n" +
      "• /init_sheets — создать структуру листов в Google Sheet (только ADMIN)\n" +
      "• Управление пользователями — в разработке\n" +
      "• Настройки — в разработке"
  );
}
