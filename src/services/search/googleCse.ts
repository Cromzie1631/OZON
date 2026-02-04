import { config } from "../../config.js";
import { logger } from "../../logger.js";
import type { SearchProvider, SearchResult } from "./types.js";

export class GoogleCSESearchProvider implements SearchProvider {
  private get apiKey(): string | undefined {
    return config.SEARCH_API_KEY;
  }

  private get cx(): string | undefined {
    return config.SEARCH_CX;
  }

  async search(query: string, limit = 5): Promise<SearchResult[]> {
    if (!this.apiKey || !this.cx) {
      logger.warn("Google CSE: no API key or CX, returning empty");
      return [];
    }

    try {
      const params = new URLSearchParams({
        key: this.apiKey,
        cx: this.cx,
        q: query,
        num: String(Math.min(limit, 10)),
      });

      const res = await fetch(`https://www.googleapis.com/customsearch/v1?${params}`, {
        signal: AbortSignal.timeout(10000),
      });

      if (!res.ok) {
        logger.warn({ status: res.status }, "Google CSE request failed");
        return [];
      }

      const data = (await res.json()) as {
        items?: Array<{
          link?: string;
          title?: string;
          snippet?: string;
        }>;
      };

      return (data.items ?? []).slice(0, limit).map((item) => ({
        url: item.link ?? "",
        title: item.title,
        snippet: item.snippet,
      }));
    } catch (err) {
      logger.error({ err, query }, "Google CSE search failed");
      return [];
    }
  }
}
