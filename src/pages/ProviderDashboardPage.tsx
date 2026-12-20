import { useEffect, useState } from "react";
import { useAuth } from "../contexts/AuthContext";
import type { ProviderProfile, ServiceItem } from "../types";
import {
  fetchMyProviderProfile,
  upsertMyProviderProfile,
  fetchMyServices,
  addProviderService,
  setProviderOnline,
} from "../lib/providers";
import { acceptProviderRequest, fetchMyProviderRequests, rejectProviderRequest } from "../lib/orders";

export function ProviderDashboardPage() {
  const { user } = useAuth();
  const [profile, setProfile] = useState<ProviderProfile | null>(null);
  const [services, setServices] = useState<ServiceItem[]>([]);
  const [requests, setRequests] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  // onboarding form
  const [businessName, setBusinessName] = useState("");
  const [description, setDescription] = useState("");
  const [addressLine, setAddressLine] = useState("");
  const [city, setCity] = useState("Ogbomoso");
  const [radius, setRadius] = useState(5);

  // service form
  const [svcName, setSvcName] = useState("");
  const [svcCategory, setSvcCategory] = useState("Washing");
  const [svcType, setSvcType] = useState<"per_item" | "per_kg" | "package">("per_item");
  const [svcPrice, setSvcPrice] = useState(0);
  const [svcTurnaround, setSvcTurnaround] = useState(24);

  const load = async () => {
    if (!user) return;
    setLoading(true);
    const { data } = await fetchMyProviderProfile(user.id);
    const p = (data as ProviderProfile) ?? null;
    setProfile(p);
    if (p) {
      setBusinessName(p.business_name);
      setDescription(p.description ?? "");
      setAddressLine(p.address_line);
      setCity(p.city);
      setRadius(Number(p.service_radius_km));
      const s = await fetchMyServices(p.id);
      setServices((s.data as ServiceItem[]) ?? []);
      const r = await fetchMyProviderRequests();
      setRequests((r.data as any[]) ?? []);
    }
    setLoading(false);
  };

  useEffect(() => { void load(); }, [user]);

  const saveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    setErr(null); setMsg(null);
    const { data, error } = await upsertMyProviderProfile({
      user_id: user.id,
      business_name: businessName,
      description,
      address_line: addressLine,
      city,
      service_radius_km: radius,
      accepts_pickup: true,
      accepts_delivery: true,
    });
    if (error) setErr(error.message);
    else { setProfile(data as ProviderProfile); setMsg("Business profile saved. Await admin approval before receiving orders."); }
  };

  const addService = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profile) return;
    setErr(null); setMsg(null);
    const { data, error } = await addProviderService({
      provider_id: profile.id,
      name: svcName,
      category: svcCategory,
      pricing_type: svcType,
      price: svcPrice,
      turnaround_hours: svcTurnaround,
    });
    if (error) setErr(error.message);
    else {
      setServices((prev) => [...prev, data as ServiceItem]);
      setSvcName(""); setSvcPrice(0);
      setMsg("Service added.");
    }
  };

  const toggleOnline = async () => {
    if (!profile) return;
    const { data, error } = await setProviderOnline(profile.id, !profile.is_online);
    if (error) setErr(error.message);
    else setProfile(data as ProviderProfile);
  };

  const acceptReq = async (id: string) => {
    setErr(null); setMsg(null);
    const { error } = await acceptProviderRequest(id);
    if (error) setErr(error.message);
    else { setMsg("Request accepted. Order assigned to you."); await load(); }
  };

  const rejectReq = async (id: string) => {
    setErr(null); setMsg(null);
    const { error } = await rejectProviderRequest(id);
    if (error) setErr(error.message);
    else { setMsg("Request rejected."); await load(); }
  };

  if (loading) return <div className="px-4 py-16 text-center text-slate-500">Loading...</div>;

  return (
    <div className="mx-auto max-w-6xl px-4 py-10">
      <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
        <div>
          <h1 className="text-3xl">Provider dashboard</h1>
          <p className="mt-2 text-slate-600">Manage your business, services, and incoming requests. Access is limited by Supabase RLS to your own data.</p>
        </div>
        {profile && (
          <div className="flex items-center gap-3">
            <span className={`rounded-full px-3 py-1 text-xs font-medium ${profile.status === "approved" ? "bg-emerald-50 text-emerald-700" : profile.status === "pending" ? "bg-amber-50 text-amber-700" : "bg-red-50 text-red-700"}`}>
              {profile.status}
            </span>
            <button onClick={() => void toggleOnline()} className={profile.is_online ? "btn-secondary" : "btn-primary"} disabled={profile.status !== "approved"}>
              {profile.is_online ? "Go offline" : "Go online"}
            </button>
          </div>
        )}
      </div>

      {err && <div className="mt-4 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">{err}</div>}
      {msg && <div className="mt-4 rounded-xl bg-emerald-50 px-4 py-3 text-sm text-emerald-700">{msg}</div>}

      <div className="mt-8 grid gap-6 lg:grid-cols-2">
        <div className="card">
          <h2 className="font-sans text-base font-semibold">Business profile</h2>
          <p className="mt-1 text-sm text-slate-600">Required before admin approval and matching.</p>
          <form onSubmit={saveProfile} className="mt-4 space-y-4">
            <div>
              <label className="label">Business name</label>
              <input className="input" value={businessName} onChange={(e) => setBusinessName(e.target.value)} required />
            </div>
            <div>
              <label className="label">Description</label>
              <textarea className="input min-h-24" value={description} onChange={(e) => setDescription(e.target.value)} />
            </div>
            <div>
              <label className="label">Address</label>
              <input className="input" value={addressLine} onChange={(e) => setAddressLine(e.target.value)} required />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="label">City</label>
                <input className="input" value={city} onChange={(e) => setCity(e.target.value)} required />
              </div>
              <div>
                <label className="label">Service radius (km)</label>
                <input className="input" type="number" min={1} value={radius} onChange={(e) => setRadius(Number(e.target.value))} />
              </div>
            </div>
            <button className="btn-primary" type="submit">Save profile</button>
          </form>
        </div>

        <div className="card">
          <h2 className="font-sans text-base font-semibold">Services & prices</h2>
          <p className="mt-1 text-sm text-slate-600">Set your own prices. Totals are calculated server-side at order time.</p>

          <div className="mt-4 space-y-3">
            {services.map((s) => (
              <div key={s.id} className="flex items-center justify-between rounded-xl border border-slate-100 px-4 py-3 text-sm">
                <div>
                  <div className="font-medium text-slate-900">{s.name} <span className="text-slate-400">({s.category})</span></div>
                  <div className="text-slate-500">{s.pricing_type.replace("_", " ")} · {s.turnaround_hours}h turnaround</div>
                </div>
                <div className="font-semibold text-slate-900">₦{Number(s.price).toLocaleString()}</div>
              </div>
            ))}
            {services.length === 0 && <div className="text-sm text-slate-500">No services yet.</div>}
          </div>

          <form onSubmit={addService} className="mt-5 space-y-3 border-t border-slate-100 pt-5">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="label">Service name</label>
                <input className="input" value={svcName} onChange={(e) => setSvcName(e.target.value)} placeholder="e.g. Shirt wash" required disabled={!profile} />
              </div>
              <div>
                <label className="label">Category</label>
                <select className="input" value={svcCategory} onChange={(e) => setSvcCategory(e.target.value)} disabled={!profile}>
                  {["Washing", "Ironing", "Dry cleaning", "Shoe cleaning", "Other"].map((c) => <option key={c}>{c}</option>)}
                </select>
              </div>
            </div>
            <div className="grid grid-cols-3 gap-3">
              <div>
                <label className="label">Pricing</label>
                <select className="input" value={svcType} onChange={(e) => setSvcType(e.target.value as any)} disabled={!profile}>
                  <option value="per_item">Per item</option>
                  <option value="per_kg">Per kg</option>
                  <option value="package">Package</option>
                </select>
              </div>
              <div>
                <label className="label">Price (₦)</label>
                <input className="input" type="number" min={0} value={svcPrice} onChange={(e) => setSvcPrice(Number(e.target.value))} disabled={!profile} />
              </div>
              <div>
                <label className="label">Turnaround (h)</label>
                <input className="input" type="number" min={1} value={svcTurnaround} onChange={(e) => setSvcTurnaround(Number(e.target.value))} disabled={!profile} />
              </div>
            </div>
            <button className="btn-secondary" type="submit" disabled={!profile}>Add service</button>
            {!profile && <p className="text-xs text-slate-500">Save your business profile first.</p>}
          </form>
        </div>
      </div>

      <div className="mt-6 card">
        <h2 className="font-sans text-base font-semibold">Incoming requests</h2>
        <p className="mt-1 text-sm text-slate-600">Accept is transactional (first valid accept wins). Full customer address is only exposed after assignment per policy.</p>
        <div className="mt-4 space-y-3">
          {requests.length === 0 && <div className="rounded-xl border border-dashed border-slate-200 p-6 text-sm text-slate-500">No pending requests.</div>}
          {requests.map((r) => (
            <div key={r.id} className="flex flex-col gap-3 rounded-xl border border-slate-100 p-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="text-sm">
                <div className="font-medium text-slate-900">Order request</div>
                <div className="text-slate-500">Order: {r.order_id} · Expires: {new Date(r.expires_at).toLocaleString()}</div>
              </div>
              <div className="flex gap-2">
                <button className="btn-primary !py-2" onClick={() => void acceptReq(r.id)}>Accept</button>
                <button className="btn-secondary !py-2" onClick={() => void rejectReq(r.id)}>Reject</button>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
