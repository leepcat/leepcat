import Fuse from "fuse.js";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  fetchLibraryCatalog,
  type LibraryFilterState,
  type LibraryRepoCard,
} from "../api/library";

interface LibraryPageProps {
  onSelectRepo: (card: LibraryRepoCard) => void;
  onNavigateHome: () => void;
}

const LIBRARY_PAGE_SIZE = 12;

const STAR_PRESETS: Array<{ label: string; min: number }> = [
  { label: "1k+", min: 1000 },
  { label: "10k+", min: 10000 },
  { label: "50k+", min: 50000 },
];

const EMPTY_FILTERS: LibraryFilterState = {
  languages: [],
  minStars: null,
  maxStars: null,
};

function formatCompactStars(n: number): string {
  if (n >= 1000) {
    const val = (n / 1000).toFixed(n >= 10000 ? 0 : 1);
    return `${val.replace(/\.0$/, "")}k`;
  }
  return n.toLocaleString();
}

export function LibraryPage({
  onSelectRepo,
  onNavigateHome,
}: LibraryPageProps) {
  const [catalog, setCatalog] = useState<LibraryRepoCard[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [queryInput, setQueryInput] = useState("");
  const [debouncedQuery, setDebouncedQuery] = useState("");
  const [filters, setFilters] = useState<LibraryFilterState>(EMPTY_FILTERS);
  const [filterOpen, setFilterOpen] = useState(false);
  const [page, setPage] = useState(1);

  const filterRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    fetchLibraryCatalog(controller.signal)
      .then((items) => {
        if (!controller.signal.aborted) {
          setCatalog(items);
          setLoadError(null);
        }
      })
      .catch((err) => {
        if (!controller.signal.aborted) {
          setLoadError(
            err instanceof Error ? err.message : "Failed to load library."
          );
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, []);

  // Debounce search input so rapid typing never thrashes search/API calls.
  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedQuery(queryInput.trim());
    }, 200);
    return () => window.clearTimeout(timer);
  }, [queryInput]);

  useEffect(() => {
    if (!filterOpen) return;
    function handleOutside(e: MouseEvent) {
      if (filterRef.current && !filterRef.current.contains(e.target as Node)) {
        setFilterOpen(false);
      }
    }
    function handleEsc(e: KeyboardEvent) {
      if (e.key === "Escape") setFilterOpen(false);
    }
    document.addEventListener("mousedown", handleOutside);
    window.addEventListener("keydown", handleEsc);
    return () => {
      document.removeEventListener("mousedown", handleOutside);
      window.removeEventListener("keydown", handleEsc);
    };
  }, [filterOpen]);

  const availableLanguages = useMemo(() => {
    const set = new Set<string>();
    for (const item of catalog) {
      if (item.primaryLanguage) set.add(item.primaryLanguage);
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [catalog]);

  const fuse = useMemo(
    () =>
      new Fuse(catalog, {
        keys: [
          { name: "repo", weight: 2 },
          { name: "name", weight: 1.8 },
          { name: "owner", weight: 1.2 },
          { name: "topics", weight: 1.2 },
          { name: "primaryLanguage", weight: 1 },
          { name: "description", weight: 0.7 },
        ],
        threshold: 0.35,
        ignoreLocation: true,
      }),
    [catalog]
  );

  const visibleRepos = useMemo(() => {
    const searched = debouncedQuery
      ? fuse.search(debouncedQuery).map((r) => r.item)
      : catalog;

    return searched.filter((item) => {
      if (
        filters.languages.length > 0 &&
        !filters.languages.includes(item.primaryLanguage)
      ) {
        return false;
      }
      if (filters.minStars !== null && item.stars < filters.minStars) {
        return false;
      }
      if (filters.maxStars !== null && item.stars > filters.maxStars) {
        return false;
      }
      return true;
    });
  }, [catalog, debouncedQuery, filters, fuse]);

  // Reset to page 1 when search or filters change.
  useEffect(() => {
    setPage(1);
  }, [debouncedQuery, filters]);

  const totalPages = Math.max(
    1,
    Math.ceil(visibleRepos.length / LIBRARY_PAGE_SIZE)
  );
  const safePage = Math.min(page, totalPages);
  const startIdx = (safePage - 1) * LIBRARY_PAGE_SIZE;
  const endIdx = Math.min(startIdx + LIBRARY_PAGE_SIZE, visibleRepos.length);
  const pagedRepos = visibleRepos.slice(startIdx, endIdx);

  const activeFilterCount =
    filters.languages.length +
    (filters.minStars !== null ? 1 : 0) +
    (filters.maxStars !== null ? 1 : 0);

  function toggleLanguage(lang: string) {
    setFilters((prev) => ({
      ...prev,
      languages: prev.languages.includes(lang)
        ? prev.languages.filter((l) => l !== lang)
        : [...prev.languages, lang],
    }));
  }

  function resetAll() {
    setQueryInput("");
    setDebouncedQuery("");
    setFilters(EMPTY_FILTERS);
  }

  return (
    <main className="library-page">
      <div className="library-header">
        <div>
          <h1 className="library-title">Library</h1>
          <p className="library-subtitle">
            Browse pre-evaluated repositories without needing a GitHub token.
          </p>
        </div>
      </div>

      <div className="library-toolbar" ref={filterRef}>
        <div className="library-search-bar">
          <svg
            width="16"
            height="16"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            className="library-search-icon"
            aria-hidden="true"
          >
            <circle cx="11" cy="11" r="8" />
            <path d="m21 21-4.3-4.3" />
          </svg>
          <input
            type="text"
            className="search-input"
            value={queryInput}
            onChange={(e) => setQueryInput(e.target.value)}
            placeholder="Search repositories by name, language, or topic..."
            aria-label="Search library repositories"
          />
          {queryInput && (
            <button
              type="button"
              className="library-clear-btn"
              onClick={() => {
                setQueryInput("");
                setDebouncedQuery("");
              }}
              aria-label="Clear search"
            >
              ✕
            </button>
          )}
          <button
            type="button"
            className={`filter-trigger-btn${activeFilterCount > 0 ? " has-active" : ""}`}
            onClick={() => setFilterOpen((prev) => !prev)}
            aria-expanded={filterOpen}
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
              <polygon points="22 3 2 3 10 12.46 10 19 14 21 14 12.46 22 3" />
            </svg>
            <span>Filter</span>
            {activeFilterCount > 0 && (
              <span className="filter-badge">{activeFilterCount}</span>
            )}
          </button>
        </div>

        {filterOpen && (
          <div className="filter-popover" role="region" aria-label="Filters">
            <div className="filter-popover-header">
              <span className="copy-popover-title">Filters</span>
              <button
                type="button"
                className="select-all-btn"
                onClick={() => setFilters(EMPTY_FILTERS)}
              >
                Reset
              </button>
            </div>

            <div className="filter-section">
              <span className="filter-section-label">Languages</span>
              <div className="filter-lang-pills">
                {availableLanguages.map((lang) => {
                  const selected = filters.languages.includes(lang);
                  return (
                    <button
                      key={lang}
                      type="button"
                      className={`filter-lang-pill${selected ? " selected" : ""}`}
                      onClick={() => toggleLanguage(lang)}
                    >
                      {lang}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="filter-section">
              <div className="filter-section-row">
                <span className="filter-section-label">Stars</span>
                <div className="star-presets">
                  {STAR_PRESETS.map((p) => (
                    <button
                      key={p.label}
                      type="button"
                      className={`preset-btn${filters.minStars === p.min && filters.maxStars === null ? " active" : ""}`}
                      onClick={() =>
                        setFilters((prev) => ({
                          ...prev,
                          minStars: p.min,
                          maxStars: null,
                        }))
                      }
                    >
                      {p.label}
                    </button>
                  ))}
                </div>
              </div>
              <div className="star-range-grid">
                <input
                  type="number"
                  min={0}
                  className="text-input"
                  placeholder="Min stars"
                  aria-label="Minimum stars"
                  value={filters.minStars ?? ""}
                  onChange={(e) => {
                    const val = e.target.value;
                    setFilters((prev) => ({
                      ...prev,
                      minStars: val === "" ? null : Math.max(0, Number(val)),
                    }));
                  }}
                />
                <input
                  type="number"
                  min={0}
                  className="text-input"
                  placeholder="Max stars"
                  aria-label="Maximum stars"
                  value={filters.maxStars ?? ""}
                  onChange={(e) => {
                    const val = e.target.value;
                    setFilters((prev) => ({
                      ...prev,
                      maxStars: val === "" ? null : Math.max(0, Number(val)),
                    }));
                  }}
                />
              </div>
            </div>
          </div>
        )}
      </div>

      {loading && (
        <p className="library-status">Loading repository library...</p>
      )}

      {loadError && (
        <div className="results-error-banner" role="alert">
          <span>{loadError}</span>
        </div>
      )}

      {!loading && !loadError && catalog.length === 0 && (
        <div className="library-empty">
          <p>No repositories in the library yet.</p>
          <button
            type="button"
            className="btn-secondary"
            onClick={onNavigateHome}
          >
            Analyze a repository →
          </button>
        </div>
      )}

      {!loading && !loadError && catalog.length > 0 && visibleRepos.length === 0 && (
        <div className="library-empty">
          <p>No repositories match your search or filters.</p>
          <button
            type="button"
            className="btn-secondary"
            onClick={resetAll}
          >
            Clear filters
          </button>
        </div>
      )}

      {!loading && !loadError && visibleRepos.length > 0 && (
        <>
          <div className="library-grid">
            {pagedRepos.map((card) => (
              <button
                key={card.repo}
                type="button"
                className="library-card"
                onClick={() => onSelectRepo(card)}
              >
                <div className="library-card-top">
                  <RepoAvatar owner={card.owner} avatarUrl={card.avatarUrl} />
                  <div className="library-card-names">
                    <span className="library-card-repo">{card.repo}</span>
                    <span className="library-card-updated">
                      Updated {card.updatedAt}
                    </span>
                  </div>
                </div>

                <p className="library-card-desc">{card.description}</p>

                <div className="library-card-meta">
                  <span className="library-card-lang">
                    <span className="lang-dot" aria-hidden="true" />
                    {card.primaryLanguage}
                  </span>
                  <span className="library-card-stars">
                    ★ {formatCompactStars(card.stars)}
                  </span>
                </div>
              </button>
            ))}
          </div>

          {totalPages > 1 && (
            <div className="pagination-bar">
              <span className="pagination-info">
                Showing {startIdx + 1}–{endIdx} of {visibleRepos.length}
              </span>
              <div className="pagination-controls">
                <button
                  type="button"
                  className="page-btn"
                  disabled={safePage <= 1}
                  onClick={() => {
                    setPage((p) => Math.max(1, p - 1));
                    window.scrollTo({ top: 0, behavior: "smooth" });
                  }}
                >
                  Previous
                </button>
                <span className="pagination-page">
                  Page {safePage} of {totalPages}
                </span>
                <button
                  type="button"
                  className="page-btn"
                  disabled={safePage >= totalPages}
                  onClick={() => {
                    setPage((p) => Math.min(totalPages, p + 1));
                    window.scrollTo({ top: 0, behavior: "smooth" });
                  }}
                >
                  Next
                </button>
              </div>
            </div>
          )}
        </>
      )}
    </main>
  );
}

function RepoAvatar({ owner, avatarUrl }: { owner: string; avatarUrl: string }) {
  const [imgFailed, setImgFailed] = useState(false);

  if (!avatarUrl || imgFailed) {
    return (
      <span className="repo-avatar-fallback" aria-hidden="true">
        {owner.slice(0, 2).toUpperCase()}
      </span>
    );
  }

  return (
    <img
      src={avatarUrl}
      alt=""
      className="repo-avatar"
      loading="lazy"
      onError={() => setImgFailed(true)}
    />
  );
}
