import ExcelJS from "exceljs";
import type { ItemRow } from "../types/index.js";

const OZON_COLUMN_MAP: Record<string, string> = {
  sku: "Артикул",
  price: "Цена",
  vat: "НДС",
  weightG: "Вес в упаковке",
  widthMm: "Ширина упаковки",
  heightMm: "Высота упаковки",
  lengthMm: "Длина упаковки",
  photoMainUrl: "Ссылка на главное фото",
  coverAuthor: "Автор на обложке",
  title: "Название",
  authors: "Авторы",
  publisher: "Издательство",
  isbn: "ISBN",
  direction: "Направление",
  year: "Год издания",
  series: "Серия",
  language: "Язык",
  pages: "Количество страниц",
  format: "Формат",
  binding: "Тип обложки",
  annotation: "Описание",
  genre: "Жанр",
};

const OZON_HEADERS = [
  "Артикул",
  "Цена",
  "НДС",
  "Вес в упаковке",
  "Ширина упаковки",
  "Высота упаковки",
  "Длина упаковки",
  "Ссылка на главное фото",
  "Автор на обложке",
  "Тип",
  "Название",
  "Авторы",
  "Издательство",
  "ISBN",
  "Направление",
  "Год издания",
  "Серия",
  "Язык",
  "Количество страниц",
  "Формат",
  "Тип обложки",
  "Описание",
  "Жанр",
];

export async function generateOzonXlsx(items: ItemRow[]): Promise<Buffer> {
  const workbook = new ExcelJS.Workbook();
  const sheet = workbook.addWorksheet("Печатная книга", {
    views: [{ state: "frozen", ySplit: 1 }],
  });

  sheet.columns = OZON_HEADERS.map((h) => ({ header: h, width: 20 }));
  sheet.getRow(1).font = { bold: true };

  for (const item of items) {
    const row: Record<string, string | number | undefined> = {
      "Артикул": item.sku,
      "Цена": item.price,
      "НДС": item.vat ?? 10,
      "Вес в упаковке": item.weightG,
      "Ширина упаковки": item.widthMm,
      "Высота упаковки": item.heightMm,
      "Длина упаковки": item.lengthMm,
      "Ссылка на главное фото": item.photoMainUrl,
      "Автор на обложке": item.coverAuthor,
      "Тип": "Книга",
      "Название": item.title,
      "Авторы": item.authors,
      "Издательство": item.publisher,
      "ISBN": item.isbn ?? item.ean,
      "Направление": item.direction,
      "Год издания": item.year,
      "Серия": item.series,
      "Язык": item.language,
      "Количество страниц": item.pages,
      "Формат": item.format,
      "Тип обложки": item.binding,
      "Описание": item.annotation,
      "Жанр": item.genre,
    };

    sheet.addRow(OZON_HEADERS.map((h) => row[h] ?? ""));
  }

  const buffer = await workbook.xlsx.writeBuffer();
  return Buffer.from(buffer);
}
