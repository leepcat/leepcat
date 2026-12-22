export type NavPage = "home" | "library" | "help" | "terms" | "about";

interface NavbarProps {
  activePage: NavPage;
  onNavigate: (page: NavPage) => void;
  onResetHome: () => void;
}

export function Navbar({ activePage, onNavigate, onResetHome }: NavbarProps) {
  return (
    <header className="topbar">
      <button
        type="button"
        className="brand"
        onClick={onResetHome}
        aria-label="Leepcat Landing"
      >
        <span className="brand-mark" aria-hidden="true">
          <img src="/appLogo.svg" alt="" className="brand-logo" />
        </span>
        <span>Leepcat</span>
      </button>

      <nav className="nav-links" aria-label="Main navigation">
        <button
          type="button"
          className={`nav-link${activePage === "home" ? " active" : ""}`}
          onClick={() => onNavigate("home")}
        >
          Home
        </button>
        <button
          type="button"
          className={`nav-link${activePage === "library" ? " active" : ""}`}
          onClick={() => onNavigate("library")}
        >
          Library
        </button>
        <button
          type="button"
          className={`nav-link${activePage === "help" ? " active" : ""}`}
          onClick={() => onNavigate("help")}
        >
          Help
        </button>
        <button
          type="button"
          className={`nav-link${activePage === "terms" ? " active" : ""}`}
          onClick={() => onNavigate("terms")}
        >
          Terms
        </button>
        <button
          type="button"
          className={`nav-link${activePage === "about" ? " active" : ""}`}
          onClick={() => onNavigate("about")}
        >
          About
        </button>
      </nav>

      <div />
    </header>
  );
}
