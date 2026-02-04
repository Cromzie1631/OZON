import {
  S3Client,
  PutObjectCommand,
  CreateBucketCommand,
  HeadBucketCommand,
} from "@aws-sdk/client-s3";
import { config } from "../config.js";
import { logger } from "../logger.js";

const client = new S3Client({
  endpoint: config.S3_ENDPOINT,
  region: "us-east-1",
  forcePathStyle: true,
  credentials: {
    accessKeyId: config.S3_ACCESS_KEY,
    secretAccessKey: config.S3_SECRET_KEY,
  },
});

const BUCKET = config.S3_BUCKET;

export async function ensureBucket(): Promise<void> {
  try {
    await client.send(new HeadBucketCommand({ Bucket: BUCKET }));
  } catch {
    try {
      await client.send(new CreateBucketCommand({ Bucket: BUCKET }));
      logger.info({ bucket: BUCKET }, "S3 bucket created");
    } catch (err) {
      logger.error({ err, bucket: BUCKET }, "Failed to create bucket");
      throw err;
    }
  }
}

export async function uploadFile(
  key: string,
  body: Buffer,
  contentType = "image/jpeg"
): Promise<string> {
  await client.send(
    new PutObjectCommand({
      Bucket: BUCKET,
      Key: key,
      Body: body,
      ContentType: contentType,
    })
  );

  const baseUrl = config.S3_PUBLIC_BASE_URL ?? `${config.S3_ENDPOINT}/${BUCKET}`;
  const cleanBase = baseUrl.replace(/\/$/, "");
  const cleanKey = key.startsWith("/") ? key.slice(1) : key;
  return `${cleanBase}/${cleanKey}`;
}

export function getPublicUrl(key: string): string {
  const baseUrl = config.S3_PUBLIC_BASE_URL ?? `${config.S3_ENDPOINT}/${BUCKET}`;
  const cleanBase = baseUrl.replace(/\/$/, "");
  const cleanKey = key.startsWith("/") ? key.slice(1) : key;
  return `${cleanBase}/${cleanKey}`;
}
