import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { supabase, isSupabaseConfigured } from "../lib/supabase";
import type { ProviderProfile } from "../types";

export function FindLaundryPage() {
  const [providers, setProviders] = useState<ProviderProfile[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const load = async () => {
      if (!isSupabaseConfigured) {
        setLoading(false);
        return;
      }
      const { data, error: err } = await supabase
        .from("provider_profiles")
        .select("*")
        .eq("status", "approved")
        .order("rating_avg", { ascending: false });
      if (err) setError(err.message);
      else setProviders((data as ProviderProfile[]) ?? []);
      setLoading(false);
    };
    void load();
  }, []);

  return (
    <div className="mx-auto max-w-6xl px-4 py-10">
      <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
        <div>
          <p className="text-sm font-medium text-brand-700">Ogbomoso</p>
          <h1 className="mt-2 text-3xl">Find a laundry provider</h1>
          <p className="mt-2 max-w-2xl text-slate-600">Browse verified providers. Real providers appear here when they are approved and available in your area.</p>
        </div>
        <Link to="/auth" className="btn-primary">Sign in to book</Link>
      </div>

      <div className="mt-8 grid gap-4 md:grid-cols-[280px_1fr]">
        <div className="card h-fit">
          <h2 className="font-sans text-base font-semibold">Filters</h2>
          <div className="mt-4 space-y-4">
            <div>
              <label className="label">Service</label>
              <select className="input">
                <option>All services</option>
                <option>Washing</option>
                <option>Ironing</option>
                <option>Dry cleaning</option>
                <option>Shoe cleaning</option>
              </select>
            </div>
            <div>
              <label className="label">Pickup time</label>
              <select className="input">
                <option>Any time</option>
                <option>As soon as possible</option>
                <option>Scheduled</option>
              </select>
            </div>
            <p className="text-xs text-slate-500">Location-based matching uses server-side search (PostGIS/geohash) — see workflow.</p>
          </div>
        </div>

        <div>
          {loading && <div className="card text-slate-500">Loading providers...</div>}
          {!loading && error && <div className="card text-red-700">Could not load providers: {error}</div>}
          {!loading && !error && providers.length === 0 && (
            <div className="card">
              <h2 className="font-sans text-lg font-semibold">No providers available yet</h2>
              <p className="mt-2 text-slate-600">
                When verified laundry providers in Ogbomoso go online, they’ll appear here. We don’t show fake listings or fake availability.
              </p>
              <div className="mt-5 rounded-xl bg-brand-50 p-4 text-sm text-brand-900">
                <span className="font-semibold">Are you a laundry business?</span> Register and get approved to receive nearby orders.
                <div className="mt-3"><Link to="/auth?role=provider" className="btn-primary !py-2">Register as provider</Link></div>
              </div>
            </div>
          )}
          <div className="grid gap-4 sm:grid-cols-2">
            {providers.map((p) => (
              <div key={p.id} className="card">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h3 className="font-sans text-lg font-semibold text-slate-900">{p.business_name}</h3>
                    <p className="mt-1 text-sm text-slate-600">{p.city}</p>
                  </div>
                  <span className={`rounded-full px-2.5 py-1 text-xs font-medium ${p.is_online ? "bg-emerald-50 text-emerald-700" : "bg-slate-100 text-slate-600"}`}>
                    {p.is_online ? "Online" : "Offline"}
                  </span>
                </div>
                <p className="mt-3 text-sm text-slate-600 line-clamp-2">{p.description || "Verified laundry provider."}</p>
                <div className="mt-4 flex items-center justify-between text-sm">
                  <span className="text-slate-600">★ {p.rating_count > 0 ? p.rating_avg.toFixed(1) : "New"} <span className="text-slate-400">({p.rating_count})</span></span>
                  {p.is_online ? (
                    <Link to={`/book/${p.id}`} className="font-semibold text-brand-700 hover:text-brand-800">View & book</Link>
                  ) : (
                    <span className="font-semibold text-slate-400">Unavailable</span>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
