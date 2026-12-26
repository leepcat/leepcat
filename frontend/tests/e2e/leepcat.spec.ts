import { expect, test, type Page } from "@playwright/test";

const VALID_TEST_PAT = "ghp_testtoken1234567890abcdefghijklmnop";

function buildMockMeta() {
  return {
    repository: {
      url: "https://github.com/acme/widget",
      owner: { avatarUrl: "https://avatars.githubusercontent.com/u/1?v=4" },
      description: "Mocked widget repository",
      homepageUrl: null,
      stargazerCount: 420,
      forkCount: 35,
      watchers: { totalCount: 12 },
      pushedAt: "2026-12-20T10:00:00.000Z",
      hasIssuesEnabled: true,
      hasDiscussionsEnabled: false,
      defaultBranchRef: { name: "main" },
      licenseInfo: { spdxId: "Apache-2.0" },
      primaryLanguage: { name: "TypeScript" },
      languages: {
        totalSize: 1000,
        edges: [
          { size: 850, node: { name: "TypeScript" } },
          { size: 150, node: { name: "CSS" } },
        ],
      },
      repositoryTopics: {
        nodes: [{ topic: { name: "react" } }, { topic: { name: "vite" } }],
      },
      latestRelease: {
        tagName: "v1.4.0",
        publishedAt: "2026-12-15T00:00:00.000Z",
      },
      contributing: { oid: "123" },
      coc: null,
      issueTpl: null,
      readme1: { text: "# Widget" },
      readme2: null,
    },
  };
}

function buildMockIssues(count: number) {
  const now = Date.now();
  return {
    repository: {
      issues: {
        pageInfo: { hasNextPage: false, endCursor: null },
        nodes: Array.from({ length: count }, (_, idx) => ({
          number: 100 + idx,
          title: `Mock issue #${100 + idx}`,
          state: "OPEN",
          createdAt: new Date(now - (idx + 1) * 3600_000).toISOString(),
          updatedAt: new Date(now - (idx + 1) * 1800_000).toISOString(),
          closedAt: null,
          author: { login: idx === 0 ? "dependabot[bot]" : "alice" },
          authorAssociation: "NONE",
          assignees: { nodes: [] },
          labels: { nodes: idx === 1 ? [{ name: "bug" }] : [] },
          comments: { totalCount: 0 },
          closedByPullRequestsReferences: { nodes: [] },
        })),
      },
    },
  };
}

function buildMockPrs(count: number) {
  const now = Date.now();
  return {
    repository: {
      pullRequests: {
        pageInfo: { hasNextPage: false, endCursor: null },
        nodes: Array.from({ length: count }, (_, idx) => ({
          number: 200 + idx,
          title: `Mock PR #${200 + idx}`,
          state: idx % 2 === 0 ? "MERGED" : "OPEN",
          isDraft: false,
          createdAt: new Date(now - (idx + 1) * 3600_000).toISOString(),
          updatedAt: new Date(now - idx * 1800_000).toISOString(),
          mergedAt:
            idx % 2 === 0
              ? new Date(now - idx * 1800_000).toISOString()
              : null,
          closedAt: null,
          author: { login: idx % 3 === 0 ? "maintainer" : "contributor" },
          authorAssociation: idx % 3 === 0 ? "MEMBER" : "CONTRIBUTOR",
          assignees: { nodes: [] },
          labels: { nodes: [] },
          comments: { totalCount: 1 },
          reviews: { totalCount: 1 },
          closingIssuesReferences: { nodes: [] },
        })),
      },
    },
  };
}

