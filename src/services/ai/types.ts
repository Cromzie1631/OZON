import type { BookMetadata } from "../../types/index.js";
import type { SearchEvidence } from "../../types/index.js";

export interface AIProvider {
  extractFromImages(imageUrls: string[]): Promise<BookMetadata>;
  summarizeCandidates(
    query: string,
    candidates: Array<{ url: string; snippet?: string; title?: string }>
  ): Promise<{ best: Partial<BookMetadata>; evidence: SearchEvidence[] }>;
}
