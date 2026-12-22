import type { Context } from "hono";
import {
  getCachedList,
  getCachedReport,
  invalidateCachedList,
  invalidateCachedReport,
  setCachedList,
  setCachedReport,
} from "../core/cache";
import { createLogger } from "../core/logger";
import { parseRepoUrl } from "../core/utils";
import {
  addRepoToDb,
  getAllRepoSummaries,
  getFullRepoReport,
  removeRepoFromDb,
  setRepoStatus,
} from "../db/store";
import {
  addRepoSchema,
  getRepoParamsSchema,
  removeRepoSchema,
  updateRepoStatusSchema,
} from "./schemas";

const log = createLogger("api");

async function readJsonBody(c: Context): Promise<{ ok: true; data: unknown } | { ok: false }> {
  try {
    return { ok: true, data: await c.req.json() };
  } catch {
    return { ok: false };
  }
}

export async function addRepoHandler(c: Context) {
  const body = await readJsonBody(c);
  if (!body.ok) {
    log.warn({ path: c.req.path }, "Invalid JSON body");
    return c.json({ error: "Invalid JSON body" }, 400);
  }

  const parsed = addRepoSchema.safeParse(body.data);
  if (!parsed.success) {
    log.warn(
      { path: c.req.path, details: parsed.error.flatten().fieldErrors },
      "Validation failed for addRepo"
    );
    return c.json(
      { error: "Validation failed", details: parsed.error.flatten().fieldErrors },
      400
    );
  }

  await addRepoToDb(parsed.data.url, parsed.data.status);
  invalidateCachedList();
  log.info({ url: parsed.data.url, status: parsed.data.status }, "Repo added");
  return c.json({ ok: true, repo: parsed.data }, 201);
}

export async function updateRepoStatusHandler(c: Context) {
  const body = await readJsonBody(c);
  if (!body.ok) {
    log.warn({ path: c.req.path }, "Invalid JSON body");
    return c.json({ error: "Invalid JSON body" }, 400);
  }

  const parsed = updateRepoStatusSchema.safeParse(body.data);
  if (!parsed.success) {
    log.warn(
      { path: c.req.path, details: parsed.error.flatten().fieldErrors },
      "Validation failed for updateRepoStatus"
    );
    return c.json(
      { error: "Validation failed", details: parsed.error.flatten().fieldErrors },
      400
    );
  }

  await setRepoStatus(parsed.data.url, parsed.data.status);
  invalidateCachedList();
  log.info({ url: parsed.data.url, status: parsed.data.status }, "Repo status updated");
  return c.json({ ok: true, repo: parsed.data }, 200);
}

export async function removeRepoHandler(c: Context) {
  const body = await readJsonBody(c);
  if (!body.ok) {
    log.warn({ path: c.req.path }, "Invalid JSON body");
    return c.json({ error: "Invalid JSON body" }, 400);
  }

  const parsed = removeRepoSchema.safeParse(body.data);
  if (!parsed.success) {
    log.warn(
      { path: c.req.path, details: parsed.error.flatten().fieldErrors },
      "Validation failed for removeRepo"
    );
    return c.json(
      { error: "Validation failed", details: parsed.error.flatten().fieldErrors },
      400
    );
  }

  await removeRepoFromDb(parsed.data.url);
  const { owner, name } = parseRepoUrl(parsed.data.url);
  const repo = `${owner}/${name}`;
  invalidateCachedList();
  invalidateCachedReport(repo);
  log.info({ url: parsed.data.url, repo }, "Repo and associated data deleted");
  return c.json({ ok: true, url: parsed.data.url }, 200);
}

export async function listReposHandler(c: Context) {
  const cached = getCachedList();
  if (cached) {
    log.debug({ cache: "hit" }, "Served repo list from cache");
    return c.body(cached, 200, { "Content-Type": "application/json" });
  }

  const summaries = await getAllRepoSummaries();
  const json = JSON.stringify({ repos: summaries });
  setCachedList(json);
  log.debug({ cache: "miss", count: summaries.length }, "Loaded repo list from DB");
  return c.body(json, 200, { "Content-Type": "application/json" });
}

export async function getRepoReportHandler(c: Context) {
  const parsed = getRepoParamsSchema.safeParse({
    owner: c.req.param("owner"),
    name: c.req.param("name"),
  });
  if (!parsed.success) {
    log.warn(
      { path: c.req.path, details: parsed.error.flatten().fieldErrors },
      "Validation failed for getRepoReport"
    );
    return c.json(
      { error: "Validation failed", details: parsed.error.flatten().fieldErrors },
      400
    );
  }

  const repo = `${parsed.data.owner}/${parsed.data.name}`;
  const cached = getCachedReport(repo);
  if (cached) {
    log.debug({ repo, cache: "hit" }, "Served repo report from cache");
    return c.body(cached, 200, { "Content-Type": "application/json" });
  }

  const report = await getFullRepoReport(repo);
  if (!report) {
    log.warn({ repo }, "Repo report not found");
    return c.json({ error: `No report found for ${repo}` }, 404);
  }

  const json = JSON.stringify(report);
  setCachedReport(repo, json);
  log.debug({ repo, cache: "miss" }, "Loaded repo report from DB");
  return c.body(json, 200, { "Content-Type": "application/json" });
}