function makeBackendSummary(
  repo: string,
  primaryLanguage: string,
  stars: number,
  description: string,
  topics: string
) {
  return {
    repo,
    cutoffDate: "2026-10-01T00:00:00.000Z",
    endDate: "2026-12-22T00:00:00.000Z",
    generatedAt: "2026-12-22T12:00:00.000Z",
    bucket3: {
      url: `https://github.com/${repo}`,
      avatarUrl: null,
      description,
      stars,
      forks: Math.round(stars * 0.1),
      watchers: 50,
      license: "MIT",
      defaultBranch: "main",
      lastPush: "22/12/2026",
      latestRelease: "v1.0.0 (20/12/2026)",
      languages: `${primaryLanguage} (90%), Shell (10%)`,
      topics,
      healthFlags: "CONTRIBUTING, CODE_OF_CONDUCT",
      readmeExcerpt: `# ${repo}`,
    },
    bucket1: {
      totalIssuesHuman: 4,
      totalPrsHuman: 6,
      openIssuesHuman: 2,
      openPrsReady: 2,
      openPrsDraft: 0,
      closedIssuesHuman: 2,
      closedPrsHuman: 1,
      mergedPrsHuman: 3,
      medianMergeTeamDays: 1.5,
      medianMergeOutDays: 2.5,
      medianCloseIssTeamDays: 3,
      medianCloseIssOutDays: 4,
      medianClosePrTeamDays: 2,
      medianClosePrOutDays: 3,
      botIssuesOpen: 0,
      botIssuesClosed: 0,
      botPrsOpen: 0,
      botPrsMerged: 1,
      botPrsClosed: 0,
      teamContrib: {
        uniqueAuthors: 1,
        totalPrs: 3,
        merged: 2,
        closed: 0,
        openReady: 1,
        top3Share: "100%",
      },
      outsideContrib: {
        uniqueAuthors: 1,
        totalPrs: 3,
        merged: 1,
        closed: 1,
        openReady: 1,
        top3Share: "100%",
      },
      top5OutsideStr: "ext-dev (3)",
      zeroActivityReadyPrs: 0,
      medianOpenOutsideActivity: 2,
      staleReadyPrs: 0,
      blockedReadyPrs: 0,
      mergedOutsideSizes: { xsS: 1, m: 0, lXl: 0 },
      unclaimedCount: 1,
      unclaimedGfiCount: 1,
      unclaimedBugCount: 0,
      unclaimedEnhCount: 0,
      unclaimedTriageCount: 0,
      unclaimedShortlist: [
        {
          number: 42,
          url: `https://github.com/${repo}/issues/42`,
          title: "Improve docs examples",
          labels: ["good first issue"],
        },
      ],
    },
  };
}

function makeBackendCatalog() {
  const base = [
    makeBackendSummary(
      "facebook/react",
      "JavaScript",
      231400,
      "The library for web and native user interfaces.",
      "react, ui"
    ),
    makeBackendSummary(
      "astral-sh/ruff",
      "Rust",
      34800,
      "An extremely fast Python linter.",
      "python, rust"
    ),
    makeBackendSummary(
      "kgateway-dev/kgateway",
      "Go",
      5783,
      "Cloud-Native API Gateway.",
      "envoy, kubernetes"
    ),
  ];

  // Add filler repos so pagination (12 per page) is exercised.
  for (let i = 1; i <= 11; i++) {
    base.push(
      makeBackendSummary(
        `org/repo-${i}`,
        "TypeScript",
        1000 + i * 100,
        `Sample repository ${i}`,
        "typescript, sample"
      )
    );
  }
  return base;
}

async function mockBackendApi(page: Page) {
  const catalog = makeBackendCatalog();
  await page.route("**/repos", async (route) => {
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({ repos: catalog }),
    });
  });

  await page.route("**/repos/*/*", async (route) => {
    const url = new URL(route.request().url());
    const parts = url.pathname.split("/").filter(Boolean);
    const repo = `${decodeURIComponent(parts[1])}/${decodeURIComponent(parts[2])}`;
    const summary = catalog.find((c) => c.repo === repo);
    if (!summary) {
      await route.fulfill({
        status: 404,
        contentType: "application/json",
        body: JSON.stringify({ error: `No report found for ${repo}` }),
      });
      return;
    }

    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        ...summary,
        bucket2: {
          prsHuman: [
            {
              number: 101,
              title: "External contribution",
              state: "MERGED",
              isDraft: false,
              createdAt: "2026-12-01T00:00:00.000Z",
              updatedAt: "2026-12-03T00:00:00.000Z",
              mergedAt: "2026-12-03T00:00:00.000Z",
              closedAt: "2026-12-03T00:00:00.000Z",
              author: "ext-dev",
              authorAssociation: "CONTRIBUTOR",
              assignees: [],
              labels: ["size/xs"],
              comments: 2,
              reviews: 1,
              linkedIssues: [{ number: 42, state: "OPEN" }],
            },
          ],
          issuesHuman: [
            {
              number: 42,
              title: "Improve docs examples",
              state: "OPEN",
              createdAt: "2026-11-20T00:00:00.000Z",
              updatedAt: "2026-11-21T00:00:00.000Z",
              closedAt: null,
              author: "community-user",
              authorAssociation: "NONE",
              assignees: [],
              labels: ["good first issue"],
              comments: 1,
              linkedPrs: [],
            },
          ],
          prsBots: [],
          issuesBots: [],
        },
      }),
    });
  });
}

