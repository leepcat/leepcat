import { boolean, integer, pgTable, primaryKey, text } from "drizzle-orm/pg-core";

export type RepoStatus = "active" | "stale";

export const repoReports = pgTable("repo_reports", {
  repo: text("repo").primaryKey(),
  cutoffDate: text("cutoff_date").notNull(),
  endDate: text("end_date").notNull(),
  generatedAt: text("generated_at").notNull(),
  stars: integer("stars").notNull().default(0),
  openIssuesHuman: integer("open_issues_human").notNull().default(0),
  data: text("data").notNull(),
});

export const trackedRepos = pgTable("tracked_repos", {
  url: text("url").primaryKey(),
  status: text("status").$type<RepoStatus>().notNull().default("active"),
  addedAt: text("added_at").notNull(),
  updatedAt: text("updated_at").notNull(),
  lastSyncedAt: text("last_synced_at"),
});

export const repoIssues = pgTable(
  "repo_issues",
  {
    repo: text("repo").notNull(),
    number: integer("number").notNull(),
    title: text("title").notNull(),
    state: text("state").notNull(),
    createdAt: text("created_at").notNull(),
    updatedAt: text("updated_at").notNull(),
    closedAt: text("closed_at"),
    author: text("author").notNull(),
    authorAssociation: text("author_association").notNull(),
    assignees: text("assignees").notNull(), // JSON string[]
    labels: text("labels").notNull(), // JSON string[]
    comments: integer("comments").notNull().default(0),
    linkedPrs: text("linked_prs").notNull(), // JSON { number, state }[]
  },
  (table) => [primaryKey({ columns: [table.repo, table.number] })]
);

export const repoPrs = pgTable(
  "repo_prs",
  {
    repo: text("repo").notNull(),
    number: integer("number").notNull(),
    title: text("title").notNull(),
    state: text("state").notNull(),
    isDraft: boolean("is_draft").notNull().default(false),
    createdAt: text("created_at").notNull(),
    updatedAt: text("updated_at").notNull(),
    mergedAt: text("merged_at"),
    closedAt: text("closed_at"),
    author: text("author").notNull(),
    authorAssociation: text("author_association").notNull(),
    assignees: text("assignees").notNull(), // JSON string[]
    labels: text("labels").notNull(), // JSON string[]
    comments: integer("comments").notNull().default(0),
    reviews: integer("reviews").notNull().default(0),
    linkedIssues: text("linked_issues").notNull(), // JSON { number, state }[]
  },
  (table) => [primaryKey({ columns: [table.repo, table.number] })]
);
