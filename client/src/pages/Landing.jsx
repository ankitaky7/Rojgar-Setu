import { Link } from 'react-router-dom';
import Navbar from '../components/Navbar';
import { useAuth } from '../context/AuthContext';

const TRADES = [
  { name: 'Plumber', icon: 'plumbing', count: '28 nearby' },
  { name: 'Mason', icon: 'foundation', count: '19 nearby' },
  { name: 'Electrician', icon: 'electrical_services', count: '34 nearby' },
  { name: 'Carpenter', icon: 'carpenter', count: '16 nearby' },
  { name: 'Helper', icon: 'handyman', count: '42 nearby' },
];

const TRUST_HIGHLIGHTS = [
  {
    icon: 'my_location',
    title: '3–10 km Live GPS Radar',
    description: 'See workers who are online right now in your immediate neighbourhood.',
    circleClass: 'bg-cobalt-blue-tint text-light-primary',
    filled: false,
  },
  {
    icon: 'verified_user',
    title: 'Verified Local Workers',
    description: 'Aadhaar-checked profiles with real ratings from nearby homeowners.',
    circleClass: 'bg-emerald-green-tint text-light-tertiary',
    filled: true,
  },
  {
    icon: 'account_balance_wallet',
    title: 'Direct Razorpay Payments',
    description: 'Pay securely via UPI, Cards, or NetBanking with ₹0 contractor cut.',
    circleClass: 'bg-light-secondary-container text-deep-slate',
    filled: false,
  },
];

