import { useEffect, useState } from "react";
import OnboardingForm from "./components/OnboardingForm";
import IntegrationDashboard from "./components/IntegrationDashboard";
import "./index.css";

type View = "form" | "dashboard";
type Theme = "dark" | "light";

export default function App() {
  const [view, setView] = useState<View>("form");
  const [refreshTrigger, setRefreshTrigger] = useState(0);
  const [theme, setTheme] = useState<Theme>(() => {
    if (typeof window === "undefined") return "dark";
    const saved = window.localStorage.getItem("theme");
    if (saved === "light" || saved === "dark") return saved;
    return "dark";
  });

  useEffect(() => {
    document.body.setAttribute("data-theme", theme);
    window.localStorage.setItem("theme", theme);
  }, [theme]);

  const handleSuccess = () => {
    setRefreshTrigger((n) => n + 1);
    setTimeout(() => setView("dashboard"), 2800);
  };

  const toggleTheme = () => {
    setTheme((current) => (current === "dark" ? "light" : "dark"));
  };

  return (
    <div className="app-shell">
      {/* ── Topbar ── */}
      <header className="topbar">
        <div className="topbar-left">
          {/* Logo */}
          <a className="brand" href="#">
            <div className="brand-logo">
              <svg viewBox="0 0 20 20" fill="none" xmlns="http://www.w3.org/2000/svg">
                <path d="M4 10h12M10 4l6 6-6 6" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
              </svg>
            </div>
            <span className="brand-wordmark">IntegrationHub</span>
          </a>

          {/* Nav */}
          <nav className="topbar-nav">
            <button
              className={`nav-pill ${view === "form" ? "active" : ""}`}
              onClick={() => setView("form")}
            >
              <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                <path d="M9 12h6m-6-4h6M5 12h.01M5 8h.01M3 5h14a1 1 0 011 1v8a1 1 0 01-1 1H3a1 1 0 01-1-1V6a1 1 0 011-1z"/>
              </svg>
              Onboard Customer
            </button>
            <button
              className={`nav-pill ${view === "dashboard" ? "active" : ""}`}
              onClick={() => setView("dashboard")}
            >
              <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                <rect x="2" y="3" width="7" height="7" rx="1"/><rect x="11" y="3" width="7" height="7" rx="1"/>
                <rect x="2" y="12" width="7" height="5" rx="1"/><rect x="11" y="12" width="7" height="5" rx="1"/>
              </svg>
              Dashboard
            </button>
          </nav>
        </div>

        <div className="topbar-right">
          <button
            className={`theme-toggle ${theme === "light" ? "is-light" : ""}`}
            onClick={toggleTheme}
            aria-label={`Switch to ${theme === "dark" ? "light" : "dark"} mode`}
            title={`Switch to ${theme === "dark" ? "light" : "dark"} mode`}
            type="button"
          >
            <span className="theme-toggle-icon moon" aria-hidden="true">
              <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                <path d="M14.5 12.6a6.5 6.5 0 0 1-8.1-8.1A7 7 0 1 0 14.5 12.6z" />
              </svg>
            </span>
            <span className="theme-toggle-icon sun" aria-hidden="true">
              <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                <circle cx="10" cy="10" r="3.2" />
                <path d="M10 1.8v2.2M10 16v2.2M18.2 10H16M4 10H1.8M15.8 4.2l-1.5 1.5M5.7 14.3l-1.5 1.5M15.8 15.8l-1.5-1.5M5.7 5.7 4.2 4.2" />
              </svg>
            </span>
            <span className="theme-toggle-dial" aria-hidden="true" />
          </button>
          <div className="live-indicator">
            <div className="live-dot" />
            <span>Live</span>
          </div>
          <span className="topbar-badge">v1.0.0</span>
        </div>
      </header>

      {/* ── Content ── */}
      <main className="main-content">
        {view === "form"
          ? <OnboardingForm onSuccess={handleSuccess} />
          : <IntegrationDashboard key={refreshTrigger} />
        }
      </main>
    </div>
  );
}
