import type { SearchProvider, SearchResult } from "./types.js";

export class StubSearchProvider implements SearchProvider {
  async search(_query: string): Promise<SearchResult[]> {
    return [];
  }
}
