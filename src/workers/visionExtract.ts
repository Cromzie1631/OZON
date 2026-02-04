import { createAIProvider } from "../services/ai/index.js";
import type { BookMetadata } from "../types/index.js";

export async function visionExtract(imageUrls: string[]): Promise<BookMetadata> {
  const ai = createAIProvider();
  return ai.extractFromImages(imageUrls);
}
