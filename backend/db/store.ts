import { and, asc, desc, eq, gt, lt, sql } from "drizzle-orm";
import { isBot } from "../core/analyzer";
import type { FlatIssue, FlatPr, RepoEvaluationReport } from "../core/types";
import { db } from "./connection";
import {
  repoIssues,
  repoPrs,
  repoReports,
  trackedRepos,
  type RepoStatus,
} from "./schema";

const UPSERT_CHUNK_SIZE = 100;

export interface TrackedRepoRecord {
  url: string;
  status: RepoStatus;
  lastSyncedAt: string | null;
}

export async function saveReportToDb(report: RepoEvaluationReport): Promise<void> {
  const summary = {
    repo: report.repo,
    cutoffDate: report.cutoffDate,
    endDate: report.endDate,
    generatedAt: report.generatedAt,
    bucket3: report.bucket3,
    bucket1: report.bucket1,
  };

  const values = {
    repo: report.repo,
    cutoffDate: report.cutoffDate,
    endDate: report.endDate,
    generatedAt: report.generatedAt,
    stars: report.bucket3.stars,
    openIssuesHuman: report.bucket1.openIssuesHuman,
    data: JSON.stringify(summary),
  };

  await db
    .insert(repoReports)
    .values(values)
    .onConflictDoUpdate({
      target: repoReports.repo,
      set: {
        cutoffDate: values.cutoffDate,
        endDate: values.endDate,
        generatedAt: values.generatedAt,
        stars: values.stars,
        openIssuesHuman: values.openIssuesHuman,
        data: values.data,
      },
    });
}

export async function upsertIssuesToDb(repo: string, issues: FlatIssue[]): Promise<void> {
  if (issues.length === 0) return;

  await db.transaction(async (tx) => {
    for (let i = 0; i < issues.length; i += UPSERT_CHUNK_SIZE) {
      const chunk = issues.slice(i, i + UPSERT_CHUNK_SIZE).map((issue) => ({
        repo,
        number: issue.number,
        title: issue.title,
        state: issue.state,
        createdAt: issue.createdAt,
        updatedAt: issue.updatedAt,
        closedAt: issue.closedAt,
        author: issue.author,
        authorAssociation: issue.authorAssociation,
        assignees: JSON.stringify(issue.assignees),
        labels: JSON.stringify(issue.labels),
        comments: issue.comments,
        linkedPrs: JSON.stringify(issue.linkedPrs),
      }));

      await tx
        .insert(repoIssues)
        .values(chunk)
        .onConflictDoUpdate({
          target: [repoIssues.repo, repoIssues.number],
          set: {
            title: sql`excluded.title`,
            state: sql`excluded.state`,
            createdAt: sql`excluded.created_at`,
            updatedAt: sql`excluded.updated_at`,
            closedAt: sql`excluded.closed_at`,
            author: sql`excluded.author`,
            authorAssociation: sql`excluded.author_association`,
            assignees: sql`excluded.assignees`,
            labels: sql`excluded.labels`,
            comments: sql`excluded.comments`,
            linkedPrs: sql`excluded.linked_prs`,
          },
        });
    }
  });
}

export async function upsertPrsToDb(repo: string, prs: FlatPr[]): Promise<void> {
  if (prs.length === 0) return;

  await db.transaction(async (tx) => {
    for (let i = 0; i < prs.length; i += UPSERT_CHUNK_SIZE) {
      const chunk = prs.slice(i, i + UPSERT_CHUNK_SIZE).map((pr) => ({
        repo,
        number: pr.number,
        title: pr.title,
        state: pr.state,
        isDraft: pr.isDraft,
        createdAt: pr.createdAt,
        updatedAt: pr.updatedAt,
        mergedAt: pr.mergedAt,
        closedAt: pr.closedAt,
        author: pr.author,
        authorAssociation: pr.authorAssociation,
        assignees: JSON.stringify(pr.assignees),
        labels: JSON.stringify(pr.labels),
        comments: pr.comments,
        reviews: pr.reviews,
        linkedIssues: JSON.stringify(pr.linkedIssues),
      }));

      await tx
        .insert(repoPrs)
        .values(chunk)
        .onConflictDoUpdate({
          target: [repoPrs.repo, repoPrs.number],
          set: {
            title: sql`excluded.title`,
            state: sql`excluded.state`,
            isDraft: sql`excluded.is_draft`,
            createdAt: sql`excluded.created_at`,
            updatedAt: sql`excluded.updated_at`,
            mergedAt: sql`excluded.merged_at`,
            closedAt: sql`excluded.closed_at`,
            author: sql`excluded.author`,
            authorAssociation: sql`excluded.author_association`,
            assignees: sql`excluded.assignees`,
            labels: sql`excluded.labels`,
            comments: sql`excluded.comments`,
            reviews: sql`excluded.reviews`,
            linkedIssues: sql`excluded.linked_issues`,
          },
        });
    }
  });
}

export async function pruneOldRepoItems(
  repo: string,
  cutoffIso: string
): Promise<{ issuesDeleted: number; prsDeleted: number }> {
  return db.transaction(async (tx) => {
    const issuesResult = await tx
      .delete(repoIssues)
      .where(and(eq(repoIssues.repo, repo), lt(repoIssues.updatedAt, cutoffIso)));
    const prsResult = await tx
      .delete(repoPrs)
      .where(and(eq(repoPrs.repo, repo), lt(repoPrs.updatedAt, cutoffIso)));

    return {
      issuesDeleted: issuesResult.rowCount ?? 0,
      prsDeleted: prsResult.rowCount ?? 0,
    };
  });
}

