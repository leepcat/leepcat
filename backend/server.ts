import "dotenv/config";
import crypto from "node:crypto";
import { serve } from "@hono/node-server";
import { Hono, type Context, type Next } from "hono";
import { cors } from "hono/cors";
import { api } from "./api/routes";
import { createLogger } from "./core/logger";
import { closeDb, ensureSchema } from "./db/connection";

const log = createLogger("server");
const app = new Hono();

const corsOrigin = process.env.CORS_ORIGIN ?? "*";
app.use("*", cors({ origin: corsOrigin }));

app.use("*", async (c, next) => {
  const start = Date.now();
  await next();
  const payload = {
    method: c.req.method,
    path: c.req.path,
    status: c.res.status,
    durationMs: Date.now() - start,
  };
  if (c.req.path === "/health" && c.res.status < 400) {
    log.debug(payload, "HTTP request");
  } else {
    log.info(payload, "HTTP request");
  }
});

app.onError((err, c) => {
  log.error(
    { err, method: c.req.method, path: c.req.path },
    "Unhandled server error"
  );
  return c.json({ error: "Internal server error" }, 500);
});

function timingSafeMatch(provided: string, expected: string): boolean {
  const a = Buffer.from(provided, "utf8");
  const b = Buffer.from(expected, "utf8");
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

// Fail-closed protection for write routes (POST/PATCH/DELETE /repos*)
async function requireAdminKey(c: Context, next: Next) {
  if (c.req.method === "GET" || c.req.method === "OPTIONS") {
    return next();
  }
  const adminKey = process.env.ADMIN_API_KEY?.trim();
  if (!adminKey) {
    log.error({ method: c.req.method, path: c.req.path }, "ADMIN_API_KEY is not configured; blocking write request");
    return c.json({ error: "Write API is disabled (ADMIN_API_KEY not configured)" }, 503);
  }
  const auth = c.req.header("authorization");
  const bearerToken = auth?.startsWith("Bearer ") ? auth.slice(7).trim() : "";
  const apiKey = c.req.header("x-api-key")?.trim() ?? "";

  const ok =
    (apiKey.length > 0 && timingSafeMatch(apiKey, adminKey)) ||
    (bearerToken.length > 0 && timingSafeMatch(bearerToken, adminKey));

  if (!ok) {
    log.warn({ method: c.req.method, path: c.req.path }, "Unauthorized write attempt");
    return c.json({ error: "Unauthorized" }, 401);
  }
  return next();
}

app.use("/repos", requireAdminKey);
app.use("/repos/*", requireAdminKey);

app.get("/health", (c) => c.json({ ok: true }, 200));
app.route("/", api);

const port = Number(process.env.PORT ?? 3000);

async function startServer(): Promise<void> {
  await ensureSchema();
  log.info("Database schema verified");

  const server = serve({ fetch: app.fetch, port }, () => {
    log.info(
      { port, env: process.env.NODE_ENV ?? "development", corsOrigin },
      "API server started"
    );
  });

  const shutdown = (signal: string): void => {
    log.info({ signal }, "Shutting down API server...");
    server.close((err) => {
      void (async () => {
        if (err) {
          log.error({ err }, "Error while closing HTTP server");
        }
        try {
          await closeDb();
          log.info("Database connection closed");
        } catch (dbErr) {
          log.error({ err: dbErr }, "Error while closing database");
        }
        process.exit(err ? 1 : 0);
      })();
    });
  };

  process.once("SIGINT", () => shutdown("SIGINT"));
  process.once("SIGTERM", () => shutdown("SIGTERM"));
}

startServer().catch((err) => {
  log.fatal({ err }, "Failed to start API server");
  process.exit(1);
});
