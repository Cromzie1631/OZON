import { Keyboard } from "grammy";
import type { Context } from "grammy";
import { getRole } from "../config.js";

export function getMainMenu(ctx: Context & { userId?: number }) {
  const role = ctx.userId ? getRole(ctx.userId) : "STAFF";

  const keyboard = new Keyboard()
    .text("➕ Добавить книгу")
    .text("🔎 Поиск")
    .row()
    .text("📦 Изменить место");

  if (role === "MANAGER" || role === "ADMIN") {
    keyboard.row().text("📤 Экспорт Ozon").text("📊 Отчёты");
  }

  if (role === "ADMIN") {
    keyboard.row().text("⚙️ Админка");
  }

  return keyboard.resized();
}

export function getPackageButtons() {
  return new Keyboard()
    .text("S")
    .text("M")
    .text("L")
    .text("XL")
    .resized();
}

export function getVatButtons() {
  return new Keyboard().text("0%").text("10%").text("20%").resized();
}

export function getConfirmButtons() {
  return new Keyboard()
    .text("✅ Подтвердить")
    .text("✏️ Исправить поля")
    .row()
    .text("🔁 Повторить поиск")
    .text("⚠️ Раритет/нет ISBN")
    .resized();
}

export function getCardActions() {
  return new Keyboard()
    .text("📍 Изменить место")
    .text("✏️ Редактировать цену/НДС")
    .row()
    .text("📝 Исправить метаданные")
    .text("✓ Подтвердить")
    .text("📜 История")
    .resized();
}
