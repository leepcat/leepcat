export type AuthorAssociation =
  | "COLLABORATOR"
  | "CONTRIBUTOR"
  | "FIRST_TIMER"
  | "FIRST_TIME_CONTRIBUTOR"
  | "MANNEQUIN"
  | "MEMBER"
  | "NONE"
  | "OWNER";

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
    edges: Array<{
      size: number;
      node: { name: string };
    }>;
  };
  repositoryTopics: {
    nodes: Array<{ topic: { name: string } }>;
  };
  latestRelease: {
    tagName: string;
    publishedAt: string;
  } | null;
  contributing: { oid: string } | null;
  coc: { oid: string } | null;
  issueTpl: { oid: string } | null;
  readme1: { text?: string | null } | null;
  readme2: { text?: string | null } | null;
}

export interface RawIssueNode {
  number: number;
  title: string;
  state: "OPEN" | "CLOSED";
  createdAt: string;
  updatedAt?: string;
  closedAt: string | null;
  author: { login: string } | null;
  authorAssociation: AuthorAssociation | string;
  assignees: { nodes: Array<{ login: string }> };
  labels: { nodes: Array<{ name: string }> };
  comments: { totalCount: number };
  closedByPullRequestsReferences: {
    nodes: Array<{ number: number; state: string }>;
  };
}

export interface RawPullRequestNode {
  number: number;
  title: string;
  state: "OPEN" | "CLOSED" | "MERGED";
  isDraft: boolean;
  createdAt: string;
  updatedAt?: string;
  mergedAt: string | null;
  closedAt: string | null;
  author: { login: string } | null;
  authorAssociation: AuthorAssociation | string;
  assignees: { nodes: Array<{ login: string }> };
  labels: { nodes: Array<{ name: string }> };
  comments: { totalCount: number };
  reviews: { totalCount: number };
  closingIssuesReferences: {
    nodes: Array<{ number: number; state: string }>;
  };
}

export interface RawRepoData {
  owner: string;
  name: string;
  repo: string;
  cutoffDate: Date;
  endDate: Date;
  generatedAt: Date;
  meta: RawRepoMeta;
  issues: RawIssueNode[];
  pullRequests: RawPullRequestNode[];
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

export interface LanguageShare {
  name: string;
  percent: number;
}

export interface Bucket3Metadata {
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
}

export interface ContribGroupStats {
  uniqueAuthors: number;
  totalPrs: number;
  merged: number;
  closed: number;
  openReady: number;
  top3Share: string;
}

export interface TopContributorItem {
  login: string;
  prs: number;
  merged: number;
}

export interface UnclaimedIssueItem {
  number: number;
  title: string;
  url: string;
  labels: string[];
}

export interface Bucket1Summary {
  totalIssuesHuman: number;
  openIssuesHuman: number;
  closedIssuesHuman: number;
  totalPrsHuman: number;
  openPrsReady: number;
  openPrsDraft: number;
  closedPrsHuman: number;
  mergedPrsHuman: number;
  medianMergeTeamDays: number;
  medianMergeOutDays: number;
  medianClosePrTeamDays: number;
  medianClosePrOutDays: number;
  medianCloseIssTeamDays: number;
  medianCloseIssOutDays: number;
  botIssuesOpen: number;
  botIssuesClosed: number;
  botPrsOpen: number;
  botPrsMerged: number;
  botPrsClosed: number;
  teamContrib: ContribGroupStats;
  outsideContrib: ContribGroupStats;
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
  unclaimedShortlist: UnclaimedIssueItem[];
}

export interface Bucket2Details {
  prsHuman: FlatPr[];
  issuesHuman: FlatIssue[];
  prsBots: FlatPr[];
  issuesBots: FlatIssue[];
}

export interface MarkdownCopyOptions {
  includeMetadata: boolean;
  includeSummary: boolean;
  includeDetails: boolean;
  includeBots: boolean;
}

export interface RepoEvaluationReport {
  repo: string;
  cutoffDate: Date;
  endDate: Date;
  generatedAt: Date;
  bucket3: Bucket3Metadata;
  bucket1: Bucket1Summary;
  bucket2: Bucket2Details;
}

export type BackendRepoSummary = Omit<
  RepoEvaluationReport,
  "cutoffDate" | "endDate" | "generatedAt" | "bucket2"
> & {
  cutoffDate: string;
  endDate: string;
  generatedAt: string;
};

export type BackendRepoReport = BackendRepoSummary & {
  bucket2: Bucket2Details;
};
