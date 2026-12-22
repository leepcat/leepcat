import { useEffect, useRef, useState } from "react";
import { analyzeRepoData } from "./analyzer";
import {
  fetchLibraryCatalog,
  fetchLibraryReport,
  type LibraryRepoCard,
} from "./api/library";
import { AnalyzeDialog } from "./components/AnalyzeDialog";
import { AboutPage, HelpPage, TermsPage } from "./components/InfoPages";
import { LibraryPage } from "./components/LibraryPage";
import { LoadingView } from "./components/LoadingView";
import { Navbar, type NavPage } from "./components/Navbar";
import { ResultsView } from "./components/ResultsView";
import { SearchBar } from "./components/SearchBar";
import { fetchRepoData, parseRepoInput } from "./github";
import type { RepoEvaluationReport } from "./types";
import {
  clearReportFromSession,
  loadReportFromSession,
  saveReportToSession,
} from "./utils/reportStorage";

function getRouteFromHash(): NavPage {
  const hash = window.location.hash.replace(/^#\/?/, "").toLowerCase();
  if (hash === "library") return "library";
  if (hash === "help") return "help";
  if (hash === "terms") return "terms";
  if (hash === "about") return "about";
  return "home";
}

function setHashForRoute(page: NavPage): void {
  const target = page === "home" ? "#/" : `#/${page}`;
  if (window.location.hash !== target) {
    window.location.hash = target;
  }
}

export function App() {
  const [route, setRoute] = useState<NavPage>(() => getRouteFromHash());
  const [report, setReport] = useState<RepoEvaluationReport | null>(() =>
    loadReportFromSession()
  );
  const [searchInput, setSearchInput] = useState(() => {
    const cached = loadReportFromSession();
    return cached ? cached.bucket3.url : "";
  });
  const [inputError, setInputError] = useState<string | null>(null);
  const [pendingRepo, setPendingRepo] = useState<{
    owner: string;
    name: string;
  } | null>(null);

  const abortRef = useRef<AbortController | null>(null);
  const dbCacheRef = useRef<Map<string, RepoEvaluationReport>>(new Map());
  const patCacheRef = useRef<Map<string, RepoEvaluationReport>>(new Map());
  const catalogMapRef = useRef<Map<string, LibraryRepoCard> | null>(null);
  const catalogPromiseRef = useRef<Promise<Map<string, LibraryRepoCard>> | null>(
    null
  );
  const [isLoading, setIsLoading] = useState(false);
  const [loadingRepoLabel, setLoadingRepoLabel] = useState("");
  const [progressText, setProgressText] = useState("Connecting to GitHub...");

  useEffect(() => {
    const controller = new AbortController();
    const promise = fetchLibraryCatalog(controller.signal)
      .then((items) => {
        const map = new Map<string, LibraryRepoCard>();
        for (const item of items) {
          map.set(item.repo.toLowerCase(), item);
        }
        catalogMapRef.current = map;
        return map;
      })
      .catch(() => new Map<string, LibraryRepoCard>());

    catalogPromiseRef.current = promise;
    return () => controller.abort();
  }, []);

  useEffect(() => {
    const isLibrary = !isLoading && route === "library";
    document.documentElement.classList.toggle("hide-scrollbar", isLibrary);
    return () => {
      document.documentElement.classList.remove("hide-scrollbar");
    };
  }, [isLoading, route]);

  useEffect(() => {
    function handleHashChange() {
      setRoute(getRouteFromHash());
      setInputError(null);
    }
    window.addEventListener("hashchange", handleHashChange);
    return () => {
      window.removeEventListener("hashchange", handleHashChange);
      abortRef.current?.abort();
    };
  }, []);

  function openDeeperSearch(raw: string) {
    try {
      const parsed = parseRepoInput(raw);
      setInputError(null);
      setPendingRepo(parsed);
    } catch (err) {
      setInputError(
        err instanceof Error ? err.message : "Invalid GitHub repository."
      );
    }
  }

  async function handleSearchSubmit(raw: string) {
    let parsed: { owner: string; name: string };
    try {
      parsed = parseRepoInput(raw);
    } catch (err) {
      setInputError(
        err instanceof Error ? err.message : "Invalid GitHub repository."
      );
      return;
    }

    const key = `${parsed.owner}/${parsed.name}`.toLowerCase();
    setInputError(null);
    setSearchInput(raw);

    // 1. Check DB/Library cache in frontend memory
    const dbCached = dbCacheRef.current.get(key);
    if (dbCached) {
      setReport(dbCached);
      saveReportToSession(dbCached);
      setSearchInput(dbCached.bucket3.url);
      setHashForRoute("home");
      setRoute("home");
      return;
    }

    // 2. Check user PAT search cache (or active report restored from sessionStorage)
    const patCached = patCacheRef.current.get(key);
    if (patCached) {
      setReport(patCached);
      saveReportToSession(patCached);
      setSearchInput(patCached.bucket3.url);
      setHashForRoute("home");
      setRoute("home");
      return;
    }
    if (report && report.repo.toLowerCase() === key) {
      setSearchInput(report.bucket3.url);
      setHashForRoute("home");
      setRoute("home");
      return;
    }

    // 3. Check startup Library catalog; if present, fetch from backend DB
    const catalogMap =
      catalogMapRef.current ??
      (catalogPromiseRef.current
        ? await catalogPromiseRef.current
        : new Map<string, LibraryRepoCard>());

    const libraryCard = catalogMap.get(key);
    if (libraryCard) {
      await openLibraryRepo(libraryCard);
      return;
    }

    // 4. Not in cache or Library DB: ask for dates & PAT
    setPendingRepo(parsed);
  }

  async function runAnalysis(params: {
    pat: string;
    startDate: Date;
    endDate: Date;
  }) {
    if (!pendingRepo) return;
    const { owner, name } = pendingRepo;
    const label = `${owner}/${name}`;

    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    setPendingRepo(null);
    setInputError(null);
    setLoadingRepoLabel(label);
    setProgressText(`Fetching metadata & README for ${label}...`);
    setIsLoading(true);
    setHashForRoute("home");
    setRoute("home");

    try {
      const rawData = await fetchRepoData({
        token: params.pat,
        owner,
        name,
        cutoffDate: params.startDate,
        endDate: params.endDate,
        signal: controller.signal,
        onProgress: (msg) => setProgressText(msg.trim()),
      });
      if (controller.signal.aborted) return;
      const evaluated = analyzeRepoData(rawData);
      patCacheRef.current.set(evaluated.repo.toLowerCase(), evaluated);
      setReport(evaluated);
      saveReportToSession(evaluated);
      setSearchInput(evaluated.bucket3.url);
    } catch (err) {
      if (controller.signal.aborted) return;
      setInputError(
        err instanceof Error ? err.message : "Failed to fetch repository data."
      );
    } finally {
      if (abortRef.current === controller) {
        abortRef.current = null;
        setIsLoading(false);
      }
    }
  }

  async function openLibraryRepo(card: LibraryRepoCard) {
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    setInputError(null);
    setLoadingRepoLabel(card.repo);
    setProgressText(`Loading evaluation for ${card.repo}...`);
    setIsLoading(true);
    setHashForRoute("home");
    setRoute("home");

    try {
      const key = card.repo.toLowerCase();
      const cached = dbCacheRef.current.get(key);
      const evaluated = cached ?? (await fetchLibraryReport(card, controller.signal));
      if (controller.signal.aborted) return;
      dbCacheRef.current.set(key, evaluated);
      setReport(evaluated);
      saveReportToSession(evaluated);
      setSearchInput(evaluated.bucket3.url);
    } catch (err) {
      if (controller.signal.aborted) return;
      setInputError(
        err instanceof Error ? err.message : "Failed to load repository report."
      );
    } finally {
      if (abortRef.current === controller) {
        abortRef.current = null;
        setIsLoading(false);
      }
    }
  }

  function handleNavigate(page: NavPage) {
    setInputError(null);
    setHashForRoute(page);
    setRoute(page);
  }

  function handleResetHome() {
    abortRef.current?.abort();
    abortRef.current = null;
    setInputError(null);
    setPendingRepo(null);
    setIsLoading(false);
    setReport(null);
    clearReportFromSession();
    setSearchInput("");
    setHashForRoute("home");
    setRoute("home");
  }

  return (
    <>
      <Navbar
        activePage={route}
        onNavigate={handleNavigate}
        onResetHome={handleResetHome}
      />

      {isLoading && (
        <LoadingView
          repoLabel={loadingRepoLabel}
          progressText={progressText}
        />
      )}

      {!isLoading && route === "home" && !report && (
        <main className="home-container">
          <h1 className="hero-title">Understand any repository.</h1>
          <p className="hero-subtitle">
            Paste a GitHub link and get its key metrics in clear tables.
          </p>

          <SearchBar
            value={searchInput}
            onChange={(val) => {
              setSearchInput(val);
              if (inputError) setInputError(null);
            }}
            onSubmit={() => handleSearchSubmit(searchInput)}
            error={inputError}
          />

          <div className="browse-library-row">
            <button
              type="button"
              className="browse-library-btn"
              onClick={() => handleNavigate("library")}
            >
              <svg
                width="14"
                height="14"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <rect x="3" y="3" width="7" height="7" rx="1" />
                <rect x="14" y="3" width="7" height="7" rx="1" />
                <rect x="3" y="14" width="7" height="7" rx="1" />
                <rect x="14" y="14" width="7" height="7" rx="1" />
              </svg>
              <span>Browse library →</span>
            </button>
          </div>

          <div className="token-hint">
            <span>Don&apos;t have a GitHub personal access token yet?</span>
            <button
              type="button"
              className="token-hint-btn"
              onClick={() => handleNavigate("help")}
            >
              Learn how to get one →
            </button>
          </div>
        </main>
      )}

      {!isLoading && route === "home" && report && (
        <>
          <div style={{ padding: "8px 24px 0" }}>
            <SearchBar
              compact
              value={searchInput}
              onChange={(val) => {
                setSearchInput(val);
                if (inputError) setInputError(null);
              }}
              onSubmit={() => handleSearchSubmit(searchInput)}
            />
            {inputError && (
              <div className="results-error-banner" role="alert">
                <span>{inputError}</span>
                <button
                  type="button"
                  className="error-dismiss-btn"
                  onClick={() => setInputError(null)}
                  aria-label="Dismiss error"
                >
                  ✕
                </button>
              </div>
            )}
          </div>
          <ResultsView report={report} onDeeperSearch={openDeeperSearch} />
        </>
      )}

      {!isLoading && route === "library" && (
        <LibraryPage
          onSelectRepo={openLibraryRepo}
          onNavigateHome={() => handleNavigate("home")}
        />
      )}
      {!isLoading && route === "help" && <HelpPage />}
      {!isLoading && route === "terms" && <TermsPage />}
      {!isLoading && route === "about" && <AboutPage />}

      {pendingRepo && (
        <AnalyzeDialog
          repoLabel={`${pendingRepo.owner}/${pendingRepo.name}`}
          onCancel={() => setPendingRepo(null)}
          onConfirm={runAnalysis}
        />
      )}
    </>
  );
}
