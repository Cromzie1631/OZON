import { Worker } from "bullmq";
import Redis from "ioredis";
import { config } from "./config.js";
import { logger } from "./logger.js";
import type { PipelineJobData, PipelineJobResult } from "./queue/index.js";
import { visionExtract } from "./workers/visionExtract.js";
import { searchEnrich } from "./workers/searchEnrich.js";
import { normalize } from "./workers/normalize.js";
import { qualityGate } from "./workers/qualityGate.js";

const connection = new Redis(config.REDIS_URL, { maxRetriesPerRequest: null });

async function processPipeline(data: PipelineJobData): Promise<PipelineJobResult> {
  const { imageUrls } = data;

  const vision = await visionExtract(imageUrls);

  const enrichResult = await searchEnrich({
    metadata: vision,
    imageUrls,
  });

  const normalized = await normalize(vision, enrichResult.metadata);

  const gate = qualityGate({
    vision,
    enrich: enrichResult.metadata,
    normalized,
  });

  return {
    metadata: { ...gate.metadata, confidence: vision.confidence },
    evidence: enrichResult.evidence,
    status: gate.status,
    conflicts: gate.conflicts,
  };
}

const worker = new Worker<PipelineJobData, PipelineJobResult>(
  "book-pipeline",
  async (job) => {
    logger.info({ jobId: job.id, userId: job.data.userId }, "Processing pipeline");
    try {
      const result = await processPipeline(job.data);
      logger.info({ jobId: job.id, status: result.status }, "Pipeline complete");
      return result;
    } catch (err) {
      logger.error({ err, jobId: job.id }, "Pipeline failed");
      throw err;
    }
  },
  {
    connection,
    concurrency: 3,
  }
);

worker.on("failed", (job, err) => {
  logger.error({ jobId: job?.id, err }, "Job failed");
});

worker.on("error", (err) => {
  logger.error({ err }, "Worker error");
});

logger.info("Book pipeline worker started");
