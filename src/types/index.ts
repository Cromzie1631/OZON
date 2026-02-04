export type Role = "ADMIN" | "MANAGER" | "STAFF";

export type ItemStatus =
  | "READY_FOR_EXPORT"
  | "NEEDS_CONFIRMATION"
  | "EXPORTED"
  | "DRAFT";

export interface BookMetadata {
  isbn?: string;
  ean?: string;
  title?: string;
  authors?: string[];
  publisher?: string;
  year?: number;
  series?: string;
  language?: string;
  pages?: number;
  format?: string;
  binding?: string;
  annotation?: string;
  coverAuthor?: string;
  direction?: string;
  genre?: string;
  confidence: number;
}

export interface SearchEvidence {
  url: string;
  title?: string;
  authors?: string;
  publisher?: string;
  isbn?: string;
  score: number;
}

export interface PipelineResult {
  metadata: BookMetadata;
  evidence: SearchEvidence[];
  status: ItemStatus;
  conflicts?: string[];
}

export interface ItemRow {
  id?: string;
  sku: string;
  status: ItemStatus;
  isbn?: string;
  ean?: string;
  title?: string;
  authors?: string;
  publisher?: string;
  year?: number;
  series?: string;
  language?: string;
  pages?: number;
  format?: string;
  binding?: string;
  annotation?: string;
  coverAuthor?: string;
  direction?: string;
  genre?: string;
  price?: number;
  vat?: number;
  weightG?: number;
  widthMm?: number;
  heightMm?: number;
  lengthMm?: number;
  photoMainUrl?: string;
  photoBackUrl?: string;
  photoOtherUrl?: string;
  shelf?: string;
  cell?: string;
  box?: string;
  packageType?: string;
  evidence?: string;
  createdBy: number;
  createdAt: string;
  updatedAt: string;
  quantity?: number;
}

export const ITEMS_HEADERS = [
  "id",
  "sku",
  "status",
  "isbn",
  "ean",
  "title",
  "authors",
  "publisher",
  "year",
  "series",
  "language",
  "pages",
  "format",
  "binding",
  "annotation",
  "coverAuthor",
  "direction",
  "genre",
  "price",
  "vat",
  "weightG",
  "widthMm",
  "heightMm",
  "lengthMm",
  "photoMainUrl",
  "photoBackUrl",
  "photoOtherUrl",
  "shelf",
  "cell",
  "box",
  "packageType",
  "evidence",
  "createdBy",
  "createdAt",
  "updatedAt",
  "quantity",
] as const;

export type ItemsHeader = (typeof ITEMS_HEADERS)[number];
