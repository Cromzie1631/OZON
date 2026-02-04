import { getDicts } from "../services/sheets.js";
import type { BookMetadata } from "../types/index.js";

export async function normalize(
  vision: BookMetadata,
  enrich: Partial<BookMetadata>
): Promise<Partial<BookMetadata>> {
  const merged: Partial<BookMetadata> = {
    ...vision,
    ...enrich,
  };

  let dicts: Record<string, Record<string, string>> = {};
  try {
    dicts = await getDicts();
  } catch {
    // no dicts
  }

  if (merged.direction && dicts.direction?.[merged.direction]) {
    merged.direction = dicts.direction[merged.direction];
  }
  if (merged.genre && dicts.genre?.[merged.genre]) {
    merged.genre = dicts.genre[merged.genre];
  }

  return merged;
}
