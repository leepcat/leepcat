export function HelpPage() {
  return (
    <main className="info-page">
      <h1 className="info-title">Help</h1>
      <p className="info-lead">
        Browse pre-evaluated repositories in the Library with no token needed,
        or evaluate any GitHub repository directly using your own Personal
        Access Token.
      </p>

      <div className="info-card">
        <h3>Using the Library (no token required)</h3>
        <p>
          The <strong>Library</strong> serves repository reports collected and
          stored by Leepcat. You can search, filter by language or stars, and
          open full breakdowns immediately without signing in or providing a
          GitHub token.
        </p>
      </div>

      <div className="info-card">
        <h3>When do you need a GitHub Personal Access Token (PAT)?</h3>
        <ul>
          <li>
            When analyzing a repository that is <strong>not yet in the Library</strong>.
          </li>
          <li>
            When running a <strong>Deeper search</strong> with a custom date
            range on any repository.
          </li>
        </ul>
      </div>

      <div className="info-card">
        <h3>How to get a GitHub Personal Access Token</h3>
        <ol>
          <li>
            Open{" "}
            <a
              href="https://github.com/settings/tokens?type=beta"
              target="_blank"
              rel="noreferrer"
              className="issue-link"
            >
              GitHub Fine-grained Personal Access Tokens
            </a>{" "}
            and click <strong>Generate new token</strong>.
          </li>
          <li>Give it a name and set an expiration date.</li>
          <li>
            For public repositories, keep{" "}
            <strong>Public Repositories (read-only)</strong> selected — no extra
            permissions are needed. For private repos, grant{" "}
            <strong>Metadata</strong>, <strong>Issues</strong>, and{" "}
            <strong>Pull requests</strong> read access.
          </li>
          <li>Copy the generated token and paste it when Leepcat prompts you.</li>
        </ol>
      </div>

      <div className="info-card">
        <h3>How metrics are calculated</h3>
        <ul>
          <li>
            <strong>Human vs. Bot:</strong> Automated accounts (such as
            Dependabot, Renovate, and GitHub Actions) are separated from human
            metrics.
          </li>
          <li>
            <strong>Team vs. Outside:</strong> Authors with <code>OWNER</code>,{" "}
            <code>MEMBER</code>, or <code>COLLABORATOR</code> associations count
            as team; all other human authors count as outside contributors.
          </li>
          <li>
            <strong>Unclaimed issues:</strong> Open human issues with no
            assignees, no linked closing PRs, and no non-actionable labels
            (such as <code>duplicate</code>, <code>wontfix</code>, or{" "}
            <code>stale</code>).
          </li>
        </ul>
      </div>
    </main>
  );
}

export function TermsPage() {
  return (
    <main className="info-page">
      <h1 className="info-title">Terms and Conditions</h1>
      <p className="info-lead">
        Leepcat presents repository health and contributor metrics computed from
        public and user-authorized GitHub data.
      </p>

      <div className="info-card">
        <h3>Data Source</h3>
        <p>
          All repository metadata, issues, and pull requests displayed in
          Leepcat come from GitHub&apos;s GraphQL API. Leepcat only provides
          metrics derived from the data provided by GitHub, offered as-is for
          informational purposes only.
        </p>
      </div>

      <div className="info-card">
        <h3>Your GitHub Token &amp; Privacy</h3>
        <p>
          We do not own, collect, or store your GitHub Personal Access Token.
          When you run a custom search, your token is used only for the active
          request from your browser directly to{" "}
          <code>https://api.github.com/graphql</code> and discarded immediately.
          It is never sent to Leepcat&apos;s backend or saved to{" "}
          <code>localStorage</code>, <code>sessionStorage</code>, or cookies.
        </p>
      </div>

      <div className="info-card">
        <h3>Library Data Freshness</h3>
        <p>
          For repositories in the Library, Leepcat stores pre-evaluated report
          data so you can browse them without a token. Because this data is
          stored and synced periodically, it may not reflect the latest minute
          on GitHub — Library repositories are typically updated within the last{" "}
          <strong>24 hours</strong>.
        </p>
      </div>

      <div className="info-card">
        <h3>Rate Limits</h3>
        <p>
          Custom searches run directly from your browser using your own GitHub
          token&apos;s API quota.
        </p>
      </div>
    </main>
  );
}

export function AboutPage() {
  return (
    <main className="info-page">
      <h1 className="info-title">About</h1>
      <p className="info-lead">
        Leepcat helps contributors and maintainers quickly understand the
        health, responsiveness, and activity of GitHub repositories.
      </p>

      <div className="info-card">
        <h3>Report a bug or issue</h3>
        <p>
          Found unexpected behavior, incorrect metrics, or a bug in the app?
          Please open an issue on GitHub and include the repository name and
          steps to reproduce so we can investigate.
        </p>
        <p style={{ marginTop: "8px" }}>
          <a
            href="https://github.com/leepcat/leepcat/issues"
            target="_blank"
            rel="noreferrer"
            className="issue-link"
          >
            Open an issue on GitHub →
          </a>
        </p>
      </div>

      <div className="info-card">
        <h3>Request a repository for the Library</h3>
        <p>
          We&apos;re continuously growing the Library with more open-source
          repositories. If you&apos;d like to see a specific repository added,
          open an issue on GitHub and share your preference there.
        </p>
      </div>

      <div className="info-card">
        <h3>Source Code</h3>
        <p>
          Leepcat is hosted on GitHub:{" "}
          <a
            href="https://github.com/leepcat/leepcat"
            target="_blank"
            rel="noreferrer"
            className="issue-link"
          >
            github.com/leepcat/leepcat
          </a>
        </p>
      </div>
    </main>
  );
}
