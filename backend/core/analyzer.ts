import type {
  ContributorStats,
  FlatIssue,
  FlatPr,
  RawIssueNode,
  RawPrNode,
  RawRepoMeta,
  RepoEvaluationReport,
} from "./types";

export interface AnalyzerOptions {
  stalePrDays: number;
  unclaimedShortlistLimit: number;
  readmeExcerptLength: number;
  topOutsideLimit: number;
  topContribShareLimit: number;
}

export const DEFAULT_ANALYZER_OPTIONS: AnalyzerOptions = {
  stalePrDays: 30,
  unclaimedShortlistLimit: 25,
  readmeExcerptLength: 400,
  topOutsideLimit: 5,
  topContribShareLimit: 3,
};

const TEAM_ASSOCIATIONS = new Set(["OWNER", "MEMBER", "COLLABORATOR"]);

export function isBot(login: string): boolean {
  const lower = login.toLowerCase();
  return lower.endsWith("[bot]") || lower.includes("dependabot") || lower.includes("renovate");
}

function isTeam(assoc: string): boolean {
  return TEAM_ASSOCIATIONS.has(assoc);
}

function daysBetween(startIso: string, endIso: string): number {
  const ms = new Date(endIso).getTime() - new Date(startIso).getTime();
  return Number((ms / (1000 * 60 * 60 * 24)).toFixed(1));
}

function median(values: number[]): number {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  const val = sorted.length % 2 !== 0 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
  return Number(val.toFixed(1));
}

function formatDDMMYYYY(iso: string): string {
  const d = new Date(iso);
  const dd = String(d.getUTCDate()).padStart(2, "0");
  const mm = String(d.getUTCMonth() + 1).padStart(2, "0");
  return `${dd}/${mm}/${d.getUTCFullYear()}`;
}

function computeContribStats(prs: FlatPr[], topLimit: number): ContributorStats {
  const counts = new Map<string, number>();
  let merged = 0;
  let closed = 0;
  let openReady = 0;

  for (const p of prs) {
    counts.set(p.author, (counts.get(p.author) ?? 0) + 1);
    if (p.state === "MERGED") merged++;
    else if (p.state === "CLOSED") closed++;
    else if (p.state === "OPEN" && !p.isDraft) openReady++;
  }

  const sortedCounts = [...counts.values()].sort((a, b) => b - a);
  const topN = sortedCounts.slice(0, topLimit).reduce((acc, n) => acc + n, 0);
  const share = prs.length > 0 ? `${Math.round((topN / prs.length) * 100)}%` : "0%";

  return {
    uniqueAuthors: counts.size,
    totalPrs: prs.length,
    merged,
    closed,
    openReady,
    top3Share: share,
  };
}

export function flattenPr(p: RawPrNode): FlatPr {
  return {
    number: p.number,
    title: p.title,
    state: p.state,
    isDraft: p.isDraft,
    createdAt: p.createdAt,
    updatedAt: p.updatedAt,
    mergedAt: p.mergedAt,
    closedAt: p.closedAt,
    author: p.author?.login ?? "ghost",
    authorAssociation: p.authorAssociation,
    assignees: p.assignees.nodes.map((a) => a.login),
    labels: p.labels.nodes.map((l) => l.name),
    comments: p.comments.totalCount,
    reviews: p.reviews.totalCount,
    linkedIssues: p.closingIssuesReferences.nodes,
  };
}

export function flattenIssue(i: RawIssueNode): FlatIssue {
  return {
    number: i.number,
    title: i.title,
    state: i.state,
    createdAt: i.createdAt,
    updatedAt: i.updatedAt,
    closedAt: i.closedAt,
    author: i.author?.login ?? "ghost",
    authorAssociation: i.authorAssociation,
    assignees: i.assignees.nodes.map((a) => a.login),
    labels: i.labels.nodes.map((l) => l.name),
    comments: i.comments.totalCount,
    linkedPrs: i.closedByPullRequestsReferences.nodes,
  };
}

