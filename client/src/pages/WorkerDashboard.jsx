import { useNavigate } from 'react-router-dom';
import { BrandLogo } from '../components/Navbar';
import { useAuth } from '../context/AuthContext';
import { useSocket } from '../context/SocketContext';

export default function WorkerDashboard() {
  const { user, logout } = useAuth();
  const { isConnected } = useSocket();
  const navigate = useNavigate();

  function handleLogout() {
    logout();
    navigate('/', { replace: true });
  }

  return (
    <div className="min-h-screen flex flex-col bg-canvas-bg text-light-on-surface font-body antialiased">
      <header className="bg-card-bg border-b border-card-border sticky top-0 z-30">
        <div className="max-w-7xl mx-auto px-gutter-md sm:px-page-margin h-16 flex items-center justify-between gap-gutter-md">
          <div className="flex items-center gap-gutter-sm">
            <BrandLogo size="sm" />
            <span className="px-2 py-0.5 rounded bg-light-secondary-container text-deep-slate font-label text-label-sm">
              Worker Portal
            </span>
          </div>

          <div className="flex items-center gap-gutter-md">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-light-surface-container border border-card-border font-label text-label-sm text-deep-slate">
              <span
                className={`w-2 h-2 rounded-full ${isConnected ? 'bg-emerald-green' : 'bg-warning-amber'}`}
                aria-hidden="true"
              />
              {isConnected ? 'Live Socket Connected' : 'Connecting...'}
            </span>
            <button
              type="button"
              onClick={handleLogout}
              className="px-gutter-md py-2 rounded bg-card-bg border border-card-border text-deep-slate hover:bg-light-surface-container font-label text-label-lg transition-colors duration-state-change"
            >
              Logout
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-7xl w-full mx-auto px-gutter-md sm:px-page-margin py-gutter-lg">
        <div className="bg-card-bg border border-card-border rounded-md p-gutter-lg flex flex-col gap-gutter-sm">
          <h1 className="font-headline text-headline-sm text-deep-slate">
            Welcome, {user?.name}
          </h1>
          <p className="font-body text-body-md text-neutral-text">
            Signed in as <span className="font-semibold text-deep-slate">{user?.role}</span> ·
            Trades: {(user?.skills || []).join(', ') || 'None'} · Daily Rate: ₹
            {user?.dailyRate ?? 500}/day. The full online toggle and booking inbox will be wired in
            Phase 7.
          </p>
        </div>
      </main>
    </div>
  );
}
