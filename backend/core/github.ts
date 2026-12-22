import { createLogger } from "./logger";
import type { RawIssueNode, RawPrNode, RawRepoMeta } from "./types";
import {
  loadAppConfig,
  loadQueries,
  parseRepoUrl,
  sleep,
  type RetryConfig,
} from "./utils";

const log = createLogger("github");

/**
 * Thrown for errors that should halt the entire sync cycle immediately
 * (e.g., invalid auth token or a rate-limit reset longer than maxRateLimitWaitMs).
 */
export class FatalSyncError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "FatalSyncError";
  }
}

interface GraphQLErrorItem {
  type?: string;
  message: string;
}

interface GraphQLResponse<T> {
  data?: T;
  errors?: GraphQLErrorItem[];
}

interface PageInfo {
  hasNextPage: boolean;
  endCursor: string | null;
}

interface MetaResponse {
  repository: RawRepoMeta | null;
}

interface IssuesResponse {
  repository: {
    issues: {
      pageInfo: PageInfo;
      nodes: RawIssueNode[];
    };
  } | null;
}

interface PrsResponse {
  repository: {
    pullRequests: {
      pageInfo: PageInfo;
      nodes: RawPrNode[];
    };
  } | null;
}

export interface RepoRawData {
  repo: string;
  sinceDate: string;
  endDate: string;
  meta: RawRepoMeta;
  issues: RawIssueNode[];
  prs: RawPrNode[];
}

function computeBackoffMs(attempt: number, retry: RetryConfig): number {
  const base = retry.baseBackoffMs * 2 ** attempt;
  const jitter = Math.random() * base * retry.jitterFactor;
  return Math.round(base + jitter);
}

function getRateLimitWaitMs(headers: Headers, bufferMs: number): number | null {
  const retryAfter = headers.get("retry-after");
  if (retryAfter) {
    const seconds = Number(retryAfter);
    if (!Number.isNaN(seconds) && seconds > 0) {
      return Math.ceil(seconds * 1000) + bufferMs;
    }
  }

  const remaining = headers.get("x-ratelimit-remaining");
  const reset = headers.get("x-ratelimit-reset");
  if (remaining === "0" && reset) {
    const resetMs = Number(reset) * 1000;
    if (!Number.isNaN(resetMs)) {
      return Math.max(0, resetMs - Date.now()) + bufferMs;
    }
  }

  return null;
}

function isTransientStatus(status: number): boolean {
  return status === 500 || status === 502 || status === 503 || status === 504;
}

export async function fetchGitHubGraphQL<T = unknown>(
  token: string,
  query: string,
  repoUrl: string,
  cursor: string | null = null,
  retry: RetryConfig = loadAppConfig().retry
): Promise<T> {
  const { owner, name } = parseRepoUrl(repoUrl);
  const repo = `${owner}/${name}`;
  let transientAttempt = 0;

  while (true) {
    let response: Response;
    try {
      response = await fetch("https://api.github.com/graphql", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          query,
          variables: { owner, name, cursor },
        }),
        signal: AbortSignal.timeout(retry.timeoutMs),
      });
    } catch (err) {
      if (transientAttempt < retry.maxRetries) {
        const waitMs = computeBackoffMs(transientAttempt++, retry);
        log.warn(
          { repo, attempt: transientAttempt, maxRetries: retry.maxRetries, waitMs, err },
          "Retrying GitHub request after network/timeout error"
        );
        await sleep(waitMs);
        continue;
      }
      throw new Error(
        `GitHub network/timeout error for ${repo} after ${retry.maxRetries} retries: ${String(err)}`
      );
    }

    const remainingHeader = response.headers.get("x-ratelimit-remaining");
    if (remainingHeader !== null) {
      const remaining = Number(remainingHeader);
      if (!Number.isNaN(remaining) && remaining > 0 && remaining < retry.lowRateLimitThreshold) {
        log.warn({ repo, remaining }, "GitHub rate limit remaining is low");
      }
    }

    if (response.status === 401) {
      log.error({ repo, status: 401 }, "Fatal GitHub authentication error");
      throw new FatalSyncError("GitHub authentication failed (401). Check GITHUB_TOKEN.");
    }

    if (response.status === 429 || response.status === 403) {
      const waitMs = getRateLimitWaitMs(response.headers, retry.rateLimitBufferMs);
      if (waitMs !== null) {
        if (waitMs <= retry.maxRateLimitWaitMs) {
          log.warn({ repo, status: response.status, waitMs }, "Rate limited, sleeping until reset");
          await sleep(waitMs);
          continue;
        }
        const message = `GitHub rate limit reset exceeds maxRateLimitWaitMs (${Math.round(waitMs / 1000)}s > ${Math.round(retry.maxRateLimitWaitMs / 1000)}s). Stopping cycle.`;
        log.error({ repo, status: response.status, waitMs }, message);
        throw new FatalSyncError(message);
      }
      throw new Error(`GitHub API error (${response.status}) for ${repo}: ${await response.text()}`);
    }

    if (!response.ok) {
      if (isTransientStatus(response.status) && transientAttempt < retry.maxRetries) {
        const waitMs = computeBackoffMs(transientAttempt++, retry);
        log.warn(
          { repo, status: response.status, attempt: transientAttempt, maxRetries: retry.maxRetries, waitMs },
          "Retrying GitHub request after transient HTTP error"
        );
        await sleep(waitMs);
        continue;
      }
      throw new Error(`GitHub API error (${response.status}) for ${repo}: ${await response.text()}`);
    }

    const json = (await response.json()) as GraphQLResponse<T>;
    if (json.errors && json.errors.length > 0) {
      const isRateLimited = json.errors.some((e) => e.type === "RATE_LIMITED");
      if (isRateLimited) {
        const waitMs =
          getRateLimitWaitMs(response.headers, retry.rateLimitBufferMs) ??
          computeBackoffMs(0, retry);
        if (waitMs <= retry.maxRateLimitWaitMs) {
          log.warn({ repo, waitMs }, "GraphQL rate limited, sleeping before retry");
          await sleep(waitMs);
          continue;
        }
        const message = `GitHub GraphQL rate limited (${Math.round(waitMs / 1000)}s wait > maxRateLimitWaitMs). Stopping cycle.`;
        log.error({ repo, waitMs }, message);
        throw new FatalSyncError(message);
      }

      const messages = json.errors.map((e) => e.message).join("; ");
      throw new Error(`GitHub GraphQL error for ${repo}: ${messages}`);
    }

    if (!json.data) {
      throw new Error(`GitHub GraphQL returned empty data for ${repo}`);
    }

    return json.data;
  }
}

