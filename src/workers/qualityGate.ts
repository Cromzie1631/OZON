import type { BookMetadata, ItemStatus } from "../types/index.js";

const CONFIDENCE_THRESHOLD = 0.6;

export interface QualityGateInput {
  vision: BookMetadata;
  enrich: Partial<BookMetadata>;
  normalized: Partial<BookMetadata>;
}

export interface QualityGateOutput {
  metadata: Partial<BookMetadata>;
  status: ItemStatus;
  conflicts: string[];
}

export function qualityGate(input: QualityGateInput): QualityGateOutput {
  const { vision, enrich, normalized } = input;
  const conflicts: string[] = [];

  const isbnVision = vision.isbn ?? vision.ean;
  const isbnEnrich = enrich.isbn ?? enrich.ean;
  if (isbnVision && isbnEnrich && isbnVision !== isbnEnrich) {
    conflicts.push(`ISBN conflict: vision=${isbnVision} vs enrich=${isbnEnrich}`);
  }

  if (vision.pages && enrich.pages && vision.pages !== enrich.pages) {
    conflicts.push(`Pages conflict: vision=${vision.pages} vs enrich=${enrich.pages}`);
  }

  if (vision.publisher && enrich.publisher && vision.publisher !== enrich.publisher) {
    conflicts.push(`Publisher conflict`);
  }

  const confidence = vision.confidence ?? 0;
  if (confidence < CONFIDENCE_THRESHOLD && Object.keys(normalized).length < 3) {
    conflicts.push(`Low confidence: ${confidence}`);
  }

  const hasRequired = !!(normalized.title || normalized.isbn || normalized.ean);
  if (!hasRequired) {
    conflicts.push("Missing required: title or ISBN/EAN");
  }

  const status: ItemStatus =
    conflicts.length > 0 ? "NEEDS_CONFIRMATION" : "READY_FOR_EXPORT";

  return {
    metadata: { ...normalized, confidence },
    status,
    conflicts,
  };
}
