import { Link, NavLink, Outlet } from "react-router-dom";
import { useAuth } from "../contexts/AuthContext";

const navLinkClass = ({ isActive }: { isActive: boolean }) =>
  `text-sm font-medium transition ${isActive ? "text-brand-800" : "text-slate-600 hover:text-brand-800"}`;

export function Layout() {
  const { user, profile, signOut, configured } = useAuth();

  return (
    <div className="min-h-screen bg-sand">
      <header className="sticky top-0 z-30 border-b border-slate-100/80 bg-sand/90 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-4">
          <Link to="/" className="flex items-center gap-2">
            <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-brand-700 text-sm font-bold text-white">F</span>
            <div>
              <div className="font-display text-xl leading-none text-slate-900">Ficent</div>
              <div className="text-[11px] tracking-wide text-slate-500">Laundry marketplace</div>
            </div>
          </Link>

          <nav className="hidden items-center gap-6 md:flex">
            <NavLink to="/find-laundry" className={navLinkClass}>Find Laundry</NavLink>
            {profile?.role === "customer" && <NavLink to="/orders" className={navLinkClass}>My Orders</NavLink>}
            {profile?.role === "provider" && <NavLink to="/provider" className={navLinkClass}>Provider Dashboard</NavLink>}
            {(profile?.role === "admin" || profile?.role === "support") && <NavLink to="/admin" className={navLinkClass}>Admin</NavLink>}
          </nav>

          <div className="flex items-center gap-3">
            {!configured && <span className="hidden rounded-full bg-amber-50 px-3 py-1 text-xs font-medium text-amber-700 sm:inline">Supabase not configured</span>}
            {user ? (
              <>
                <span className="hidden text-sm text-slate-600 sm:inline">{profile?.full_name || user.email}</span>
                <button onClick={() => void signOut()} className="btn-secondary !px-4 !py-2">Sign out</button>
              </>
            ) : (
              <Link to="/auth" className="btn-primary !px-4 !py-2">Sign in</Link>
            )}
          </div>
        </div>
      </header>

      <main>
        <Outlet />
      </main>

      <footer className="border-t border-slate-100 bg-white">
        <div className="mx-auto grid max-w-6xl gap-8 px-4 py-10 md:grid-cols-3">
          <div>
            <div className="font-display text-lg text-slate-900">Ficent</div>
            <p className="mt-2 text-sm text-slate-600">Trusted laundry pickup, washing, and delivery in Ogbomoso. Built on Supabase.</p>
          </div>
          <div className="text-sm text-slate-600">
            <div className="font-semibold text-slate-800">Marketplace</div>
            <ul className="mt-2 space-y-1">
              <li><Link to="/find-laundry" className="hover:text-brand-700">Find a provider</Link></li>
              <li><Link to="/auth" className="hover:text-brand-700">Create account</Link></li>
            </ul>
          </div>
          <div className="text-sm text-slate-600">
            <div className="font-semibold text-slate-800">For providers</div>
            <p className="mt-2">Register your laundry business, set your prices, and receive nearby orders.</p>
          </div>
        </div>
      </footer>
    </div>
  );
}
