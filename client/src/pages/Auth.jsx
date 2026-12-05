import { useEffect, useState } from 'react';
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import { BrandLogo } from '../components/Navbar';
import { getDashboardPath, useAuth } from '../context/AuthContext';

const TRADE_OPTIONS = ['Plumber', 'Mason', 'Electrician', 'Carpenter', 'Helper'];

const VALUE_PROPS = [
  {
    title: '3–10 km Hyper-Local Radar',
    description: 'Match with jobs or workers within walking or short-ride distance.',
  },
  {
    title: '100% Transparent ₹/Day Rates',
    description: 'No hidden contractor cuts. Agreed daily wage goes straight to the worker.',
  },
  {
    title: 'Instant Razorpay Payouts',
    description: 'Verified UPI, card, and netbanking checkout for every 1–3 day booking.',
  },
];

export default function Auth() {
  const { isAuthenticated, user, loading, login, register } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();

  const initialMode = searchParams.get('mode') === 'login' ? 'login' : 'register';
  const initialRole = searchParams.get('role') === 'employer' ? 'employer' : 'worker';

  const [mode, setMode] = useState(initialMode);
  const [role, setRole] = useState(initialRole);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [skills, setSkills] = useState(['Electrician']);
  const [dailyRate, setDailyRate] = useState('700');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    const paramMode = searchParams.get('mode');
    const paramRole = searchParams.get('role');
    if (paramMode === 'login' || paramMode === 'register') {
      setMode(paramMode);
    }
    if (paramRole === 'employer' || paramRole === 'worker') {
      setRole(paramRole);
    }
  }, [searchParams]);

  if (!loading && isAuthenticated && user) {
    return <Navigate to={getDashboardPath(user.role)} replace />;
  }

  function switchMode(nextMode) {
    setMode(nextMode);
    setError('');
    const nextParams = new URLSearchParams(searchParams);
    nextParams.set('mode', nextMode);
    if (nextMode === 'register' && !nextParams.get('role')) {
      nextParams.set('role', role);
    }
    setSearchParams(nextParams, { replace: true });
  }

  function switchRole(nextRole) {
    setRole(nextRole);
    setError('');
    const nextParams = new URLSearchParams(searchParams);
    nextParams.set('mode', 'register');
    nextParams.set('role', nextRole);
    setSearchParams(nextParams, { replace: true });
  }

  function toggleSkill(trade) {
    setError('');
    setSkills((prev) =>
      prev.includes(trade) ? prev.filter((item) => item !== trade) : [...prev, trade]
    );
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setError('');

    const trimmedEmail = email.trim();
    if (!trimmedEmail || !password) {
      setError('Please enter your email and password.');
      return;
    }

    if (mode === 'register') {
      if (!name.trim() || !phone.trim()) {
        setError('Please enter your full name and phone number.');
        return;
      }
      if (password.length < 6) {
        setError('Password must be at least 6 characters.');
        return;
      }
      if (role === 'worker') {
        if (skills.length === 0) {
          setError('Please select at least one trade.');
          return;
        }
        const parsedRate = Number(dailyRate);
        if (!Number.isFinite(parsedRate) || parsedRate <= 0) {
          setError('Expected daily rate must be a positive amount.');
          return;
        }
      }
    }

    setSubmitting(true);
    try {
      let authenticatedUser;
      if (mode === 'login') {
        authenticatedUser = await login({ email: trimmedEmail, password });
      } else {
        const payload = {
          name: name.trim(),
          email: trimmedEmail,
          phone: phone.trim(),
          password,
          role,
        };
        if (role === 'worker') {
          payload.skills = skills;
          payload.dailyRate = Number(dailyRate);
        }
        authenticatedUser = await register(payload);
      }
      navigate(getDashboardPath(authenticatedUser.role), { replace: true });
    } catch (err) {
      setError(
        err.response?.data?.message || 'Unable to complete authentication. Please try again.'
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-screen grid grid-cols-1 lg:grid-cols-12 bg-canvas-bg text-light-on-surface font-body antialiased">
      {/* Left Deep Slate Brand & Radar Panel */}
      <aside className="lg:col-span-5 bg-deep-slate text-light-on-secondary p-gutter-lg sm:p-gutter-xl flex flex-col justify-between relative overflow-hidden">
        <div className="absolute inset-0 pointer-events-none opacity-25" aria-hidden="true">
          <svg className="w-full h-full" viewBox="0 0 480 640" fill="none">
            <defs>
              <pattern id="radar-grid" width="40" height="40" patternUnits="userSpaceOnUse">
                <path d="M 40 0 L 0 0 0 40" fill="none" stroke="#334155" strokeWidth="1" />
              </pattern>
            </defs>
            <rect width="480" height="640" fill="url(#radar-grid)" />
            <circle
              cx="240"
              cy="340"
              r="90"
              stroke="#2563EB"
              strokeWidth="1.5"
              strokeDasharray="4 4"
            />
            <circle cx="240" cy="340" r="165" stroke="#475569" strokeWidth="1" />
            <circle cx="240" cy="340" r="240" stroke="#334155" strokeWidth="1" />
            <circle cx="240" cy="340" r="6" fill="#2563EB" />
            <circle cx="178" cy="275" r="5" fill="#16A34A" />
            <circle cx="305" cy="390" r="5" fill="#16A34A" />
            <circle cx="290" cy="255" r="5" fill="#16A34A" />
          </svg>
        </div>

        <div className="relative z-10">
          <Link to="/" className="inline-flex rounded focus-visible:ring-2 focus-visible:ring-cobalt-blue">
            <BrandLogo darkText />
          </Link>
        </div>

        <div className="relative z-10 my-gutter-xl flex flex-col gap-gutter-lg">
          <div className="flex flex-col gap-gutter-sm">
            <h1 className="font-headline text-headline-lg text-light-on-secondary text-balance">
              Direct Daily-Wage Work, Zero Commission.
            </h1>
            <p className="font-body text-body-lg text-light-outline text-pretty">
              Join thousands of verified tradespeople and homeowners across Indian neighbourhoods.
            </p>
          </div>

          <ul className="flex flex-col gap-gutter-md">
            {VALUE_PROPS.map((item) => (
              <li key={item.title} className="flex items-start gap-gutter-sm">
                <span
                  className="material-symbols-outlined text-emerald-green text-title-lg mt-0.5"
                  style={{ fontVariationSettings: "'FILL' 1" }}
                  aria-hidden="true"
                >
                  check_circle
                </span>
                <div>
                  <p className="font-title text-title-md text-light-on-secondary">{item.title}</p>
                  <p className="font-body text-body-sm text-light-outline">{item.description}</p>
                </div>
              </li>
            ))}
          </ul>
        </div>

        <div className="relative z-10 flex items-center gap-gutter-sm pt-gutter-md border-t border-deep-slate-muted">
          <span className="material-symbols-outlined text-emerald-green text-title-md" aria-hidden="true">
            shield
          </span>
          <span className="font-body text-body-sm text-light-outline">
            Aadhaar &amp; Phone OTP verified profiles
          </span>
        </div>
      </aside>

      {/* Right Form Panel */}
      <main className="lg:col-span-7 flex items-center justify-center p-gutter-md sm:p-gutter-xl">
        <div className="w-full max-w-lg bg-card-bg border border-card-border rounded-lg p-gutter-lg sm:p-gutter-xl flex flex-col gap-gutter-lg">
          {/* Log In / Create Account Tabs */}
          <div
            role="tablist"
            aria-label="Authentication mode"
            className="grid grid-cols-2 p-1 rounded bg-light-surface-container border border-card-border"
          >
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'login'}
              onClick={() => switchMode('login')}
              className={`py-2 rounded-sm font-label text-label-lg transition-colors duration-state-change ${
                mode === 'login'
                  ? 'bg-card-bg border border-card-border text-deep-slate'
                  : 'text-neutral-text hover:text-deep-slate'
              }`}
            >
              Log In
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'register'}
              onClick={() => switchMode('register')}
              className={`py-2 rounded-sm font-label text-label-lg transition-colors duration-state-change ${
                mode === 'register'
                  ? 'bg-card-bg border border-card-border text-deep-slate'
                  : 'text-neutral-text hover:text-deep-slate'
              }`}
            >
              Create Account
            </button>
          </div>

          {/* Role Toggle Pills (Registration Mode) */}
          {mode === 'register' && (
            <div className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-md text-deep-slate">I want to</span>
              <div className="grid grid-cols-2 gap-gutter-sm">
                <button
                  type="button"
                  aria-pressed={role === 'employer'}
                  onClick={() => switchRole('employer')}
                  className={`py-2.5 px-gutter-md rounded-full border font-label text-label-lg flex items-center justify-center gap-gutter-xs transition-colors duration-state-change ${
                    role === 'employer'
                      ? 'border-deep-slate bg-deep-slate text-light-on-secondary'
                      : 'border-card-border bg-card-bg text-neutral-text hover:border-deep-slate'
                  }`}
                >
                  <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                    search
                  </span>
                  <span>Hire Workers</span>
                </button>
                <button
                  type="button"
                  aria-pressed={role === 'worker'}
                  onClick={() => switchRole('worker')}
                  className={`py-2.5 px-gutter-md rounded-full border font-label text-label-lg flex items-center justify-center gap-gutter-xs transition-colors duration-state-change ${
                    role === 'worker'
                      ? 'border-deep-slate bg-deep-slate text-light-on-secondary'
                      : 'border-card-border bg-card-bg text-neutral-text hover:border-deep-slate'
                  }`}
                >
                  <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                    construction
                  </span>
                  <span>Find Work</span>
                </button>
              </div>
            </div>
          )}

          {error && (
            <div
              role="alert"
              className="rounded bg-light-error-container border border-light-error/30 px-3 py-2.5 text-body-md text-light-on-error-container flex items-center gap-gutter-sm"
            >
              <span className="material-symbols-outlined text-title-md shrink-0" aria-hidden="true">
                error
              </span>
              <span>{error}</span>
            </div>
          )}

          <form className="flex flex-col gap-gutter-md" onSubmit={handleSubmit} noValidate>
            {mode === 'register' && (
              <label className="flex flex-col gap-gutter-xs">
                <span className="font-label text-label-md text-deep-slate">Full Name</span>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Enter your full name"
                  autoComplete="name"
                  className="w-full rounded border border-card-border bg-card-bg px-3 py-2.5 text-body-md text-deep-slate placeholder:text-neutral-subtle focus:border-cobalt-blue focus:outline-none focus:ring-1 focus:ring-cobalt-blue"
                />
              </label>
            )}

            <div className={mode === 'register' ? 'grid grid-cols-1 sm:grid-cols-2 gap-gutter-md' : 'flex flex-col gap-gutter-md'}>
              <label className="flex flex-col gap-gutter-xs">
                <span className="font-label text-label-md text-deep-slate">Email</span>
                <div className="relative flex items-center">
                  <span
                    className="material-symbols-outlined absolute left-3 text-neutral-subtle text-title-md pointer-events-none"
                    aria-hidden="true"
                  >
                    mail
                  </span>
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@example.com"
                    inputMode="email"
                    autoComplete="email"
                    className="w-full rounded border border-card-border bg-card-bg pl-10 pr-3 py-2.5 text-body-md text-deep-slate placeholder:text-neutral-subtle focus:border-cobalt-blue focus:outline-none focus:ring-1 focus:ring-cobalt-blue"
                  />
                </div>
              </label>

              {mode === 'register' && (
                <label className="flex flex-col gap-gutter-xs">
                  <span className="font-label text-label-md text-deep-slate">Phone</span>
                  <div className="relative flex items-center">
                    <span
                      className="material-symbols-outlined absolute left-3 text-neutral-subtle text-title-md pointer-events-none"
                      aria-hidden="true"
                    >
                      call
                    </span>
                    <input
                      type="tel"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="+91 98XXX XXXXX"
                      inputMode="tel"
                      autoComplete="tel"
                      className="w-full rounded border border-card-border bg-card-bg pl-10 pr-3 py-2.5 text-body-md text-deep-slate tabular-nums placeholder:text-neutral-subtle focus:border-cobalt-blue focus:outline-none focus:ring-1 focus:ring-cobalt-blue"
                    />
                  </div>
                </label>
              )}
            </div>

            <label className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-md text-deep-slate">Password</span>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder={mode === 'login' ? 'Enter your password' : 'Create a password (min 6 chars)'}
                autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                className="w-full rounded border border-card-border bg-card-bg px-3 py-2.5 text-body-md text-deep-slate placeholder:text-neutral-subtle focus:border-cobalt-blue focus:outline-none focus:ring-1 focus:ring-cobalt-blue"
              />
            </label>

            {/* Worker-Specific Fields */}
            {mode === 'register' && role === 'worker' && (
              <>
                <div className="flex flex-col gap-gutter-sm pt-gutter-xs">
                  <div className="flex items-center justify-between gap-gutter-sm">
                    <span className="font-label text-label-md text-deep-slate">
                      Select Your Trades
                    </span>
                    <span className="font-body text-body-sm text-neutral-subtle">
                      Choose 1 or more
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-gutter-sm">
                    {TRADE_OPTIONS.map((trade) => {
                      const selected = skills.includes(trade);
                      return (
                        <button
                          key={trade}
                          type="button"
                          aria-pressed={selected}
                          onClick={() => toggleSkill(trade)}
                          className={`inline-flex items-center px-3.5 py-1.5 rounded-full border font-label text-label-md transition-colors duration-state-change ${
                            selected
                              ? 'bg-light-primary text-light-on-primary border-light-primary'
                              : 'bg-card-bg border-card-border text-neutral-text hover:border-deep-slate'
                          }`}
                        >
                          {trade}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <label className="flex flex-col gap-gutter-xs">
                  <span className="font-label text-label-md text-deep-slate">
                    Expected Daily Rate (₹/day)
                  </span>
                  <div className="relative flex items-center">
                    <span className="absolute left-3 font-headline text-title-md text-deep-slate pointer-events-none">
                      ₹
                    </span>
                    <input
                      type="number"
                      value={dailyRate}
                      onChange={(e) => setDailyRate(e.target.value)}
                      min="1"
                      step="50"
                      inputMode="numeric"
                      className="w-full rounded border border-card-border bg-card-bg pl-8 pr-16 py-2.5 text-body-md font-semibold text-deep-slate tabular-nums focus:border-cobalt-blue focus:outline-none focus:ring-1 focus:ring-cobalt-blue"
                    />
                    <span className="absolute right-3 font-body text-body-sm text-neutral-subtle pointer-events-none">
                      / day
                    </span>
                  </div>
                  <span className="font-body text-body-sm text-neutral-subtle">
                    Typical rate in Kolkata: ₹500 – ₹850/day · 100% paid directly to you
                  </span>
                </label>
              </>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="w-full mt-gutter-xs inline-flex items-center justify-center gap-gutter-sm px-gutter-lg py-3 rounded bg-light-primary text-light-on-primary hover:bg-cobalt-blue-hover disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cobalt-blue transition-colors duration-state-change font-label text-label-lg"
            >
              <span>
                {submitting
                  ? 'Please wait...'
                  : mode === 'login'
                  ? 'Log In'
                  : role === 'worker'
                  ? 'Create Account & Go Online'
                  : 'Create Employer Account'}
              </span>
              {!submitting && (
                <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                  arrow_forward
                </span>
              )}
            </button>
          </form>
        </div>
      </main>
    </div>
  );
}