async function mockGitHubGraphQL(
  page: Page,
  options?: { issueCount?: number; prCount?: number; delayMs?: number }
) {
  const outgoingUrls: string[] = [];
  await page.route("https://api.github.com/graphql", async (route) => {
    outgoingUrls.push(route.request().url());
    if (options?.delayMs) {
      await new Promise((r) => setTimeout(r, options.delayMs));
    }
    const body = route.request().postDataJSON() as { query: string };
    if (body.query.includes("stargazerCount")) {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ data: buildMockMeta() }),
      });
      return;
    }
    if (body.query.includes("issues(")) {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          data: buildMockIssues(options?.issueCount ?? 5),
        }),
      });
      return;
    }
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({ data: buildMockPrs(options?.prCount ?? 30) }),
    });
  });
  return outgoingUrls;
}

async function runSearchFlow(page: Page, repo = "acme/widget") {
  await page.getByLabel("GitHub repository URL or owner/repo").fill(repo);
  await page.getByLabel("Analyze repository").click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.getByLabel("GitHub Personal Access Token").fill(VALID_TEST_PAT);
  await page.getByRole("button", { name: "Confirm" }).click();
}

test("full flow, routing, refresh persistence, Float reset, and PAT security", async ({
  page,
  context,
}) => {
  await mockBackendApi(page);
  const apiCalls = await mockGitHubGraphQL(page, { issueCount: 5, prCount: 30 });
  await page.goto("/");

  await runSearchFlow(page);

  // Results view renders KPI cards & paginated Full details
  await expect(page.getByRole("heading", { name: "acme/widget" })).toBeVisible();
  await expect(page.getByText("Pull requests (30)")).toBeVisible();
  await expect(page.getByText("Showing 1–25 of 30")).toBeVisible();
  await page.getByRole("button", { name: "Next", exact: true }).click();
  await expect(page.getByText("Showing 26–30 of 30")).toBeVisible();

  // Security audit: PAT must NOT be in localStorage, sessionStorage, or cookies
  const storageAudit = await page.evaluate((pat) => {
    const ls = JSON.stringify(window.localStorage);
    const ss = JSON.stringify(window.sessionStorage);
    return {
      inLocal: ls.includes(pat),
      inSession: ss.includes(pat),
      cookies: document.cookie.includes(pat),
      localLen: window.localStorage.length,
    };
  }, VALID_TEST_PAT);
  expect(storageAudit).toEqual({
    inLocal: false,
    inSession: false,
    cookies: false,
    localLen: 0,
  });
  expect(apiCalls.every((u) => u === "https://api.github.com/graphql")).toBe(
    true
  );

  // Searching a Library repo from the search bar loads it from backend without asking for PAT
  await page.getByLabel("GitHub repository URL or owner/repo").fill("facebook/react");
  await page.getByLabel("Analyze repository").click();
  await expect(page.getByRole("dialog")).toBeHidden();
  await expect(page.getByRole("heading", { name: "facebook/react" })).toBeVisible();
  await expect(page.getByText("ext-dev").first()).toBeVisible();

  // Re-searching acme/widget hits patCache without asking for PAT
  await page.getByLabel("GitHub repository URL or owner/repo").fill("acme/widget");
  await page.getByLabel("Analyze repository").click();
  await expect(page.getByRole("dialog")).toBeHidden();
  await expect(page.getByRole("heading", { name: "acme/widget" })).toBeVisible();

  // Navigate to Help -> Refresh -> Click Home -> Results must persist
  await page.getByRole("button", { name: "Help", exact: true }).click();
  await expect(page).toHaveURL(/#\/help$/);
  await page.reload();
  await expect(page).toHaveURL(/#\/help$/);
  await page.getByRole("button", { name: "Home", exact: true }).click();
  await expect(page.getByRole("heading", { name: "acme/widget" })).toBeVisible();

  // Opening Deeper search dialog must NOT pre-fill PAT
  await page.getByRole("button", { name: "Deeper search" }).click();
  await expect(page.getByLabel("GitHub Personal Access Token")).toHaveValue("");
  await page.getByRole("button", { name: "Cancel" }).click();

  // New tab isolation: fresh landing page
  const page2 = await context.newPage();
  await mockBackendApi(page2);
  await page2.goto("/");
  await expect(
    page2.getByRole("heading", { name: "See if a repo welcomes contributors." })
  ).toBeVisible();
  await page2.close();

  // Clicking Leepcat logo clears active report and returns to Landing
  await page.getByLabel("Leepcat Landing").click();
  await page.getByRole("button", { name: "Browse library →" }).click();
  await expect(page).toHaveURL(/#\/library$/);
  await expect(page.getByRole("heading", { name: "Library" })).toBeVisible();

  // Library pagination + search + filter + card click opens report
  await expect(page.getByText("Showing 1–12 of 14")).toBeVisible();
  await page.getByRole("button", { name: "Next", exact: true }).click();
  await expect(page.getByText("Showing 13–14 of 14")).toBeVisible();

  await page.getByRole("button", { name: "Filter" }).click();
  await page.getByRole("button", { name: "Rust", exact: true }).click();
  await expect(page.getByText("astral-sh/ruff")).toBeVisible();
  await expect(page.getByText("facebook/react")).toBeHidden();
  await page.getByRole("button", { name: "Reset" }).click();
  await page.getByLabel("Search library repositories").fill("kgateway");
  await page.getByText("kgateway-dev/kgateway").click();
  await expect(
    page.getByRole("heading", { name: "kgateway-dev/kgateway" })
  ).toBeVisible();

  await page.getByRole("button", { name: "Terms", exact: true }).click();
  await expect(page).toHaveURL(/#\/terms$/);

  await page.getByLabel("Leepcat Landing").click();
  await expect(
    page.getByRole("heading", { name: "See if a repo welcomes contributors." })
  ).toBeVisible();
});

test("unknown hash routes fall back safely and corrupted storage recovers", async ({
  page,
}) => {
  await mockBackendApi(page);
  await page.goto("/#/nonexistent-admin-route");
  await expect(
    page.getByRole("heading", { name: "See if a repo welcomes contributors." })
  ).toBeVisible();

  await page.evaluate(() => {
    window.sessionStorage.setItem("leepcat:active_report", "{corrupted");
  });
  await page.reload();
  await expect(
    page.getByRole("heading", { name: "See if a repo welcomes contributors." })
  ).toBeVisible();
});

test("aborting mid-flight via Leepcat logo prevents stale results", async ({
  page,
}) => {
  await mockBackendApi(page);
  await mockGitHubGraphQL(page, { delayMs: 600 });
  await page.goto("/");

  await runSearchFlow(page);
  await expect(page.getByRole("progressbar")).toBeVisible();

  // Reset via Leepcat logo while fetch is in flight
  await page.getByLabel("Leepcat Landing").click();
  await expect(
    page.getByRole("heading", { name: "See if a repo welcomes contributors." })
  ).toBeVisible();

  // Wait past the mocked delay to ensure stale response does not overwrite Landing
  await page.waitForTimeout(800);
  await page.getByRole("button", { name: "Browse library →" }).click();
  await expect(page).toHaveURL(/#\/library$/);
  await expect(page.getByRole("heading", { name: "Library" })).toBeVisible();

  await page.getByRole("button", { name: "Terms", exact: true }).click();
  await expect(page).toHaveURL(/#\/terms$/);

  await page.getByRole("button", { name: "Home", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "See if a repo welcomes contributors." })
  ).toBeVisible();
});

test("shows friendly errors for expired PAT (401) and rate limit (429) while preserving existing results", async ({
  page,
}) => {
  await mockBackendApi(page);
  await mockGitHubGraphQL(page, { issueCount: 2, prCount: 2 });
  await page.goto("/");

  // First load a valid report
  await runSearchFlow(page);
  await expect(page.getByRole("heading", { name: "acme/widget" })).toBeVisible();

  // Next request hits 401 (expired PAT)
  await page.unroute("https://api.github.com/graphql");
  await page.route("https://api.github.com/graphql", async (route) => {
    await route.fulfill({
      status: 401,
      contentType: "application/json",
      body: JSON.stringify({ message: "Bad credentials" }),
    });
  });

  await runSearchFlow(page, "acme/other-repo");
  await expect(page.getByRole("alert")).toContainText(
    "Your GitHub token is invalid or expired."
  );
  // Existing report remains visible
  await expect(page.getByRole("heading", { name: "acme/widget" })).toBeVisible();

  // Dismiss error and test 429 rate limit
  await page.getByLabel("Dismiss error").click();
  await expect(page.getByRole("alert")).toBeHidden();

  await page.unroute("https://api.github.com/graphql");
  await page.route("https://api.github.com/graphql", async (route) => {
    await route.fulfill({
      status: 429,
      contentType: "application/json",
      body: JSON.stringify({ message: "Too Many Requests" }),
    });
  });

  await runSearchFlow(page, "acme/other-repo");
  await expect(page.getByRole("alert")).toContainText(
    "GitHub API rate limit reached."
  );
});
