import OpenAI from "openai";
import { config } from "../../config.js";
import { logger } from "../../logger.js";
import type { AIProvider } from "./types.js";
import type { BookMetadata, SearchEvidence } from "../../types/index.js";

const extractSchema = {
  type: "object",
  properties: {
    isbn: { type: "string" },
    ean: { type: "string" },
    title: { type: "string" },
    authors: { type: "array", items: { type: "string" } },
    publisher: { type: "string" },
    year: { type: "number" },
    series: { type: "string" },
    language: { type: "string" },
    pages: { type: "number" },
    format: { type: "string" },
    binding: { type: "string" },
    annotation: { type: "string" },
    coverAuthor: { type: "string" },
    confidence: { type: "number" },
  },
  required: ["confidence"],
} as const;

export class OpenAIProvider implements AIProvider {
  private client: OpenAI | null = null;

  private getClient(): OpenAI | null {
    if (!config.AI_API_KEY) return null;
    if (!this.client) {
      this.client = new OpenAI({ apiKey: config.AI_API_KEY });
    }
    return this.client;
  }

  async extractFromImages(imageUrls: string[]): Promise<BookMetadata> {
    const client = this.getClient();
    if (!client || imageUrls.length === 0) {
      return { confidence: 0 };
    }

    try {
      const content: OpenAI.Chat.Completions.ChatCompletionContentPart[] = [
        {
          type: "text",
          text: `Извлеки метаданные книги с обложки и задней стороны. Верни JSON с полями: isbn, ean, title, authors (массив), publisher, year, series, language, pages, format, binding, annotation, coverAuthor (Автор на обложке). Добавь confidence 0-1 (уверенность в данных). Если не уверен — оставь поле пустым или 0.`,
        },
      ];

      for (const url of imageUrls) {
        content.push({
          type: "image_url",
          image_url: { url },
        });
      }

      const response = await client.chat.completions.create({
        model: config.AI_MODEL_VISION,
        messages: [{ role: "user", content }],
        response_format: { type: "json_object" },
        max_tokens: 1024,
      });

      const raw = response.choices[0]?.message?.content;
      if (!raw) return { confidence: 0 };

      const parsed = JSON.parse(raw) as Record<string, unknown>;
      const confidence = typeof parsed.confidence === "number" ? parsed.confidence : 0.5;

      return {
        isbn: typeof parsed.isbn === "string" ? parsed.isbn : undefined,
        ean: typeof parsed.ean === "string" ? parsed.ean : undefined,
        title: typeof parsed.title === "string" ? parsed.title : undefined,
        authors: Array.isArray(parsed.authors)
          ? parsed.authors.filter((a: unknown) => typeof a === "string")
          : undefined,
        publisher: typeof parsed.publisher === "string" ? parsed.publisher : undefined,
        year: typeof parsed.year === "number" ? parsed.year : undefined,
        series: typeof parsed.series === "string" ? parsed.series : undefined,
        language: typeof parsed.language === "string" ? parsed.language : undefined,
        pages: typeof parsed.pages === "number" ? parsed.pages : undefined,
        format: typeof parsed.format === "string" ? parsed.format : undefined,
        binding: typeof parsed.binding === "string" ? parsed.binding : undefined,
        annotation: typeof parsed.annotation === "string" ? parsed.annotation : undefined,
        coverAuthor: typeof parsed.coverAuthor === "string" ? parsed.coverAuthor : undefined,
        confidence,
      };
    } catch (err) {
      logger.error({ err, imageUrls }, "AI extractFromImages failed");
      return { confidence: 0 };
    }
  }

  async summarizeCandidates(
    query: string,
    candidates: Array<{ url: string; snippet?: string; title?: string }>
  ): Promise<{ best: Partial<BookMetadata>; evidence: SearchEvidence[] }> {
    const client = this.getClient();
    if (!client || candidates.length === 0) {
      return {
        best: {},
        evidence: candidates.slice(0, 3).map((c) => ({ url: c.url, score: 0 })),
      };
    }

    try {
      const text = candidates
        .map(
          (c, i) =>
            `[${i + 1}] ${c.title || ""}\n${c.snippet || ""}\nURL: ${c.url}`
        )
        .join("\n\n---\n\n");

      const response = await client.chat.completions.create({
        model: config.AI_MODEL_TEXT,
        messages: [
          {
            role: "user",
            content: `Запрос: ${query}\n\nКандидаты из поиска:\n\n${text}\n\nВыбери лучший результат и верни JSON: { "best": { "isbn", "title", "authors", "publisher", "year", "pages", "direction", ... }, "evidence": [ { "url", "score": 0-1 } ] }. Заполни только те поля, где уверен.`,
          },
        ],
        response_format: { type: "json_object" },
        max_tokens: 1024,
      });

      const raw = response.choices[0]?.message?.content;
      if (!raw) {
        return {
          best: {},
          evidence: candidates.slice(0, 3).map((c) => ({ url: c.url, score: 0.5 })),
        };
      }

      const parsed = JSON.parse(raw) as {
        best?: Record<string, unknown>;
        evidence?: Array<{ url?: string; score?: number }>;
      };

      const best: Partial<BookMetadata> = {};
      if (parsed.best) {
        const b = parsed.best;
        if (typeof b.isbn === "string") best.isbn = b.isbn;
        if (typeof b.title === "string") best.title = b.title;
        if (Array.isArray(b.authors)) best.authors = b.authors.filter((a: unknown) => typeof a === "string");
        else if (typeof b.authors === "string") best.authors = [b.authors];
        if (typeof b.publisher === "string") best.publisher = b.publisher;
        if (typeof b.year === "number") best.year = b.year;
        if (typeof b.pages === "number") best.pages = b.pages;
        if (typeof b.direction === "string") best.direction = b.direction;
        if (typeof b.annotation === "string") best.annotation = b.annotation;
      }

      const evidence: SearchEvidence[] = (parsed.evidence ?? []).map((e) => ({
        url: typeof e.url === "string" ? e.url : "",
        score: typeof e.score === "number" ? e.score : 0.5,
      }));

      return { best, evidence };
    } catch (err) {
      logger.error({ err, query }, "AI summarizeCandidates failed");
      return {
        best: {},
        evidence: candidates.slice(0, 3).map((c) => ({ url: c.url, score: 0.5 })),
      };
    }
  }
}
