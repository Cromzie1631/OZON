import type { Context } from "grammy";
import { getRole } from "../../config.js";

export function authMiddleware() {
  return async (ctx: Context, next: () => Promise<void>) => {
    const userId = ctx.from?.id;
    if (!userId) {
      await ctx.reply("Не удалось определить пользователя.");
      return;
    }
    (ctx as Context & { userId: number; userRole: ReturnType<typeof getRole> }).userId = userId;
    (ctx as Context & { userId: number; userRole: ReturnType<typeof getRole> }).userRole = getRole(userId);
    await next();
  };
}
