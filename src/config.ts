import { z } from "zod";

const envSchema = z.object({
  TELEGRAM_BOT_TOKEN: z.string().min(1, "TELEGRAM_BOT_TOKEN required"),
  AI_API_KEY: z.string().optional(),
  AI_MODEL_VISION: z.string().default("gpt-4o"),
  AI_MODEL_TEXT: z.string().default("gpt-4o-mini"),
  SEARCH_PROVIDER: z.enum(["google_cse", "serpapi"]).default("google_cse"),
  SEARCH_API_KEY: z.string().optional(),
  SEARCH_CX: z.string().optional(),
  GOOGLE_SERVICE_ACCOUNT_JSON: z.string().optional(),
  GOOGLE_SHEET_ID: z.string().optional(),
  S3_ENDPOINT: z.string().default("http://localhost:9000"),
  S3_ACCESS_KEY: z.string().default("minioadmin"),
  S3_SECRET_KEY: z.string().default("minioadmin"),
  S3_BUCKET: z.string().default("bookozon"),
  S3_PUBLIC_BASE_URL: z.string().optional(),
  REDIS_URL: z.string().default("redis://localhost:6379"),
  ADMIN_IDS: z.string().default(""),
  MANAGER_IDS: z.string().default(""),
});

export type Config = z.infer<typeof envSchema>;

function loadConfig(): Config {
  const parsed = envSchema.safeParse(process.env);
  if (!parsed.success) {
    console.error("Config validation error:", parsed.error.format());
    throw new Error("Invalid config");
  }
  return parsed.data;
}

export const config = loadConfig();

export function getAdminIds(): number[] {
  return config.ADMIN_IDS
    .split(",")
    .map((s) => parseInt(s.trim(), 10))
    .filter((n) => !isNaN(n));
}

export function getManagerIds(): number[] {
  return config.MANAGER_IDS
    .split(",")
    .map((s) => parseInt(s.trim(), 10))
    .filter((n) => !isNaN(n));
}

export function getRole(userId: number): "ADMIN" | "MANAGER" | "STAFF" {
  if (getAdminIds().includes(userId)) return "ADMIN";
  if (getManagerIds().includes(userId)) return "MANAGER";
  return "STAFF";
}
