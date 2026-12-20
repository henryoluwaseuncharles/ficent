import { useEffect, useState } from "react";
import { useAuth } from "../contexts/AuthContext";
import { adminSetProviderStatus, fetchAllOrdersForAdmin, fetchAuditLogs, fetchProvidersForAdmin } from "../lib/admin";
import type { Order, ProviderProfile } from "../types";
import { ORDER_STATUS_LABELS } from "../types";
import { Link } from "react-router-dom";

export function AdminDashboardPage() {
  const { profile } = useAuth();
  const isAdmin = profile?.role === "admin";
  const [providers, setProviders] = useState<ProviderProfile[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [logs, setLogs] = useState<any[]>([]);
  const [err, setErr] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);

  const load = async () => {
    const [p, o, a] = await Promise.all([fetchProvidersForAdmin(), fetchAllOrdersForAdmin(), isAdmin ? fetchAuditLogs() : Promise.resolve({ data: [] as any[] })]);
    if (p.data) setProviders(p.data as ProviderProfile[]);
    if (o.data) setOrders(o.data as Order[]);
    if ((a as any).data) setLogs((a as any).data as any[]);
  };

  useEffect(() => { void load(); }, [isAdmin]);

  const setStatus = async (id: string, status: "approved" | "rejected" | "suspended") => {
    setErr(null); setMsg(null);
    const { error } = await adminSetProviderStatus(id, status);
    if (error) setErr(error.message);
    else { setMsg(`Provider ${status}.`); await load(); }
  };

  const pending = providers.filter((p) => p.status === "pending").length;
  const openOrders = orders.filter((o) => !["completed", "cancelled", "refunded"].includes(o.status)).length;
  const disputed = orders.filter((o) => ["disputed", "refund_pending"].includes(o.status)).length;
  const revenue = orders.filter((o) => o.payment_status === "paid").reduce((s, o) => s + Number(o.total || 0), 0);

  return (
    <div className="mx-auto max-w-6xl px-4 py-10">
      <h1 className="text-3xl">{isAdmin ? "Admin overview" : "Support workspace"}</h1>
      <p className="mt-2 text-slate-600">
        {isAdmin
          ? "Manage providers, orders, disputes, and settings. Actions are enforced by Supabase RPC/RLS and audit-logged."
          : "View assigned work and orders. Admin-only actions are restricted by backend policies."}
      </p>

      {err && <div className="mt-4 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">{err}</div>}
      {msg && <div className="mt-4 rounded-xl bg-emerald-50 px-4 py-3 text-sm text-emerald-700">{msg}</div>}

      <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[
          { label: "Pending providers", value: String(pending) },
          { label: "Open orders", value: String(openOrders) },
          { label: "Disputes/refunds", value: String(disputed) },
          { label: "Revenue (paid)", value: `₦${revenue.toLocaleString()}` },
        ].map((stat) => (
          <div key={stat.label} className="card">
            <div className="text-sm text-slate-500">{stat.label}</div>
            <div className="mt-2 text-2xl font-semibold text-slate-900">{stat.value}</div>
          </div>
        ))}
      </div>

      <div className="mt-6 card">
        <h2 className="font-sans text-base font-semibold">Providers</h2>
        <div className="mt-4 overflow-x-auto">
          <table className="w-full text-sm">
            <thead><tr className="border-b border-slate-100 text-left text-slate-500"><th className="py-2 pr-4">Business</th><th className="py-2 pr-4">City</th><th className="py-2 pr-4">Status</th><th className="py-2">Actions</th></tr></thead>
            <tbody>
              {providers.map((p) => (
                <tr key={p.id} className="border-b border-slate-50">
                  <td className="py-3 pr-4 font-medium text-slate-900">{p.business_name}</td>
                  <td className="py-3 pr-4 text-slate-600">{p.city}</td>
                  <td className="py-3 pr-4"><span className="rounded-full bg-slate-100 px-2 py-1 text-xs">{p.status}</span></td>
                  <td className="py-3">
                    {isAdmin ? (
                      <div className="flex gap-2">
                        <button className="text-brand-700 font-medium" onClick={() => void setStatus(p.id, "approved")}>Approve</button>
                        <button className="text-amber-700 font-medium" onClick={() => void setStatus(p.id, "rejected")}>Reject</button>
                        <button className="text-red-700 font-medium" onClick={() => void setStatus(p.id, "suspended")}>Suspend</button>
                      </div>
                    ) : <span className="text-slate-400">Admin only</span>}
                  </td>
                </tr>
              ))}
              {providers.length === 0 && <tr><td className="py-4 text-slate-500" colSpan={4}>No providers yet.</td></tr>}
            </tbody>
          </table>
        </div>
      </div>

      <div className="mt-6 card">
        <h2 className="font-sans text-base font-semibold">Recent orders</h2>
        <div className="mt-4 divide-y divide-slate-100">
          {orders.slice(0, 20).map((o) => (
            <Link key={o.id} to={`/orders/${o.id}`} className="flex items-center justify-between py-3 text-sm">
              <div>
                <div className="font-medium text-slate-900">{o.order_number}</div>
                <div className="text-slate-500">{new Date(o.created_at).toLocaleString()}</div>
              </div>
              <div className="text-right">
                <div className="text-slate-900">₦{Number(o.total).toLocaleString()}</div>
                <div className="text-xs text-slate-500">{ORDER_STATUS_LABELS[o.status]}</div>
              </div>
            </Link>
          ))}
          {orders.length === 0 && <p className="py-4 text-sm text-slate-500">No orders yet.</p>}
        </div>
      </div>

      {isAdmin && (
        <div className="mt-6 card">
          <h2 className="font-sans text-base font-semibold">Audit log</h2>
          <div className="mt-4 space-y-3">
            {logs.map((l) => (
              <div key={l.id} className="border-b border-slate-50 pb-3 text-sm">
                <div className="font-medium text-slate-800">{l.action}</div>
                <div className="text-slate-500">{l.target_type} {l.target_id} · {new Date(l.created_at).toLocaleString()}</div>
              </div>
            ))}
            {logs.length === 0 && <p className="text-sm text-slate-500">No audit entries yet.</p>}
          </div>
        </div>
      )}
    </div>
  );
}
