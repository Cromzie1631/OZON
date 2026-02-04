import { config } from "./config.js";
import { logger } from "./logger.js";
import { createBot } from "./bot/index.js";
import { ensureBucket } from "./services/s3.js";

async function main() {
  try {
    await ensureBucket();
  } catch (err) {
    logger.warn({ err }, "S3 bucket init failed, continuing");
  }

  const bot = createBot();

  bot.start({
    onStart: (info) => {
      logger.info({ username: info.username }, "Bot started");
    },
  });
}

main().catch((err) => {
  logger.error({ err }, "Fatal error");
  process.exit(1);
});
