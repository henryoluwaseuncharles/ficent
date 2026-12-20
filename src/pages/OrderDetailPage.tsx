import { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import { fetchOrderById, fetchOrderHistory, subscribeToOrder, transitionOrderStatus } from "../lib/orders";
import { ORDER_STATUS_LABELS, type Order, type OrderStatus } from "../types";
import { useAuth } from "../contexts/AuthContext";

const TIMELINE: OrderStatus[] = [
  "searching_provider",
  "provider_assigned",
  "pickup_scheduled",
  "clothes_collected",
  "received_at_facility",
  "washing",
  "drying",
  "ironing",
  "quality_inspection",
  "ready_for_delivery",
  "out_for_delivery",
  "delivered",
  "completed",
];

export function OrderDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { profile } = useAuth();
  const [order, setOrder] = useState<Order | null>(null);
  const [history, setHistory] = useState<any[]>([]);
  const [err, setErr] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);

  const load = async () => {
    if (!id) return;
    const { data, error } = await fetchOrderById(id);
    if (error) setErr(error.message);
    else setOrder(data as Order);
    const h = await fetchOrderHistory(id);
    setHistory((h.data as any[]) ?? []);
  };

  useEffect(() => { void load(); }, [id]);
  useEffect(() => {
    if (!id) return;
    return subscribeToOrder(id, (next) => setOrder(next));
  }, [id]);

  const doTransition = async (toStatus: OrderStatus) => {
    if (!id) return;
    setErr(null); setMsg(null);
    const { error } = await transitionOrderStatus(id, toStatus);
    if (error) setErr(error.message);
    else { setMsg(`Status updated to ${ORDER_STATUS_LABELS[toStatus]}.`); await load(); }
  };

  if (!order) return <div className="px-4 py-16 text-center text-slate-500">{err || "Loading order..."}</div>;

  const currentIndex = TIMELINE.indexOf(order.status);
  const isProvider = profile?.role === "provider";
  const isCustomer = profile?.role === "customer";

  return (
    <div className="mx-auto max-w-4xl px-4 py-10">
      <p className="text-sm text-slate-500">Order</p>
      <h1 className="mt-1 text-3xl">{order.order_number}</h1>
      <p className="mt-2 text-slate-600">Status: <span className="font-medium text-slate-900">{ORDER_STATUS_LABELS[order.status]}</span></p>

      {err && <div className="mt-4 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">{err}</div>}
      {msg && <div className="mt-4 rounded-xl bg-emerald-50 px-4 py-3 text-sm text-emerald-700">{msg}</div>}

      <div className="mt-8 grid gap-6 md:grid-cols-2">
        <div className="card">
          <h2 className="font-sans text-base font-semibold">Progress</h2>
          <ol className="mt-4 space-y-3">
            {TIMELINE.map((s, i) => {
              const done = currentIndex >= 0 && i <= currentIndex;
              const active = s === order.status;
              return (
                <li key={s} className="flex items-center gap-3 text-sm">
                  <span className={`flex h-6 w-6 items-center justify-center rounded-full text-[11px] ${done ? "bg-brand-700 text-white" : "bg-slate-100 text-slate-400"} ${active ? "ring-2 ring-brand-200" : ""}`}>
                    {done ? "✓" : i + 1}
                  </span>
                  <span className={done ? "text-slate-900" : "text-slate-500"}>{ORDER_STATUS_LABELS[s]}</span>
                </li>
              );
            })}
          </ol>
        </div>

        <div className="space-y-6">
          <div className="card">
            <h2 className="font-sans text-base font-semibold">Order summary</h2>
            <dl className="mt-4 space-y-2 text-sm">
              <div className="flex justify-between"><dt className="text-slate-500">Subtotal</dt><dd>₦{Number(order.subtotal).toLocaleString()}</dd></div>
              <div className="flex justify-between"><dt className="text-slate-500">Delivery fee</dt><dd>₦{Number(order.delivery_fee).toLocaleString()}</dd></div>
              <div className="flex justify-between"><dt className="text-slate-500">Discount</dt><dd>-₦{Number(order.discount).toLocaleString()}</dd></div>
              <div className="flex justify-between border-t border-slate-100 pt-2 font-semibold"><dt>Total</dt><dd>₦{Number(order.total).toLocaleString()}</dd></div>
              <div className="flex justify-between"><dt className="text-slate-500">Payment</dt><dd>{order.payment_method.replaceAll("_", " ")} / {order.payment_status}</dd></div>
            </dl>
          </div>

          <div className="card">
            <h2 className="font-sans text-base font-semibold">Actions</h2>
            <p className="mt-1 text-xs text-slate-500">Actions are validated server-side by Supabase RPC (state machine).</p>
            <div className="mt-4 flex flex-wrap gap-2">
              {isProvider && order.status === "provider_assigned" && <button className="btn-secondary !py-2" onClick={() => void doTransition("pickup_scheduled")}>Mark pickup scheduled</button>}
              {isProvider && order.status === "pickup_scheduled" && <button className="btn-secondary !py-2" onClick={() => void doTransition("clothes_collected")}>Clothes collected</button>}
              {isProvider && order.status === "clothes_collected" && <button className="btn-secondary !py-2" onClick={() => void doTransition("received_at_facility")}>Received at facility</button>}
              {isProvider && order.status === "received_at_facility" && <button className="btn-secondary !py-2" onClick={() => void doTransition("washing")}>Start washing</button>}
              {isProvider && order.status === "washing" && <button className="btn-secondary !py-2" onClick={() => void doTransition("drying")}>Drying</button>}
              {isProvider && (order.status === "drying" || order.status === "washing") && <button className="btn-secondary !py-2" onClick={() => void doTransition("ironing")}>Ironing</button>}
              {isProvider && ["ironing","drying","washing"].includes(order.status) && <button className="btn-secondary !py-2" onClick={() => void doTransition("quality_inspection")}>Quality check</button>}
              {isProvider && ["quality_inspection","ironing"].includes(order.status) && <button className="btn-secondary !py-2" onClick={() => void doTransition("ready_for_delivery")}>Ready for delivery</button>}
              {isProvider && order.status === "ready_for_delivery" && <button className="btn-secondary !py-2" onClick={() => void doTransition("out_for_delivery")}>Out for delivery</button>}
              {isProvider && order.status === "out_for_delivery" && <button className="btn-secondary !py-2" onClick={() => void doTransition("delivered")}>Mark delivered</button>}
              {isCustomer && order.status === "delivered" && <button className="btn-primary !py-2" onClick={() => void doTransition("completed")}>Confirm completed</button>}
              {isCustomer && !["completed","cancelled","refunded","refund_pending"].includes(order.status) && <button className="btn-secondary !py-2" onClick={() => void doTransition("cancelled")}>Cancel</button>}
              {(isCustomer || isProvider) && !["completed","cancelled","refunded","refund_pending","disputed"].includes(order.status) && <button className="btn-secondary !py-2" onClick={() => void doTransition("disputed")}>Open dispute</button>}
            </div>
          </div>
        </div>
      </div>

      <div className="mt-6 card">
        <h2 className="font-sans text-base font-semibold">Status history</h2>
        <div className="mt-4 space-y-3">
          {history.length === 0 && <p className="text-sm text-slate-500">No history yet.</p>}
          {history.map((h) => (
            <div key={h.id} className="flex items-start justify-between gap-4 border-b border-slate-50 pb-3 text-sm last:border-0">
              <div>
                <div className="font-medium text-slate-800">{ORDER_STATUS_LABELS[h.to_status as OrderStatus] || h.to_status}</div>
                <div className="text-slate-500">{h.actor_role || "system"}{h.note ? ` · ${h.note}` : ""}</div>
              </div>
              <div className="text-slate-400">{new Date(h.created_at).toLocaleString()}</div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
