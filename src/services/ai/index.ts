import { config } from "../../config.js";
import { OpenAIProvider } from "./openai.js";
import { StubAIProvider } from "./stub.js";
import type { AIProvider } from "./types.js";

export * from "./types.js";

export function createAIProvider(): AIProvider {
  if (config.AI_API_KEY) {
    return new OpenAIProvider();
  }
  return new StubAIProvider();
}
