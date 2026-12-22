import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import * as schema from "./schema";

const databaseUrl = process.env.DATABASE_URL;
if (!databaseUrl) {
  throw new Error("Missing DATABASE_URL in environment (.env)");
}

// Keep strict certificate verification and avoid pg v9 sslmode=require warning
const connectionString = databaseUrl.replace("sslmode=require", "sslmode=verify-full");
const pool = new Pool({ connectionString });

export const db = drizzle(pool, { schema });

export async function ensureSchema(): Promise<void> {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS repo_reports (
      repo TEXT PRIMARY KEY,
      cutoff_date TEXT NOT NULL,
      end_date TEXT NOT NULL,
      generated_at TEXT NOT NULL,
      stars INTEGER NOT NULL DEFAULT 0,
      open_issues_human INTEGER NOT NULL DEFAULT 0,
      data TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS tracked_repos (
      url TEXT PRIMARY KEY,
      status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'stale')),
      added_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      last_synced_at TEXT
    );

    CREATE INDEX IF NOT EXISTS idx_tracked_repos_status_url
      ON tracked_repos (status, url);

    CREATE TABLE IF NOT EXISTS repo_issues (
      repo TEXT NOT NULL,
      number INTEGER NOT NULL,
      title TEXT NOT NULL,
      state TEXT NOT NULL,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      closed_at TEXT,
      author TEXT NOT NULL,
      author_association TEXT NOT NULL,
      assignees TEXT NOT NULL,
      labels TEXT NOT NULL,
      comments INTEGER NOT NULL DEFAULT 0,
      linked_prs TEXT NOT NULL,
      PRIMARY KEY (repo, number)
    );

    CREATE INDEX IF NOT EXISTS idx_repo_issues_repo
      ON repo_issues (repo);

    CREATE TABLE IF NOT EXISTS repo_prs (
      repo TEXT NOT NULL,
      number INTEGER NOT NULL,
      title TEXT NOT NULL,
      state TEXT NOT NULL,
      is_draft BOOLEAN NOT NULL DEFAULT FALSE,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      merged_at TEXT,
      closed_at TEXT,
      author TEXT NOT NULL,
      author_association TEXT NOT NULL,
      assignees TEXT NOT NULL,
      labels TEXT NOT NULL,
      comments INTEGER NOT NULL DEFAULT 0,
      reviews INTEGER NOT NULL DEFAULT 0,
      linked_issues TEXT NOT NULL,
      PRIMARY KEY (repo, number)
    );

    CREATE INDEX IF NOT EXISTS idx_repo_prs_repo
      ON repo_prs (repo);
  `);
}

export async function closeDb(): Promise<void> {
  await pool.end();
}