async function fetchAllUpdatedSince<TNode extends { updatedAt: string }>(
  token: string,
  query: string,
  repoUrl: string,
  sinceMs: number,
  endMs: number,
  retry: RetryConfig,
  pageDelayMs: number,
  extractPage: (data: unknown) => { pageInfo: PageInfo; nodes: TNode[] } | undefined
): Promise<TNode[]> {
  const results: TNode[] = [];
  let cursor: string | null = null;

  while (true) {
    const data = await fetchGitHubGraphQL<unknown>(token, query, repoUrl, cursor, retry);
    const page = extractPage(data);
    if (!page || page.nodes.length === 0) break;

    let reachedCutoff = false;
    for (const node of page.nodes) {
      const updatedMs = new Date(node.updatedAt).getTime();
      if (updatedMs < sinceMs) {
        reachedCutoff = true;
        break;
      }
      if (updatedMs <= endMs) {
        results.push(node);
      }
    }

    if (reachedCutoff || !page.pageInfo.hasNextPage || !page.pageInfo.endCursor) {
      break;
    }
    cursor = page.pageInfo.endCursor;
    if (pageDelayMs > 0) {
      await sleep(pageDelayMs);
    }
  }

  return results;
}

/**
 * Fetches metadata, issues, and PRs updated within [sinceDate, endDate]
 * sequentially for a single repository, handling pagination and retries internally.
 */
export async function fetchRepoData(
  token: string,
  repoUrl: string,
  sinceDate: string,
  endDate = new Date().toISOString(),
  queries = loadQueries(),
  retry = loadAppConfig().retry,
  pageDelayMs = 0
): Promise<RepoRawData> {
  const { owner, name } = parseRepoUrl(repoUrl);
  const repo = `${owner}/${name}`;
  const sinceMs = new Date(sinceDate).getTime();
  const endMs = new Date(endDate).getTime();

  const metaRes = await fetchGitHubGraphQL<MetaResponse>(
    token,
    queries.meta,
    repoUrl,
    null,
    retry
  );
  if (!metaRes.repository) {
    throw new Error(`Repository not found or inaccessible: ${repo}`);
  }

  const issues = await fetchAllUpdatedSince<RawIssueNode>(
    token,
    queries.issues,
    repoUrl,
    sinceMs,
    endMs,
    retry,
    pageDelayMs,
    (data) => (data as IssuesResponse).repository?.issues
  );

  const prs = await fetchAllUpdatedSince<RawPrNode>(
    token,
    queries.prs,
    repoUrl,
    sinceMs,
    endMs,
    retry,
    pageDelayMs,
    (data) => (data as PrsResponse).repository?.pullRequests
  );

  return { repo, sinceDate, endDate, meta: metaRes.repository, issues, prs };
}
