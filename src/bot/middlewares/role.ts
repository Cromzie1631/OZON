import type { Context } from "grammy";

type Role = "ADMIN" | "MANAGER" | "STAFF";

export function requireRole(...roles: Role[]) {
  return async (ctx: Context & { userRole?: Role }, next: () => Promise<void>) => {
    const role = ctx.userRole;
    if (!role) {
      await ctx.reply("Доступ запрещён.");
      return;
    }
    if (roles.includes(role)) {
      await next();
    } else {
      await ctx.reply("У вас нет доступа к этой команде.");
    }
  };
}
