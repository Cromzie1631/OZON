export interface SearchResult {
  url: string;
  title?: string;
  snippet?: string;
}

export interface SearchProvider {
  search(query: string, limit?: number): Promise<SearchResult[]>;
}
