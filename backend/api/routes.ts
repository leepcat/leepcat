import { Hono } from "hono";
import {
  addRepoHandler,
  getRepoReportHandler,
  listReposHandler,
  removeRepoHandler,
  updateRepoStatusHandler,
} from "./handlers";

export const api = new Hono();

api.get("/repos", listReposHandler);
api.get("/repos/:owner/:name", getRepoReportHandler);
api.post("/repos", addRepoHandler);
api.patch("/repos/status", updateRepoStatusHandler);
api.delete("/repos", removeRepoHandler);
