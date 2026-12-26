import "dotenv/config";
import { analyzeRepoFromFlat, flattenIssue, flattenPr } from "./core/analyzer";
import { runWithConcurrency } from "./core/batch";
import { FatalSyncError, fetchRepoData } from "./core/github";
import { createLogger } from "./core/logger";
import { loadAppConfig, loadQueries, streamTrackedRepos } from "./core/utils";
import { closeDb, ensureSchema } from "./db/connection";
import {
  getIssuesForRepo,
  getPrsForRepo,
  pruneOldRepoItems,
  saveReportToDb,
  updateRepoLastSyncedAt,
  upsertIssuesToDb,
  upsertPrsToDb,
} from "./db/store";

const log = createLogger("syncer");
const prunerLog = createLogger("pruner");

function monthsAgoIso(months: number, now: Date): string {
  const d = new Date(now.getTime());
  d.setUTCMonth(d.getUTCMonth() - months);
  return d.toISOString();
}

let isRunning = false;

export async function runSyncCycle(): Promise<void> {
  if (isRunning) {
    log.warn("Previous sync cycle still running, skipping");
    return;
  }

  const token = process.env.GITHUB_TOKEN;
  if (!token) {
    throw new Error("Missing GITHUB_TOKEN in environment (.env)");
  }

  isRunning = true;
  const cycleStart = Date.now();
  let synced = 0;
  let skipped = 0;

  try {
    await ensureSchema();
    const config = loadAppConfig();
    const queries = loadQueries();
    const minIntervalMs = config.sync.minSyncIntervalHours * 60 * 60 * 1000;
    const overlapMs = config.sync.overlapMinutes * 60 * 1000;

    log.info(
      {
        concurrency: config.rateLimit.concurrency,
        minSyncIntervalHours: config.sync.minSyncIntervalHours,
      },
      "Starting sync cycle"
    );

    const { stoppedEarly, failures } = await runWithConcurrency(
      streamTrackedRepos("active"),
      async (record) => {
        const now = new Date();
        const nowMs = now.getTime();
        const nowIso = now.toISOString();

        // Skip repos already synced within minSyncIntervalHours
        if (record.lastSyncedAt) {
          const lastSyncedMs = new Date(record.lastSyncedAt).getTime();
          if (nowMs - lastSyncedMs < minIntervalMs) {
            skipped++;
            log.debug({ url: record.url, lastSyncedAt: record.lastSyncedAt }, "Skipping recently synced repo");
            return;
          }
        }

        // Stage 1 (initial backfill) vs Stage 2 (incremental delta)
        const isInitial = !record.lastSyncedAt;
        const sinceDate = isInitial
          ? monthsAgoIso(config.sync.initialLookbackMonths, now)
          : new Date(new Date(record.lastSyncedAt!).getTime() - overlapMs).toISOString();

        const repoStart = Date.now();
        log.info(
          { url: record.url, mode: isInitial ? "backfill" : "incremental", sinceDate },
          "Syncing repo"
        );

        const data = await fetchRepoData(
          token,
          record.url,
          sinceDate,
          nowIso,
          queries,
          config.retry,
          config.rateLimit.delayMs
        );

        const retentionCutoffIso = monthsAgoIso(config.sync.initialLookbackMonths, now);
        await upsertIssuesToDb(data.repo, data.issues.map(flattenIssue));
        await upsertPrsToDb(data.repo, data.prs.map(flattenPr));

        const { issuesDeleted, prsDeleted } = await pruneOldRepoItems(
          data.repo,
          retentionCutoffIso
        );
        if (issuesDeleted > 0 || prsDeleted > 0) {
          prunerLog.info(
            { repo: data.repo, issuesDeleted, prsDeleted, cutoffIso: retentionCutoffIso },
            "Pruned old items"
          );
        }

        const allIssues = await getIssuesForRepo(data.repo);
        const allPrs = await getPrsForRepo(data.repo);
        const report = analyzeRepoFromFlat(
          data.repo,
          data.meta,
          allIssues,
          allPrs,
          retentionCutoffIso,
          nowIso,
          config.analyzer
        );
        await saveReportToDb(report);

        await updateRepoLastSyncedAt(record.url, nowIso);
        synced++;
        log.info(
          {
            repo: data.repo,
            addedIssues: data.issues.length,
            addedPrs: data.prs.length,
            totalIssues: allIssues.length,
            totalPrs: allPrs.length,
            durationMs: Date.now() - repoStart,
          },
          "Synced repo"
        );
      },
      config.rateLimit,
      (err) => err instanceof FatalSyncError
    );

    log.info(
      {
        synced,
        skipped,
        failed: failures,
        stoppedEarly,
        durationMs: Date.now() - cycleStart,
      },
      "Sync cycle complete"
    );
  } finally {
    isRunning = false;
  }
}

export function startSyncer(): void {
  const { sync, rateLimit } = loadAppConfig();
  const intervalMs = Math.max(1, sync.runIntervalMinutes) * 60 * 1000;

  log.info(
    {
      runIntervalMinutes: sync.runIntervalMinutes,
      minSyncIntervalHours: sync.minSyncIntervalHours,
      concurrency: rateLimit.concurrency,
    },
    "Background syncer started"
  );

  void runSyncCycle().catch((err) => log.error({ err }, "Sync cycle failed"));

  const timer = setInterval(() => {
    void runSyncCycle().catch((err) => log.error({ err }, "Sync cycle failed"));
  }, intervalMs);

  const shutdown = async (signal: string) => {
    log.info({ signal }, "Shutting down background syncer...");
    clearInterval(timer);
    try {
      await closeDb();
      log.info("Database connection closed");
    } catch (err) {
      log.error({ err }, "Error while closing database");
    }
    process.exit(0);
  };

  process.once("SIGINT", () => void shutdown("SIGINT"));
  process.once("SIGTERM", () => void shutdown("SIGTERM"));
}

if (require.main === module) {
  if (process.argv.includes("--once")) {
    void (async () => {
      let exitCode = 0;
      try {
        await runSyncCycle();
      } catch (err) {
        log.error({ err }, "One-shot sync cycle failed");
        exitCode = 1;
      } finally {
        await closeDb().catch((err) =>
          log.error({ err }, "Error while closing database")
        );
        process.exit(exitCode);
      }
    })();
  } else {
    startSyncer();
  }
}