export async function getIssuesForRepo(repo: string): Promise<FlatIssue[]> {
  const rows = await db
    .select()
    .from(repoIssues)
    .where(eq(repoIssues.repo, repo));

  return rows.map((row) => ({
    number: row.number,
    title: row.title,
    state: row.state,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
    closedAt: row.closedAt,
    author: row.author,
    authorAssociation: row.authorAssociation,
    assignees: JSON.parse(row.assignees) as string[],
    labels: JSON.parse(row.labels) as string[],
    comments: row.comments,
    linkedPrs: JSON.parse(row.linkedPrs) as { number: number; state: string }[],
  }));
}

export async function getPrsForRepo(repo: string): Promise<FlatPr[]> {
  const rows = await db
    .select()
    .from(repoPrs)
    .where(eq(repoPrs.repo, repo));

  return rows.map((row) => ({
    number: row.number,
    title: row.title,
    state: row.state,
    isDraft: row.isDraft,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
    mergedAt: row.mergedAt,
    closedAt: row.closedAt,
    author: row.author,
    authorAssociation: row.authorAssociation,
    assignees: JSON.parse(row.assignees) as string[],
    labels: JSON.parse(row.labels) as string[],
    comments: row.comments,
    reviews: row.reviews,
    linkedIssues: JSON.parse(row.linkedIssues) as { number: number; state: string }[],
  }));
}

export async function addRepoToDb(url: string, status: RepoStatus = "active"): Promise<void> {
  const normalized = url.trim().replace(/\/+$/, "");
  const now = new Date().toISOString();

  await db
    .insert(trackedRepos)
    .values({
      url: normalized,
      status,
      addedAt: now,
      updatedAt: now,
      lastSyncedAt: null,
    })
    .onConflictDoNothing({ target: trackedRepos.url });
}

export async function setRepoStatus(url: string, status: RepoStatus): Promise<void> {
  const normalized = url.trim().replace(/\/+$/, "");

  await db
    .update(trackedRepos)
    .set({
      status,
      updatedAt: new Date().toISOString(),
    })
    .where(eq(trackedRepos.url, normalized));
}

export async function updateRepoLastSyncedAt(url: string, syncedAt: string): Promise<void> {
  const normalized = url.trim().replace(/\/+$/, "");

  await db
    .update(trackedRepos)
    .set({
      lastSyncedAt: syncedAt,
      updatedAt: syncedAt,
    })
    .where(eq(trackedRepos.url, normalized));
}

export async function removeRepoFromDb(url: string): Promise<void> {
  const normalized = url.trim().replace(/\/+$/, "");
  const parts = normalized.split("/");
  const repo = `${parts[parts.length - 2]}/${parts[parts.length - 1]}`;

  await db.transaction(async (tx) => {
    await tx.delete(trackedRepos).where(eq(trackedRepos.url, normalized));
    await tx.delete(repoReports).where(eq(repoReports.repo, repo));
    await tx.delete(repoIssues).where(eq(repoIssues.repo, repo));
    await tx.delete(repoPrs).where(eq(repoPrs.repo, repo));
  });
}

export async function getTrackedReposBatchFromDb(
  status: RepoStatus = "active",
  limit = 100,
  afterUrl?: string
): Promise<TrackedRepoRecord[]> {
  const condition = afterUrl
    ? and(eq(trackedRepos.status, status), gt(trackedRepos.url, afterUrl))
    : eq(trackedRepos.status, status);

  return db
    .select({
      url: trackedRepos.url,
      status: trackedRepos.status,
      lastSyncedAt: trackedRepos.lastSyncedAt,
    })
    .from(trackedRepos)
    .where(condition)
    .orderBy(asc(trackedRepos.url))
    .limit(limit);
}

export async function getFullRepoReport(repo: string): Promise<RepoEvaluationReport | null> {
  const [row] = await db
    .select({ data: repoReports.data })
    .from(repoReports)
    .where(eq(repoReports.repo, repo))
    .limit(1);

  if (!row) return null;

  const summary = JSON.parse(row.data) as Omit<RepoEvaluationReport, "bucket2">;
  const allIssues = await getIssuesForRepo(repo);
  const allPrs = await getPrsForRepo(repo);

  const issuesHuman: FlatIssue[] = [];
  const issuesBots: FlatIssue[] = [];
  for (const issue of allIssues) {
    if (isBot(issue.author)) issuesBots.push(issue);
    else issuesHuman.push(issue);
  }

  const prsHuman: FlatPr[] = [];
  const prsBots: FlatPr[] = [];
  for (const pr of allPrs) {
    if (isBot(pr.author)) prsBots.push(pr);
    else prsHuman.push(pr);
  }

  return {
    ...summary,
    bucket2: {
      prsHuman,
      issuesHuman,
      prsBots,
      issuesBots,
    },
  };
}

export async function getAllRepoSummaries(): Promise<Omit<RepoEvaluationReport, "bucket2">[]> {
  const rows = await db
    .select({ data: repoReports.data })
    .from(repoReports)
    .orderBy(desc(repoReports.stars));

  return rows.map((row) => JSON.parse(row.data) as Omit<RepoEvaluationReport, "bucket2">);
}

export async function getReposBatchFromDb(
  status: RepoStatus = "active",
  limit = 100,
  afterUrl?: string
): Promise<string[]> {
  const rows = await getTrackedReposBatchFromDb(status, limit, afterUrl);
  return rows.map((row) => row.url);
}
