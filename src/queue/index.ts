import { Queue, Worker, Job } from "bullmq";
import Redis from "ioredis";
import { config } from "../config.js";
import { logger } from "../logger.js";

const connection = new Redis(config.REDIS_URL, { maxRetriesPerRequest: null });

export const pipelineQueue = new Queue<PipelineJobData>("book-pipeline", {
  connection,
  defaultJobOptions: {
    attempts: 3,
    backoff: { type: "exponential", delay: 2000 },
    removeOnComplete: { count: 500 },
  },
});

export interface PipelineJobData {
  jobId: string;
  imageUrls: string[];
  chatId: number;
  userId: number;
}

export interface PipelineJobResult {
  metadata: import("../types/index.js").BookMetadata;
  evidence: import("../types/index.js").SearchEvidence[];
  status: import("../types/index.js").ItemStatus;
  conflicts?: string[];
}

export function addPipelineJob(data: PipelineJobData): Promise<Job<PipelineJobData, PipelineJobResult>> {
  return pipelineQueue.add("process", data, {
    jobId: data.jobId,
  });
}

export function getJob(jobId: string): Promise<Job<PipelineJobData, PipelineJobResult> | undefined> {
  return pipelineQueue.getJob(jobId);
}
