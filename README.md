<div align="center">
  <img src="./frontend/public/appLogo.svg" alt="Leepcat logo" width="64" height="64" />
  <h1>Leepcat</h1>
  <p><strong>Understand any GitHub repository.</strong></p>
  <p>Paste a GitHub link and get its key health, contributor, and issue metrics in clear, readable tables.</p>
</div>

---

## Overview

Choosing an open-source project to contribute to—or checking how active a repository really is—usually means digging through hundreds of issues and pull requests.

**Leepcat** turns raw GitHub activity into a clean evaluation report so you can see, at a glance:

- **Repository Snapshot** — Stars, license, latest release, contributing guide, languages, and topics.
- **Velocity & Responsiveness** — Median time to merge and close for both maintainers and outside contributors.
- **Contributor Breakdown** — Team vs. outside contribution share and top outside contributors.
- **Review Health** — Open ready PRs with zero activity, stale PRs (>30 days), and blocked PRs.
- **Up for Grabs Issues** — Unclaimed, actionable open issues categorized by `good first issue`, `bug`, `enhancement`, and `needs-triage`.
- **Full Details & Export** — Searchable, paginated tables for human PRs, issues, and bot activity, plus one-click Markdown export.

---

## Two Ways to Explore

### 1. Library (No Token Needed)
Browse pre-evaluated popular open-source repositories instantly. Search by name, language, or topic and filter by language or star count—no GitHub token required. Library data is refreshed periodically (typically within the last 24 hours).

### 2. Custom & Deeper Search
Paste any GitHub repository URL (or `owner/repo`) and choose your own date range. Provide a GitHub Personal Access Token (PAT) when prompted to fetch live data directly from GitHub.

---

## Privacy & Data

- All repository data comes from **GitHub's GraphQL API**.
- **Your token stays yours:** Leepcat does not own, collect, or store your Personal Access Token. Custom searches send your token directly from your browser to `https://api.github.com/graphql` and discard it immediately.
- Library reports are stored and refreshed periodically, so they may lag behind real-time activity on GitHub.

---

## Feedback & Repository Requests

- **Found a bug or unexpected behavior?** [Open an issue on GitHub](https://github.com/leepcat/leepcat/issues) with details so we can look into it.
- **Want a repository added to the Library?** [Open an issue](https://github.com/leepcat/leepcat/issues) and share your preference.

---

<div align="center">
  <a href="https://github.com/leepcat/leepcat">github.com/leepcat/leepcat</a>
</div>
