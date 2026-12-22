import fs from "node:fs";
import path from "node:path";
import YAML from "yaml";
import type { RepoStatus } from "../db/schema";
import {
  getReposBatchFromDb,
  getTrackedReposBatchFromDb,
  type TrackedRepoRecord,
} from "../db/store";
import type { RepoEvaluationReport } from "./types";

interface QueriesFile {
  queries: {
    meta: string;
    issues: string;
    prs: string;
  };
}

export interface RateLimitConfig {
  concurrency: number;
  delayMs: number;
}

export interface SyncConfig {
  initialLookbackMonths: number;
  minSyncIntervalHours: number;
  runIntervalMinutes: number;
  overlapMinutes: number;
  dbBatchSize: number;
}

export interface RetryConfig {
  maxRetries: number;
  baseBackoffMs: number;
  jitterFactor: number;
  timeoutMs: number;
  maxRateLimitWaitMs: number;
  lowRateLimitThreshold: number;
  rateLimitBufferMs: number;
}

export interface AnalyzerConfig {
  stalePrDays: number;
  unclaimedShortlistLimit: number;
  readmeExcerptLength: number;
  topOutsideLimit: number;
  topContribShareLimit: number;
}

export interface CacheConfig {
  maxSizeMb: number;
  listTtlMinutes: number;
  reportTtlMinutes: number;
}

export interface LoggingConfig {
  level: string;
}

export interface AppConfig {
  rateLimit: RateLimitConfig;
  sync: SyncConfig;
  retry: RetryConfig;
  analyzer: AnalyzerConfig;
  cache: CacheConfig;
  logging: LoggingConfig;
}

export function loadAppConfig(filePath = path.resolve("config.yaml")): AppConfig {
  const raw = fs.readFileSync(filePath, "utf8");
  return YAML.parse(raw) as AppConfig;
}

export function loadConfig(filePath = path.resolve("config.yaml")): RateLimitConfig {
  return loadAppConfig(filePath).rateLimit;
}

export function loadQueries(filePath = path.resolve("queries.yaml")) {
  const raw = fs.readFileSync(filePath, "utf8");
  return (YAML.parse(raw) as QueriesFile).queries;
}

/**
 * Streams repository URLs one by one from the database using keyset pagination,
 * so only one small batch is held in memory at a time.
 */
export async function* streamRepos(
  status: RepoStatus = "active",
  batchSize = loadAppConfig().sync.dbBatchSize
): AsyncGenerator<string> {
  let afterUrl: string | undefined;

  while (true) {
    const batch = await getReposBatchFromDb(status, batchSize, afterUrl);
    if (batch.length === 0) break;

    for (const url of batch) {
      yield url;
    }

    if (batch.length < batchSize) break;
    afterUrl = batch[batch.length - 1];
  }
}

/**
 * Streams tracked repository records (including lastSyncedAt) using keyset pagination.
 */
export async function* streamTrackedRepos(
  status: RepoStatus = "active",
  batchSize = loadAppConfig().sync.dbBatchSize
): AsyncGenerator<TrackedRepoRecord> {
  let afterUrl: string | undefined;

  while (true) {
    const batch = await getTrackedReposBatchFromDb(status, batchSize, afterUrl);
    if (batch.length === 0) break;

    for (const record of batch) {
      yield record;
    }

    if (batch.length < batchSize) break;
    afterUrl = batch[batch.length - 1].url;
  }
}

export function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export function parseRepoUrl(url: string): { owner: string; name: string } {
  const parts = url.trim().replace(/\/+$/, "").split("/");
  return {
    owner: parts[parts.length - 2],
    name: parts[parts.length - 1],
  };
}

export function saveReportJson(
  report: RepoEvaluationReport,
  outDir = path.resolve("data")
): string {
  fs.mkdirSync(outDir, { recursive: true });
  const fileName = `${report.repo.replace("/", "-")}.json`;
  const filePath = path.join(outDir, fileName);
  fs.writeFileSync(filePath, JSON.stringify(report, null, 2), "utf8");
  return filePath;
}
