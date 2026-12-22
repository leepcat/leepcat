export interface RawRepoMeta {
  url: string;
  owner?: { avatarUrl: string } | null;
  description: string | null;
  homepageUrl: string | null;
  stargazerCount: number;
  forkCount: number;
  watchers: { totalCount: number };
  pushedAt: string;
  hasIssuesEnabled: boolean;
  hasDiscussionsEnabled: boolean;
  defaultBranchRef: { name: string } | null;
  licenseInfo: { spdxId: string | null } | null;
  primaryLanguage: { name: string } | null;
  languages: {
    totalSize: number;
    edges: { size: number; node: { name: string } }[];
  };
  repositoryTopics: {
    nodes: { topic: { name: string } }[];
  };
  latestRelease: { tagName: string; publishedAt: string } | null;
  contributing: { oid: string } | null;
  coc: { oid: string } | null;
  issueTpl: { oid: string } | null;
  readme1: { text?: string } | null;
  readme2: { text?: string } | null;
}

export interface RawIssueNode {
  number: number;
  title: string;
  state: "OPEN" | "CLOSED";
  createdAt: string;
  updatedAt: string;
  closedAt: string | null;
  author: { login: string } | null;
  authorAssociation: string;
  assignees: { nodes: { login: string }[] };
  labels: { nodes: { name: string }[] };
  comments: { totalCount: number };
  closedByPullRequestsReferences: { nodes: { number: number; state: string }[] };
}

export interface RawPrNode {
  number: number;
  title: string;
  state: "OPEN" | "CLOSED" | "MERGED";
  isDraft: boolean;
  createdAt: string;
  updatedAt: string;
  mergedAt: string | null;
  closedAt: string | null;
  author: { login: string } | null;
  authorAssociation: string;
  assignees: { nodes: { login: string }[] };
  labels: { nodes: { name: string }[] };
  comments: { totalCount: number };
  reviews: { totalCount: number };
  closingIssuesReferences: { nodes: { number: number; state: string }[] };
}

export interface ContributorStats {
  uniqueAuthors: number;
  totalPrs: number;
  merged: number;
  closed: number;
  openReady: number;
  top3Share: string;
}

export interface FlatPr {
  number: number;
  title: string;
  state: string;
  isDraft: boolean;
  createdAt: string;
  updatedAt: string;
  mergedAt: string | null;
  closedAt: string | null;
  author: string;
  authorAssociation: string;
  assignees: string[];
  labels: string[];
  comments: number;
  reviews: number;
  linkedIssues: { number: number; state: string }[];
}

export interface FlatIssue {
  number: number;
  title: string;
  state: string;
  createdAt: string;
  updatedAt: string;
  closedAt: string | null;
  author: string;
  authorAssociation: string;
  assignees: string[];
  labels: string[];
  comments: number;
  linkedPrs: { number: number; state: string }[];
}

export interface RepoEvaluationReport {
  repo: string;
  cutoffDate: string;
  endDate: string;
  generatedAt: string;
  bucket3: {
    url: string;
    avatarUrl: string | null;
    description: string;
    stars: number;
    forks: number;
    watchers: number;
    license: string;
    defaultBranch: string;
    lastPush: string;
    latestRelease: string;
    languages: string;
    topics: string;
    healthFlags: string;
    readmeExcerpt: string;
  };
  bucket1: {
    totalIssuesHuman: number;
    totalPrsHuman: number;
    openIssuesHuman: number;
    openPrsReady: number;
    openPrsDraft: number;
    closedIssuesHuman: number;
    closedPrsHuman: number;
    mergedPrsHuman: number;
    medianMergeTeamDays: number;
    medianMergeOutDays: number;
    medianCloseIssTeamDays: number;
    medianCloseIssOutDays: number;
    medianClosePrTeamDays: number;
    medianClosePrOutDays: number;
    botIssuesOpen: number;
    botIssuesClosed: number;
    botPrsOpen: number;
    botPrsMerged: number;
    botPrsClosed: number;
    teamContrib: ContributorStats;
    outsideContrib: ContributorStats;
    top5OutsideStr: string;
    zeroActivityReadyPrs: number;
    medianOpenOutsideActivity: number;
    staleReadyPrs: number;
    blockedReadyPrs: number;
    mergedOutsideSizes: { xsS: number; m: number; lXl: number };
    unclaimedCount: number;
    unclaimedGfiCount: number;
    unclaimedBugCount: number;
    unclaimedEnhCount: number;
    unclaimedTriageCount: number;
    unclaimedShortlist: {
      number: number;
      url: string;
      title: string;
      labels: string[];
    }[];
  };
  bucket2: {
    prsHuman: FlatPr[];
    issuesHuman: FlatIssue[];
    prsBots: FlatPr[];
    issuesBots: FlatIssue[];
  };
}
