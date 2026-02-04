import { createSearchProvider } from "../services/search/index.js";
import { createAIProvider } from "../services/ai/index.js";
import { getCachedIsbnResult, setCachedIsbnResult } from "../services/cache.js";
import type { BookMetadata, SearchEvidence } from "../types/index.js";

export interface EnrichInput {
  metadata: BookMetadata;
  imageUrls: string[];
}

export interface EnrichOutput {
  metadata: Partial<BookMetadata>;
  evidence: SearchEvidence[];
}

export async function searchEnrich(input: EnrichInput): Promise<EnrichOutput> {
  const search = createSearchProvider();
  const ai = createAIProvider();

  const { metadata } = input;
  const isbn = metadata.isbn ?? metadata.ean;

  let query = "";
  let cacheKey = "";

  if (isbn) {
    cacheKey = isbn;
    query = isbn;
  } else if (metadata.title || metadata.authors?.length) {
    const parts = [
      metadata.title,
      metadata.authors?.join(" "),
      metadata.publisher,
    ].filter(Boolean);
    query = parts.join(" ");
  }

  if (!query) {
    return { metadata: {}, evidence: [] };
  }

  if (cacheKey) {
    const cached = await getCachedIsbnResult(cacheKey);
    if (cached) {
      try {
        return JSON.parse(cached) as EnrichOutput;
      } catch {
        // invalid cache, proceed
      }
    }
  }

  const results = await search.search(query, 5);
  if (results.length === 0) {
    return { metadata: {}, evidence: [] };
  }

  const candidates = results.map((r) => ({
    url: r.url,
    title: r.title,
    snippet: r.snippet,
  }));

  const { best, evidence } = await ai.summarizeCandidates(query, candidates);

  const output: EnrichOutput = {
    metadata: best,
    evidence,
  };

  if (cacheKey && Object.keys(best).length > 0) {
    await setCachedIsbnResult(cacheKey, JSON.stringify(output));
  }

  return output;
}
