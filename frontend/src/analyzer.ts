import type {
  Bucket1Summary,
  Bucket3Metadata,
  ContribGroupStats,
  FlatIssue,
  FlatPr,
  LanguageShare,
  RawIssueNode,
  RawPullRequestNode,
  RawRepoData,
  RepoEvaluationReport,
  TopContributorItem,
} from "./types";

const TEAM_ROLES: ReadonlySet<string> = new Set([
  "OWNER",
  "MEMBER",
  "COLLABORATOR",
]);

const BOT_RX =
  /(\[bot\]$|^(dependabot|renovate|github-actions|codecov|stale|mergify|k8s-ci-robot|prow|pre-commit-ci|snyk-bot|allcontributors|netlify|vercel)(-bot)?$)/i;

const NON_ACTIONABLE_LABEL_RX =
  /^(question|duplicate|wontfix|invalid|stale|on hold|blocked)$/i;

export function isBotLogin(login?: string | null): boolean {
  if (!login) return false;
  return BOT_RX.test(login);
}

export function isTeamRole(assoc: string): boolean {
  return TEAM_ROLES.has(assoc);
}

function median(values: number[]): number {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  const val =
    sorted.length % 2 === 1
      ? sorted[mid]
      : (sorted[mid - 1] + sorted[mid]) / 2;
  return Number(val.toFixed(1));
}

function daysBetween(startIso: string, endIso: string): number {
  const ms = new Date(endIso).getTime() - new Date(startIso).getTime();
  return Number((ms / (1000 * 60 * 60 * 24)).toFixed(1));
}

export function formatDateDDMMYYYY(isoOrDate: string | Date): string {
  const d = typeof isoOrDate === "string" ? new Date(isoOrDate) : isoOrDate;
  const dd = String(d.getUTCDate()).padStart(2, "0");
  const mm = String(d.getUTCMonth() + 1).padStart(2, "0");
  const yyyy = d.getUTCFullYear();
  return `${dd}/${mm}/${yyyy}`;
}

export function parseLanguagesString(languages: string): LanguageShare[] {
  if (!languages || languages === "N/A" || languages === "None") return [];
  const shares: LanguageShare[] = [];
  for (const part of languages.split(",")) {
    const m = part.trim().match(/^(.+?)\s*\((\d+(?:\.\d+)?)%\)$/);
    if (m) {
      shares.push({
        name: m[1].trim(),
        percent: Number(m[2]),
      });
    }
  }
  return shares;
}

