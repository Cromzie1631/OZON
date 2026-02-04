import type { AIProvider } from "./types.js";
import type { BookMetadata, SearchEvidence } from "../../types/index.js";

export class StubAIProvider implements AIProvider {
  async extractFromImages(): Promise<BookMetadata> {
    return { confidence: 0 };
  }

  async summarizeCandidates(
    _query: string,
    candidates: Array<{ url: string; snippet?: string; title?: string }>
  ): Promise<{ best: Partial<BookMetadata>; evidence: SearchEvidence[] }> {
    return {
      best: {},
      evidence: candidates.slice(0, 3).map((c) => ({ url: c.url, score: 0.5 })),
    };
  }
}
