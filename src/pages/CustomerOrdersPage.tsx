import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { fetchMyOrders } from "../lib/orders";
import { ORDER_STATUS_LABELS, type Order } from "../types";

export function CustomerOrdersPage() {
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const load = async () => {
      const { data } = await fetchMyOrders();
      setOrders((data as Order[]) ?? []);
      setLoading(false);
    };
    void load();
  }, []);

  return (
    <div className="mx-auto max-w-6xl px-4 py-10">
      <div className="flex items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl">My orders</h1>
          <p className="mt-2 text-slate-600">Track pickups, processing, and delivery in real time.</p>
        </div>
        <Link to="/find-laundry" className="btn-primary">New booking</Link>
      </div>

      <div className="mt-8 grid gap-4 lg:grid-cols-3">
        <div className="card lg:col-span-2">
          <h2 className="font-sans text-base font-semibold">Recent orders</h2>
          {loading && <p className="mt-4 text-sm text-slate-500">Loading...</p>}
          {!loading && orders.length === 0 && (
            <div className="mt-6 rounded-xl border border-dashed border-slate-200 p-8 text-center">
              <p className="font-medium text-slate-800">No orders yet</p>
              <p className="mt-2 text-sm text-slate-600">When you place an order, you’ll see its status timeline here (powered by Supabase Realtime).</p>
              <Link to="/find-laundry" className="btn-primary mt-5 inline-flex">Find laundry</Link>
            </div>
          )}
          <div className="mt-4 divide-y divide-slate-100">
            {orders.map((o) => (
              <Link key={o.id} to={`/orders/${o.id}`} className="flex items-center justify-between gap-4 py-4 hover:bg-slate-50/60 -mx-2 px-2 rounded-lg">
                <div>
                  <div className="font-medium text-slate-900">{o.order_number}</div>
                  <div className="mt-1 text-sm text-slate-500">{new Date(o.created_at).toLocaleString()} · {o.payment_method.replaceAll("_", " ")}</div>
                </div>
                <div className="text-right">
                  <div className="text-sm font-semibold text-slate-900">₦{Number(o.total).toLocaleString()}</div>
                  <div className="mt-1 text-xs text-brand-700">{ORDER_STATUS_LABELS[o.status]}</div>
                </div>
              </Link>
            ))}
          </div>
        </div>

        <div className="card">
          <h2 className="font-sans text-base font-semibold">Order status guide</h2>
          <ul className="mt-4 space-y-2 text-sm text-slate-600">
            {(["searching_provider", "provider_assigned", "clothes_collected", "washing", "ready_for_delivery", "delivered", "completed"] as const).map((s) => (
              <li key={s} className="flex items-center gap-2">
                <span className="h-1.5 w-1.5 rounded-full bg-brand-500" />
                {ORDER_STATUS_LABELS[s]}
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}
