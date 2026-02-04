import type { Context } from "grammy";
import { getItems } from "../../services/sheets.js";

export async function handleReports(ctx: Context & { userId: number }) {
  let items: Awaited<ReturnType<typeof getItems>> = [];
  try {
    items = await getItems();
  } catch {
    await ctx.reply("Ошибка доступа к базе.");
    return;
  }

  const now = new Date();
  const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const weekStart = new Date(todayStart);
  weekStart.setDate(weekStart.getDate() - 7);
  const monthStart = new Date(todayStart);
  monthStart.setMonth(monthStart.getMonth() - 1);

  const byStatus = (status: string) => items.filter((it) => it.status === status);
  const byPeriod = (start: Date) =>
    items.filter((it) => {
      const d = it.createdAt ? new Date(it.createdAt) : null;
      return d && d >= start;
    });

  const ready = byStatus("READY_FOR_EXPORT").length;
  const needsConfirm = byStatus("NEEDS_CONFIRMATION").length;
  const exported = byStatus("EXPORTED").length;

  const todayCount = byPeriod(todayStart).length;
  const weekCount = byPeriod(weekStart).length;
  const monthCount = byPeriod(monthStart).length;

  const byUser = new Map<number, number>();
  for (const it of items) {
    const uid = it.createdBy ?? 0;
    byUser.set(uid, (byUser.get(uid) ?? 0) + 1);
  }
  const topUsers = [...byUser.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5)
    .map(([id, c]) => `  • ${id}: ${c}`)
    .join("\n");

  const problematic = items
    .filter((it) => it.status === "NEEDS_CONFIRMATION")
    .slice(0, 10)
    .map((it) => `  • ${it.sku} - ${it.title ?? "?"}`)
    .join("\n");

  const byPlace = new Map<string, number>();
  for (const it of items) {
    const place = it.shelf ?? it.cell ?? it.box ?? "—";
    byPlace.set(place, (byPlace.get(place) ?? 0) + 1);
  }
  const placeDist = [...byPlace.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 10)
    .map(([p, c]) => `  • ${p}: ${c}`)
    .join("\n");

  const report = [
    "📊 ОТЧЁТ",
    "",
    "📅 По периодам:",
    `  Сегодня: ${todayCount}`,
    `  За неделю: ${weekCount}`,
    `  За месяц: ${monthCount}`,
    "",
    "📦 По статусам:",
    `  READY_FOR_EXPORT: ${ready}`,
    `  NEEDS_CONFIRMATION: ${needsConfirm}`,
    `  EXPORTED: ${exported}`,
    "",
    "👥 Топ сотрудников:",
    topUsers || "  —",
    "",
    "⚠️ Проблемные (NEEDS_CONFIRMATION):",
    problematic || "  Нет",
    "",
    "📍 Распределение по месту:",
    placeDist || "  —",
  ].join("\n");

  await ctx.reply(report);
}
