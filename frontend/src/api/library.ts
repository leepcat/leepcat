import { parseLanguagesString } from "../analyzer";
import type {
  BackendRepoReport,
  BackendRepoSummary,
  RepoEvaluationReport,
} from "../types";

export interface LibraryRepoCard {
  owner: string;
  name: string;
  repo: string;
  description: string;
  primaryLanguage: string;
  stars: number;
  forks: number;
  updatedAt: string;
  avatarUrl: string;
  topics: string[];
}

export interface LibraryFilterState {
  languages: string[];
  minStars: number | null;
  maxStars: number | null;
}

const API_BASE = (import.meta.env.VITE_API_BASE_URL ?? "").replace(/\/+$/, "");

let catalogCache: LibraryRepoCard[] | null = null;

function rehydrateReportDates(report: BackendRepoReport): RepoEvaluationReport {
  return {
    ...report,
    cutoffDate: new Date(report.cutoffDate),
    endDate: new Date(report.endDate),
    generatedAt: new Date(report.generatedAt),
  };
}

function mapSummaryToCard(summary: BackendRepoSummary): LibraryRepoCard {
  const [owner = "", name = ""] = summary.repo.split("/");
  const parsedLanguages = parseLanguagesString(summary.bucket3.languages);
  const topics =
    !summary.bucket3.topics || summary.bucket3.topics === "None"
      ? []
      : summary.bucket3.topics
          .split(",")
          .map((t) => t.trim())
          .filter(Boolean);

  return {
    owner,
    name,
    repo: summary.repo,
    description: summary.bucket3.description,
    primaryLanguage: parsedLanguages[0]?.name ?? "",
    stars: summary.bucket3.stars,
    forks: summary.bucket3.forks,
    updatedAt: summary.bucket3.lastPush,
    avatarUrl: summary.bucket3.avatarUrl ?? "",
    topics,
  };
}

/**
 * Fetches the pre-fetched repository catalog from the backend (`GET /repos`).
 * Cached in memory for the session.
 */
export async function fetchLibraryCatalog(
  signal?: AbortSignal
): Promise<LibraryRepoCard[]> {
  if (signal?.aborted) {
    throw new DOMException("Aborted", "AbortError");
  }
  if (catalogCache) {
    return catalogCache;
  }

  const res = await fetch(`${API_BASE}/repos`, { signal });
  if (!res.ok) {
    throw new Error(`Failed to load library (HTTP ${res.status})`);
  }

  const data = (await res.json()) as { repos?: BackendRepoSummary[] };
  const summaries = Array.isArray(data.repos) ? data.repos : [];
  catalogCache = summaries.map(mapSummaryToCard);
  return catalogCache;
}

/**
 * Fetches a full pre-computed evaluation report from the backend
 * (`GET /repos/:owner/:name`).
 */
export async function fetchLibraryReport(
  card: LibraryRepoCard,
  signal?: AbortSignal
): Promise<RepoEvaluationReport> {
  if (signal?.aborted) {
    throw new DOMException("Aborted", "AbortError");
  }

  const res = await fetch(
    `${API_BASE}/repos/${encodeURIComponent(card.owner)}/${encodeURIComponent(card.name)}`,
    { signal }
  );
  if (!res.ok) {
    throw new Error(`Failed to load report for ${card.repo} (HTTP ${res.status})`);
  }

  const parsed = (await res.json()) as BackendRepoReport;
  return rehydrateReportDates(parsed);
}
