import { z } from "zod";

const GITHUB_REPO_URL_REGEX = /^https:\/\/github\.com\/[^/\s]+\/[^/\s]+\/?$/;

export const repoStatusSchema = z.enum(["active", "stale"]);

export const repoUrlSchema = z
  .string()
  .trim()
  .url("Must be a valid URL")
  .regex(
    GITHUB_REPO_URL_REGEX,
    "Must be a GitHub repository URL (https://github.com/<owner>/<repo>)"
  );

export const addRepoSchema = z.object({
  url: repoUrlSchema,
  status: repoStatusSchema.default("active"),
});

export const updateRepoStatusSchema = z.object({
  url: repoUrlSchema,
  status: repoStatusSchema,
});

export const removeRepoSchema = z.object({
  url: repoUrlSchema,
});

export const getRepoParamsSchema = z.object({
  owner: z.string().trim().min(1),
  name: z.string().trim().min(1),
});

export type AddRepoInput = z.infer<typeof addRepoSchema>;
export type UpdateRepoStatusInput = z.infer<typeof updateRepoStatusSchema>;
export type RemoveRepoInput = z.infer<typeof removeRepoSchema>;
export type GetRepoParams = z.infer<typeof getRepoParamsSchema>;
