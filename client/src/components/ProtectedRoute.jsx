import { Navigate, useLocation } from 'react-router-dom';
import { getDashboardPath, useAuth } from '../context/AuthContext';

export default function ProtectedRoute({ allowedRole, children }) {
  const { loading, isAuthenticated, user } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <div className="min-h-screen bg-canvas-bg flex items-center justify-center p-gutter-md">
        <div className="bg-card-bg border border-card-border rounded-md px-gutter-lg py-gutter-md flex items-center gap-gutter-sm">
          <span
            className="w-4 h-4 rounded-full border-2 border-cobalt-blue border-t-transparent animate-spin"
            aria-hidden="true"
          />
          <span className="font-label text-label-lg text-deep-slate">Verifying session...</span>
        </div>
      </div>
    );
  }

  if (!isAuthenticated || !user) {
    return <Navigate to="/auth?mode=login" state={{ from: location }} replace />;
  }

  if (allowedRole && user.role !== allowedRole) {
    return <Navigate to={getDashboardPath(user.role)} replace />;
  }

  return children;
}