export function analyzeRepoFromFlat(
  repo: string,
  meta: RawRepoMeta,
  flatIssues: FlatIssue[],
  flatPrs: FlatPr[],
  cutoffDate: string,
  endDate: string,
  options: AnalyzerOptions = DEFAULT_ANALYZER_OPTIONS
): RepoEvaluationReport {
  const generatedAt = new Date().toISOString();
  const nowMs = Date.now();

  const prsHuman: FlatPr[] = [];
  const prsBots: FlatPr[] = [];
  for (const p of flatPrs) {
    if (isBot(p.author)) prsBots.push(p);
    else prsHuman.push(p);
  }

  const issuesHuman: FlatIssue[] = [];
  const issuesBots: FlatIssue[] = [];
  for (const i of flatIssues) {
    if (isBot(i.author)) issuesBots.push(i);
    else issuesHuman.push(i);
  }

  // Bucket 3: Repo Metadata
  const languages = meta.languages.edges
    .map((e) => {
      const pct = meta.languages.totalSize > 0 ? Math.round((e.size / meta.languages.totalSize) * 100) : 0;
      return `${e.node.name} (${pct}%)`;
    })
    .join(", ");

  const healthFlags =
    [
      meta.contributing ? "CONTRIBUTING" : null,
      meta.coc ? "CODE_OF_CONDUCT" : null,
      meta.issueTpl ? "ISSUE_TEMPLATE" : null,
    ]
      .filter(Boolean)
      .join(", ") || "None";

  const rawReadme = meta.readme1?.text ?? meta.readme2?.text ?? "";
  const readmeExcerpt = rawReadme.replace(/\r?\n/g, " ").trim().slice(0, options.readmeExcerptLength);

  // Bucket 1: Metrics
  const openIssues = issuesHuman.filter((i) => i.state === "OPEN");
  const closedIssues = issuesHuman.filter((i) => i.state === "CLOSED");

  const openPrsReadyList = prsHuman.filter((p) => p.state === "OPEN" && !p.isDraft);
  const openPrsDraftList = prsHuman.filter((p) => p.state === "OPEN" && p.isDraft);
  const closedPrsList = prsHuman.filter((p) => p.state === "CLOSED");
  const mergedPrsList = prsHuman.filter((p) => p.state === "MERGED");

  const teamPrs = prsHuman.filter((p) => isTeam(p.authorAssociation));
  const outsidePrs = prsHuman.filter((p) => !isTeam(p.authorAssociation));

  const outsideAuthorCounts = new Map<string, number>();
  for (const p of outsidePrs) {
    outsideAuthorCounts.set(p.author, (outsideAuthorCounts.get(p.author) ?? 0) + 1);
  }
  const top5OutsideStr =
    [...outsideAuthorCounts.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, options.topOutsideLimit)
      .map(([author, count]) => `${author} (${count})`)
      .join(", ") || "None";

  const openOutsidePrs = openPrsReadyList.filter((p) => !isTeam(p.authorAssociation));
  const mergedOutsidePrs = mergedPrsList.filter((p) => !isTeam(p.authorAssociation));

  const mergedOutsideSizes = { xsS: 0, m: 0, lXl: 0 };
  for (const p of mergedOutsidePrs) {
    const lbls = p.labels.map((l) => l.toLowerCase());
    if (lbls.some((l) => l.includes("size/xs") || l.includes("size/s"))) mergedOutsideSizes.xsS++;
    else if (lbls.some((l) => l.includes("size/m"))) mergedOutsideSizes.m++;
    else if (lbls.some((l) => l.includes("size/l") || l.includes("size/xl"))) mergedOutsideSizes.lXl++;
  }

  const unclaimed = openIssues.filter(
    (i) => i.assignees.length === 0 && !i.linkedPrs.some((r) => r.state === "OPEN")
  );
  const hasLabel = (i: FlatIssue, keys: string[]) =>
    i.labels.some((l) => keys.some((k) => l.toLowerCase().includes(k)));

  const report: RepoEvaluationReport = {
    repo,
    cutoffDate,
    endDate,
    generatedAt,
    bucket3: {
      url: meta.url,
      avatarUrl: meta.owner?.avatarUrl ?? null,
      description: meta.description ?? "",
      stars: meta.stargazerCount,
      forks: meta.forkCount,
      watchers: meta.watchers.totalCount,
      license: meta.licenseInfo?.spdxId ?? "Unknown",
      defaultBranch: meta.defaultBranchRef?.name ?? "main",
      lastPush: formatDDMMYYYY(meta.pushedAt),
      latestRelease: meta.latestRelease
        ? `${meta.latestRelease.tagName} (${formatDDMMYYYY(meta.latestRelease.publishedAt)})`
        : "None",
      languages,
      topics: meta.repositoryTopics.nodes.map((n) => n.topic.name).join(", ") || "None",
      healthFlags,
      readmeExcerpt,
    },
    bucket1: {
      totalIssuesHuman: issuesHuman.length,
      totalPrsHuman: prsHuman.length,
      openIssuesHuman: openIssues.length,
      openPrsReady: openPrsReadyList.length,
      openPrsDraft: openPrsDraftList.length,
      closedIssuesHuman: closedIssues.length,
      closedPrsHuman: closedPrsList.length,
      mergedPrsHuman: mergedPrsList.length,
      medianMergeTeamDays: median(
        mergedPrsList
          .filter((p) => isTeam(p.authorAssociation) && p.mergedAt)
          .map((p) => daysBetween(p.createdAt, p.mergedAt!))
      ),
      medianMergeOutDays: median(
        mergedPrsList
          .filter((p) => !isTeam(p.authorAssociation) && p.mergedAt)
          .map((p) => daysBetween(p.createdAt, p.mergedAt!))
      ),
      medianCloseIssTeamDays: median(
        closedIssues
          .filter((i) => isTeam(i.authorAssociation) && i.closedAt)
          .map((i) => daysBetween(i.createdAt, i.closedAt!))
      ),
      medianCloseIssOutDays: median(
        closedIssues
          .filter((i) => !isTeam(i.authorAssociation) && i.closedAt)
          .map((i) => daysBetween(i.createdAt, i.closedAt!))
      ),
      medianClosePrTeamDays: median(
        closedPrsList
          .filter((p) => isTeam(p.authorAssociation) && p.closedAt)
          .map((p) => daysBetween(p.createdAt, p.closedAt!))
      ),
      medianClosePrOutDays: median(
        closedPrsList
          .filter((p) => !isTeam(p.authorAssociation) && p.closedAt)
          .map((p) => daysBetween(p.createdAt, p.closedAt!))
      ),
      botIssuesOpen: issuesBots.filter((i) => i.state === "OPEN").length,
      botIssuesClosed: issuesBots.filter((i) => i.state === "CLOSED").length,
      botPrsOpen: prsBots.filter((p) => p.state === "OPEN").length,
      botPrsMerged: prsBots.filter((p) => p.state === "MERGED").length,
      botPrsClosed: prsBots.filter((p) => p.state === "CLOSED").length,
      teamContrib: computeContribStats(teamPrs, options.topContribShareLimit),
      outsideContrib: computeContribStats(outsidePrs, options.topContribShareLimit),
      top5OutsideStr,
      zeroActivityReadyPrs: openPrsReadyList.filter((p) => p.comments + p.reviews === 0).length,
      medianOpenOutsideActivity: median(openOutsidePrs.map((p) => p.comments + p.reviews)),
      staleReadyPrs: openPrsReadyList.filter(
        (p) => (nowMs - new Date(p.createdAt).getTime()) / (1000 * 60 * 60 * 24) > options.stalePrDays
      ).length,
      blockedReadyPrs: openPrsReadyList.filter((p) =>
        p.labels.some((l) => l.toLowerCase().includes("blocked") || l.toLowerCase().includes("rebase"))
      ).length,
      mergedOutsideSizes,
      unclaimedCount: unclaimed.length,
      unclaimedGfiCount: unclaimed.filter((i) => hasLabel(i, ["good first issue", "help wanted"])).length,
      unclaimedBugCount: unclaimed.filter((i) => hasLabel(i, ["bug"])).length,
      unclaimedEnhCount: unclaimed.filter((i) => hasLabel(i, ["enhancement", "feature"])).length,
      unclaimedTriageCount: unclaimed.filter((i) => hasLabel(i, ["needs-triage", "triage"])).length,
      unclaimedShortlist: unclaimed.slice(0, options.unclaimedShortlistLimit).map((i) => ({
        number: i.number,
        url: `https://github.com/${repo}/issues/${i.number}`,
        title: i.title,
        labels: i.labels,
      })),
    },
    bucket2: {
      prsHuman,
      issuesHuman,
      prsBots,
      issuesBots,
    },
  };

  return report;
}

export function analyzeRepo(
  repo: string,
  meta: RawRepoMeta,
  rawIssues: RawIssueNode[],
  rawPrs: RawPrNode[],
  cutoffDate: string,
  endDate: string,
  options: AnalyzerOptions = DEFAULT_ANALYZER_OPTIONS
): RepoEvaluationReport {
  return analyzeRepoFromFlat(
    repo,
    meta,
    rawIssues.map(flattenIssue),
    rawPrs.map(flattenPr),
    cutoffDate,
    endDate,
    options
  );
}