export default function Landing() {
  const { isAuthenticated, user } = useAuth();

  const employerCtaTarget =
    isAuthenticated && user?.role === 'employer'
      ? '/discover'
      : '/auth?mode=register&role=employer';

  const workerCtaTarget =
    isAuthenticated && user?.role === 'worker'
      ? '/worker/dashboard'
      : '/auth?mode=register&role=worker';

  return (
    <div className="min-h-screen flex flex-col bg-canvas-bg text-light-on-surface font-body antialiased">
      <Navbar showLandingLinks />

      <main className="flex-1">
        {/* Hero & Role Selection */}
        <section className="max-w-7xl mx-auto px-gutter-md sm:px-page-margin pt-gutter-xl pb-section">
          <div className="max-w-3xl mx-auto text-center flex flex-col items-center gap-gutter-md mb-gutter-xl">
            <div className="inline-flex items-center gap-gutter-xs px-3 py-1 rounded-full bg-emerald-green-tint border border-emerald-green-border text-light-tertiary">
              <span className="w-2 h-2 rounded-full bg-emerald-green" aria-hidden="true" />
              <span className="font-label text-label-md">
                139 Verified Workers Online Near Kolkata
              </span>
            </div>

            <h1 className="font-display text-display-lg-mobile md:text-display-lg text-deep-slate text-balance">
              Hire Verified Local Workers in Minutes — Zero Middlemen.
            </h1>

            <p className="font-body text-body-lg text-neutral-text text-pretty max-w-prose">
              Connect directly with nearby daily-wage plumbers, masons, electricians, carpenters,
              and helpers for 1–3 day jobs with transparent ₹ daily rates.
            </p>
          </div>

          {/* Two Side-by-Side Role Cards */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-gutter-lg max-w-4xl mx-auto items-stretch">
            {/* Employer Role Card */}
            <article className="bg-card-bg border border-card-border rounded-md p-gutter-lg flex flex-col justify-between gap-gutter-lg h-full hover:border-cobalt-blue transition-colors duration-state-change">
              <div className="flex flex-col gap-gutter-md">
                <div className="flex items-center justify-between gap-gutter-sm">
                  <div className="w-12 h-12 rounded-md bg-cobalt-blue-tint border border-cobalt-blue-border flex items-center justify-center text-light-primary">
                    <span className="material-symbols-outlined text-headline-md" aria-hidden="true">
                      radar
                    </span>
                  </div>
                  <span className="px-2.5 py-1 rounded-full bg-cobalt-blue-tint text-light-primary font-label text-label-md">
                    Homeowners &amp; Contractors
                  </span>
                </div>
                <header className="flex flex-col gap-gutter-xs">
                  <h2 className="font-headline text-headline-sm text-deep-slate">
                    I Need a Worker
                  </h2>
                  <p className="font-body text-body-md text-neutral-text text-pretty">
                    Scan a 3–10 km live GPS radar, compare verified daily rates, and book directly
                    for 1–3 days.
                  </p>
                </header>
              </div>
              <footer>
                <Link
                  to={employerCtaTarget}
                  className="w-full inline-flex items-center justify-center gap-gutter-sm px-gutter-lg py-3 rounded bg-light-primary text-light-on-primary hover:bg-cobalt-blue-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cobalt-blue transition-colors duration-state-change font-label text-label-lg"
                >
                  <span>I Need a Worker</span>
                  <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                    arrow_forward
                  </span>
                </Link>
              </footer>
            </article>

            {/* Worker Role Card */}
            <article className="bg-card-bg border border-card-border rounded-md p-gutter-lg flex flex-col justify-between gap-gutter-lg h-full hover:border-deep-slate transition-colors duration-state-change">
              <div className="flex flex-col gap-gutter-md">
                <div className="flex items-center justify-between gap-gutter-sm">
                  <div className="w-12 h-12 rounded-md bg-light-secondary-container border border-card-border flex items-center justify-center text-deep-slate">
                    <span className="material-symbols-outlined text-headline-md" aria-hidden="true">
                      engineering
                    </span>
                  </div>
                  <span className="px-2.5 py-1 rounded-full bg-light-secondary-container text-deep-slate font-label text-label-md">
                    Skilled Trades &amp; Helpers
                  </span>
                </div>
                <header className="flex flex-col gap-gutter-xs">
                  <h2 className="font-headline text-headline-sm text-deep-slate">
                    I Am Looking for Work
                  </h2>
                  <p className="font-body text-body-md text-neutral-text text-pretty">
                    Set your own ₹/day rate, toggle online to receive nearby job requests, and keep
                    100% of your earnings.
                  </p>
                </header>
              </div>
              <footer>
                <Link
                  to={workerCtaTarget}
                  className="w-full inline-flex items-center justify-center gap-gutter-sm px-gutter-lg py-3 rounded bg-deep-slate text-light-on-secondary hover:bg-deep-slate-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-deep-slate transition-colors duration-state-change font-label text-label-lg"
                >
                  <span>I Am Looking for Work</span>
                  <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                    arrow_forward
                  </span>
                </Link>
              </footer>
            </article>
          </div>
        </section>

        {/* Trade Quick-Filter Strip */}
        <section id="browse-workers" className="max-w-7xl mx-auto px-gutter-md sm:px-page-margin pb-section">
          <div className="flex items-center justify-between gap-gutter-md mb-gutter-md">
            <h2 className="font-title text-title-lg text-deep-slate">Browse Nearby Trades</h2>
            <span className="font-body text-body-sm text-neutral-subtle">
              Live availability within 10 km
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-gutter-md items-stretch">
            {TRADES.map((trade, index) => {
              const targetUrl =
                isAuthenticated && user?.role === 'employer'
                  ? `/discover?skill=${encodeURIComponent(trade.name)}`
                  : '/auth?mode=register&role=employer';

              return (
                <Link
                  key={trade.name}
                  to={targetUrl}
                  className={`${
                    index === TRADES.length - 1 ? 'sm:col-span-2 lg:col-span-1 ' : ''
                  }bg-card-bg border border-card-border rounded-md p-gutter-md flex items-center gap-gutter-md text-left hover:border-cobalt-blue transition-colors duration-state-change h-full`}
                >
                  <div className="w-10 h-10 rounded bg-cobalt-blue-tint text-light-primary flex items-center justify-center shrink-0">
                    <span className="material-symbols-outlined text-title-lg" aria-hidden="true">
                      {trade.icon}
                    </span>
                  </div>
                  <div className="min-w-0">
                    <p className="font-title text-title-md text-deep-slate">{trade.name}</p>
                    <p className="font-body text-body-sm text-light-tertiary tabular-nums">
                      {trade.count}
                    </p>
                  </div>
                </Link>
              );
            })}
          </div>
        </section>

        {/* 3 Trust Highlights */}
        <section id="how-it-works" className="border-t border-card-border bg-card-bg py-section">
          <div className="max-w-7xl mx-auto px-gutter-md sm:px-page-margin">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-gutter-lg items-stretch">
              {TRUST_HIGHLIGHTS.map((item) => (
                <div
                  key={item.title}
                  className="flex items-start gap-gutter-md p-gutter-md rounded-md bg-canvas-bg border border-card-border h-full"
                >
                  <div
                    className={`w-10 h-10 rounded-full ${item.circleClass} flex items-center justify-center shrink-0`}
                  >
                    <span
                      className="material-symbols-outlined text-title-lg"
                      style={item.filled ? { fontVariationSettings: "'FILL' 1" } : undefined}
                      aria-hidden="true"
                    >
                      {item.icon}
                    </span>
                  </div>
                  <div className="flex flex-col gap-gutter-xs">
                    <h3 className="font-title text-title-md text-deep-slate">{item.title}</h3>
                    <p className="font-body text-body-md text-neutral-text">{item.description}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer id="for-workers" className="border-t border-card-border bg-canvas-bg py-gutter-lg">
        <div className="max-w-7xl mx-auto px-gutter-md sm:px-page-margin flex flex-col sm:flex-row items-center justify-between gap-gutter-md">
          <p className="font-body text-body-sm text-neutral-subtle">
            © 2026 Rojgar Setu · Direct Hyper-Local Hiring Across India
          </p>
          <div className="flex items-center gap-gutter-lg">
            <a href="#how-it-works" className="font-label text-label-md text-neutral-text hover:text-deep-slate">
              Safety &amp; Verification
            </a>
            <a href="#browse-workers" className="font-label text-label-md text-neutral-text hover:text-deep-slate">
              Support
            </a>
          </div>
        </div>
      </footer>
    </div>
  );
}
