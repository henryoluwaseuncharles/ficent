import { Navigate, useLocation } from "react-router-dom";
import { useAuth } from "../contexts/AuthContext";
import type { Role } from "../types";

export function ProtectedRoute({
  children,
  roles,
}: {
  children: JSX.Element;
  roles?: Role[];
}) {
  const { user, profile, loading, configured } = useAuth();
  const location = useLocation();

  if (!configured) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-16">
        <div className="card">
          <h1 className="text-2xl">Supabase setup required</h1>
          <p className="mt-3 text-slate-600">
            Add <code>VITE_SUPABASE_URL</code> and <code>VITE_SUPABASE_ANON_KEY</code> to your{" "}
            <code>.env</code> file (see <code>.env.example</code>), then restart the dev server.
          </p>
        </div>
      </div>
    );
  }

  if (loading) {
    return <div className="px-4 py-16 text-center text-slate-500">Loading...</div>;
  }

  if (!user) {
    return <Navigate to="/auth" state={{ from: location.pathname }} replace />;
  }

  if (roles && profile && !roles.includes(profile.role)) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-16">
        <div className="card">
          <h1 className="text-2xl">Access denied</h1>
          <p className="mt-3 text-slate-600">Your account does not have permission to view this page.</p>
        </div>
      </div>
    );
  }

  if (roles && !profile) {
    return <div className="px-4 py-16 text-center text-slate-500">Loading profile...</div>;
  }

  return children;
}
