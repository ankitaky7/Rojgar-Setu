import { Link, useNavigate } from 'react-router-dom';
import { getDashboardPath, useAuth } from '../context/AuthContext';

export function BrandLogo({ darkText = false, size = 'md' }) {
  const boxSize = size === 'sm' ? 'w-8 h-8' : 'w-9 h-9';
  const iconSize = size === 'sm' ? 'w-4 h-4' : 'w-5 h-5';
  const textClass =
    size === 'sm'
      ? 'font-headline text-title-lg'
      : 'font-headline text-headline-sm tracking-tight';

  return (
    <span className="inline-flex items-center gap-gutter-sm shrink-0">
      <span
        className={`${boxSize} rounded bg-light-primary flex items-center justify-center text-light-on-primary shrink-0`}
        aria-hidden="true"
      >
        <svg
          className={iconSize}
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.2"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M4 17h16" />
          <path d="M4 17c2-4 5-6 8-6s6 2 8 6" />
          <path d="M12 11V4" />
          <circle cx="12" cy="4" r="1.5" fill="currentColor" />
        </svg>
      </span>
      <span className={`${textClass} ${darkText ? 'text-light-on-secondary' : 'text-deep-slate'}`}>
        Rojgar Setu
      </span>
    </span>
  );
}

export default function Navbar({ showLandingLinks = true }) {
  const { isAuthenticated, user, logout } = useAuth();
  const navigate = useNavigate();

  function handleLogout() {
    logout();
    navigate('/', { replace: true });
  }

  return (
    <header className="bg-card-bg border-b border-card-border sticky top-0 z-30">
      <div className="max-w-7xl mx-auto px-gutter-md sm:px-page-margin h-16 flex items-center justify-between gap-gutter-md">
        <Link
          to="/"
          className="focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cobalt-blue rounded"
        >
          <BrandLogo />
        </Link>

        {showLandingLinks && (
          <nav aria-label="Primary" className="hidden md:flex items-center gap-gutter-xl">
            <a
              href="#how-it-works"
              className="font-label text-label-lg text-neutral-text hover:text-deep-slate transition-colors duration-state-change"
            >
              How It Works
            </a>
            <a
              href="#browse-workers"
              className="font-label text-label-lg text-neutral-text hover:text-deep-slate transition-colors duration-state-change"
            >
              Browse Workers
            </a>
            <a
              href="#for-workers"
              className="font-label text-label-lg text-neutral-text hover:text-deep-slate transition-colors duration-state-change"
            >
              For Workers
            </a>
          </nav>
        )}

        <div className="flex items-center gap-gutter-sm">
          {isAuthenticated && user ? (
            <>
              <span className="hidden sm:inline-flex items-center px-2.5 py-1 rounded-full bg-light-secondary-container text-deep-slate font-label text-label-md">
                {user.name}
              </span>
              <Link
                to={getDashboardPath(user.role)}
                className="inline-flex items-center justify-center px-gutter-md py-2 rounded bg-light-primary text-light-on-primary hover:bg-cobalt-blue-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cobalt-blue transition-colors duration-state-change font-label text-label-lg whitespace-nowrap"
              >
                Dashboard
              </Link>
              <button
                type="button"
                onClick={handleLogout}
                className="inline-flex items-center justify-center px-gutter-md py-2 rounded bg-card-bg border border-card-border text-deep-slate hover:bg-light-surface-container focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-deep-slate transition-colors duration-state-change font-label text-label-lg"
              >
                Logout
              </button>
            </>
          ) : (
            <>
              <Link
                to="/auth?mode=login"
                className="inline-flex items-center justify-center px-gutter-md py-2 rounded bg-card-bg border border-card-border text-deep-slate hover:bg-light-surface-container focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-deep-slate transition-colors duration-state-change font-label text-label-lg"
              >
                Login
              </Link>
              <Link
                to="/auth?mode=register"
                className="inline-flex items-center justify-center px-gutter-md py-2 rounded bg-light-primary text-light-on-primary hover:bg-cobalt-blue-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cobalt-blue transition-colors duration-state-change font-label text-label-lg whitespace-nowrap"
              >
                Sign Up
              </Link>
            </>
          )}
        </div>
      </div>
    </header>
  );
}
