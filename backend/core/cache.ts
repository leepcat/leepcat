import { LRUCache } from "lru-cache";
import { loadAppConfig } from "./utils";

const LIST_KEY = "repos:list";

const { cache: cacheConfig } = loadAppConfig();
const maxBytes = Math.max(1, cacheConfig.maxSizeMb) * 1024 * 1024;
const listTtlMs = Math.max(1, cacheConfig.listTtlMinutes) * 60 * 1000;
const reportTtlMs = Math.max(1, cacheConfig.reportTtlMinutes) * 60 * 1000;

const cache = new LRUCache<string, string>({
  maxSize: maxBytes,
  sizeCalculation: (value) => Math.max(1, Buffer.byteLength(value, "utf8")),
});

export function getCachedList(): string | undefined {
  return cache.get(LIST_KEY);
}

export function setCachedList(json: string): void {
  cache.set(LIST_KEY, json, { ttl: listTtlMs });
}

export function invalidateCachedList(): void {
  cache.delete(LIST_KEY);
}

export function getCachedReport(repo: string): string | undefined {
  return cache.get(`repo:${repo}`);
}

export function setCachedReport(repo: string, json: string): void {
  cache.set(`repo:${repo}`, json, { ttl: reportTtlMs });
}

export function invalidateCachedReport(repo: string): void {
  cache.delete(`repo:${repo}`);
}