export function deriveTop5Outside(
  prsHuman: FlatPr[],
  top5OutsideStr: string
): TopContributorItem[] {
  if (prsHuman.length > 0) {
    const counts = new Map<string, { prs: number; merged: number }>();
    for (const pr of prsHuman) {
      if (isTeamRole(pr.authorAssociation)) continue;
      const prev = counts.get(pr.author) ?? { prs: 0, merged: 0 };
      prev.prs += 1;
      if (pr.state === "MERGED") prev.merged += 1;
      counts.set(pr.author, prev);
    }
    return Array.from(counts.entries())
      .map(([login, stats]) => ({ login, prs: stats.prs, merged: stats.merged }))
      .sort((a, b) => b.prs - a.prs)
      .slice(0, 5);
  }

  if (!top5OutsideStr || top5OutsideStr === "None") return [];
  const items: TopContributorItem[] = [];
  for (const part of top5OutsideStr.split(",")) {
    const m = part.trim().match(/^([^\s(]+)\s*\((\d+)(?:\s*PRs?,\s*(\d+)\s*merged)?\)$/i);
    if (m) {
      items.push({
        login: m[1],
        prs: Number(m[2]),
        merged: m[3] ? Number(m[3]) : 0,
      });
    }
  }
  return items;
}

export function flattenPr(p: RawPullRequestNode): FlatPr {
  return {
    number: p.number,
    title: p.title,
    state: p.state,
    isDraft: p.isDraft,
    createdAt: p.createdAt,
    updatedAt: p.updatedAt ?? p.mergedAt ?? p.closedAt ?? p.createdAt,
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
    updatedAt: i.updatedAt ?? i.closedAt ?? i.createdAt,
    closedAt: i.closedAt,
    author: i.author?.login ?? "ghost",
    authorAssociation: i.authorAssociation,
    assignees: i.assignees.nodes.map((a) => a.login),
    labels: i.labels.nodes.map((l) => l.name),
    comments: i.comments.totalCount,
    linkedPrs: i.closedByPullRequestsReferences.nodes,
  };
}

function computeContribStats(list: FlatPr[]): {
  stats: ContribGroupStats;
  grouped: Array<{ login: string; prs: FlatPr[]; merged: number }>;
} {
  const map = new Map<string, FlatPr[]>();
  for (const pr of list) {
    const arr = map.get(pr.author) ?? [];
    arr.push(pr);
    map.set(pr.author, arr);
  }

  const grouped = Array.from(map.entries())
    .map(([login, prs]) => ({
      login,
      prs,
      merged: prs.filter((p) => p.state === "MERGED").length,
    }))
    .sort((a, b) => b.prs.length - a.prs.length);

  const top3Sum = grouped
    .slice(0, 3)
    .reduce((acc, g) => acc + g.prs.length, 0);
  const top3Share =
    list.length > 0 ? `${Math.round((top3Sum / list.length) * 100)}%` : "0%";

  return {
    stats: {
      uniqueAuthors: grouped.length,
      totalPrs: list.length,
      merged: list.filter((p) => p.state === "MERGED").length,
      closed: list.filter((p) => p.state === "CLOSED").length,
      openReady: list.filter((p) => p.state === "OPEN" && !p.isDraft).length,
      top3Share,
    },
    grouped,
  };
}

export function analyzeRepoData(raw: RawRepoData): RepoEvaluationReport {
  const { repo, cutoffDate, endDate, generatedAt, meta, issues, pullRequests } =
    raw;

  const flatIssues = issues.map(flattenIssue);
  const flatPrs = pullRequests.map(flattenPr);

  const issHuman = flatIssues.filter((i) => !isBotLogin(i.author));
  const issBots = flatIssues.filter((i) => isBotLogin(i.author));
  const prHuman = flatPrs.filter((p) => !isBotLogin(p.author));
  const prBots = flatPrs.filter((p) => isBotLogin(p.author));

  const prTeam = prHuman.filter((p) => isTeamRole(p.authorAssociation));
  const prOut = prHuman.filter((p) => !isTeamRole(p.authorAssociation));
  const issTeam = issHuman.filter((i) => isTeamRole(i.authorAssociation));
  const issOut = issHuman.filter((i) => !isTeamRole(i.authorAssociation));

  const prOpenAll = prHuman.filter((p) => p.state === "OPEN");
  const prOpenDraft = prOpenAll.filter((p) => p.isDraft);
  const prOpenReady = prOpenAll.filter((p) => !p.isDraft);
  const prOutOpenReady = prOut.filter((p) => p.state === "OPEN" && !p.isDraft);

  const prMergeTeamDays = prTeam
    .filter((p) => p.state === "MERGED" && p.mergedAt)
    .map((p) => daysBetween(p.createdAt, p.mergedAt!));
  const prMergeOutDays = prOut
    .filter((p) => p.state === "MERGED" && p.mergedAt)
    .map((p) => daysBetween(p.createdAt, p.mergedAt!));

  const prCloseTeamDays = prTeam
    .filter((p) => p.state === "CLOSED" && p.closedAt)
    .map((p) => daysBetween(p.createdAt, p.closedAt!));
  const prCloseOutDays = prOut
    .filter((p) => p.state === "CLOSED" && p.closedAt)
    .map((p) => daysBetween(p.createdAt, p.closedAt!));

  const issCloseTeamDays = issTeam
    .filter((i) => i.state === "CLOSED" && i.closedAt)
    .map((i) => daysBetween(i.createdAt, i.closedAt!));
  const issCloseOutDays = issOut
    .filter((i) => i.state === "CLOSED" && i.closedAt)
    .map((i) => daysBetween(i.createdAt, i.closedAt!));

  const teamStats = computeContribStats(prTeam);
  const outStats = computeContribStats(prOut);

  const top5OutsideStr =
    outStats.grouped.length > 0
      ? outStats.grouped
          .slice(0, 5)
          .map((g) => `${g.login} (${g.prs.length})`)
          .join(", ")
      : "None";

  const zeroActivityReadyPrs = prOpenReady.filter(
    (p) => p.comments + p.reviews === 0
  ).length;

  const outOpenActivityVals = prOutOpenReady.map(
    (p) => p.comments + p.reviews
  );

  const staleReadyPrs = prOpenReady.filter(
    (p) =>
      (generatedAt.getTime() - new Date(p.createdAt).getTime()) /
        (1000 * 60 * 60 * 24) >
      30
  ).length;

  const blockedReadyPrs = prOpenReady.filter((p) =>
    p.labels.some((l) => /needs-rebase|blocked|conflict/i.test(l))
  ).length;

  let szXsS = 0;
  let szM = 0;
  let szLxl = 0;
  for (const p of prOut.filter((x) => x.state === "MERGED")) {
    const names = p.labels.map((l) => l.toLowerCase());
    if (names.some((n) => /size\/(xs|s)\b/.test(n))) szXsS++;
    else if (names.some((n) => /size\/m\b/.test(n))) szM++;
    else if (names.some((n) => /size\/(l|xl)\b/.test(n))) szLxl++;
  }

  const issOpenHuman = issHuman.filter((i) => i.state === "OPEN");
  const issUnclaimed = issOpenHuman.filter(
    (i) =>
      i.assignees.length === 0 &&
      i.linkedPrs.length === 0 &&
      !i.labels.some((l) => NON_ACTIONABLE_LABEL_RX.test(l))
  );

  const hasLabel = (issue: FlatIssue, rx: RegExp) =>
    issue.labels.some((l) => rx.test(l));

  const bucket1: Bucket1Summary = {
    totalIssuesHuman: issHuman.length,
    openIssuesHuman: issOpenHuman.length,
    closedIssuesHuman: issHuman.filter((i) => i.state === "CLOSED").length,
    totalPrsHuman: prHuman.length,
    openPrsReady: prOpenReady.length,
    openPrsDraft: prOpenDraft.length,
    closedPrsHuman: prHuman.filter((p) => p.state === "CLOSED").length,
    mergedPrsHuman: prHuman.filter((p) => p.state === "MERGED").length,
    medianMergeTeamDays: median(prMergeTeamDays),
    medianMergeOutDays: median(prMergeOutDays),
    medianClosePrTeamDays: median(prCloseTeamDays),
    medianClosePrOutDays: median(prCloseOutDays),
    medianCloseIssTeamDays: median(issCloseTeamDays),
    medianCloseIssOutDays: median(issCloseOutDays),
    botIssuesOpen: issBots.filter((i) => i.state === "OPEN").length,
    botIssuesClosed: issBots.filter((i) => i.state === "CLOSED").length,
    botPrsOpen: prBots.filter((p) => p.state === "OPEN").length,
    botPrsMerged: prBots.filter((p) => p.state === "MERGED").length,
    botPrsClosed: prBots.filter((p) => p.state === "CLOSED").length,
    teamContrib: teamStats.stats,
    outsideContrib: outStats.stats,
    top5OutsideStr,
    zeroActivityReadyPrs,
    medianOpenOutsideActivity: median(outOpenActivityVals),
    staleReadyPrs,
    blockedReadyPrs,
    mergedOutsideSizes: { xsS: szXsS, m: szM, lXl: szLxl },
    unclaimedCount: issUnclaimed.length,
    unclaimedGfiCount: issUnclaimed.filter((i) =>
      hasLabel(i, /good first issue|help wanted/i)
    ).length,
    unclaimedBugCount: issUnclaimed.filter((i) => hasLabel(i, /\bbug\b/i))
      .length,
    unclaimedEnhCount: issUnclaimed.filter((i) =>
      hasLabel(i, /enhancement|feature/i)
    ).length,
    unclaimedTriageCount: issUnclaimed.filter((i) =>
      hasLabel(i, /needs-triage/i)
    ).length,
    unclaimedShortlist: issUnclaimed.slice(0, 25).map((i) => ({
      number: i.number,
      title: i.title,
      url: `https://github.com/${repo}/issues/${i.number}`,
      labels: i.labels,
    })),
  };

  const languages = meta.languages.edges
    .map((e) => {
      const pct =
        meta.languages.totalSize > 0
          ? Math.round((e.size / meta.languages.totalSize) * 100)
          : 0;
      return `${e.node.name} (${pct}%)`;
    })
    .join(", ");

  const topics =
    meta.repositoryTopics.nodes.length > 0
      ? meta.repositoryTopics.nodes.map((t) => t.topic.name).join(", ")
      : "None";

  const latestRelease = meta.latestRelease
    ? `${meta.latestRelease.tagName} (${formatDateDDMMYYYY(meta.latestRelease.publishedAt)})`
    : "None";

  const healthFlags =
    [
      meta.contributing ? "CONTRIBUTING" : null,
      meta.coc ? "CODE_OF_CONDUCT" : null,
      meta.issueTpl ? "ISSUE_TEMPLATE" : null,
    ]
      .filter(Boolean)
      .join(", ") || "None";

  const readmeRaw = meta.readme1?.text || meta.readme2?.text || "";
  const readmeExcerpt =
    readmeRaw.length > 2500
      ? `${readmeRaw.slice(0, 2500).trim()}\n\n...[README truncated]`
      : readmeRaw.trim();

  const bucket3: Bucket3Metadata = {
    url: meta.url,
    avatarUrl: meta.owner?.avatarUrl ?? null,
    description: meta.description ?? "",
    stars: meta.stargazerCount,
    forks: meta.forkCount,
    watchers: meta.watchers.totalCount,
    license: meta.licenseInfo?.spdxId ?? "Unknown",
    defaultBranch: meta.defaultBranchRef?.name ?? "main",
    lastPush: formatDateDDMMYYYY(meta.pushedAt),
    latestRelease,
    languages,
    topics,
    healthFlags,
    readmeExcerpt,
  };

  return {
    repo,
    cutoffDate,
    endDate,
    generatedAt,
    bucket3,
    bucket1,
    bucket2: {
      prsHuman: prHuman,
      issuesHuman: issHuman,
      prsBots: prBots,
      issuesBots: issBots,
    },
  };
}
