import { config } from "../../config.js";
import { GoogleCSESearchProvider } from "./googleCse.js";
import { StubSearchProvider } from "./stub.js";
import type { SearchProvider } from "./types.js";

export * from "./types.js";

export function createSearchProvider(): SearchProvider {
  if (config.SEARCH_PROVIDER === "google_cse" && config.SEARCH_API_KEY && config.SEARCH_CX) {
    return new GoogleCSESearchProvider();
  }
  return new StubSearchProvider();
}
