import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { useAuth } from "../contexts/AuthContext";
import { fetchMyAddresses, createAddress } from "../lib/addresses";
import { createOrderWithItems, fetchProviderWithServices } from "../lib/booking";
import type { Address, ProviderProfile, ServiceItem } from "../types";

export function BookingPage() {
  const { providerId } = useParams<{ providerId: string }>();
  const { user } = useAuth();
  const navigate = useNavigate();
  const [provider, setProvider] = useState<ProviderProfile | null>(null);
  const [services, setServices] = useState<ServiceItem[]>([]);
  const [addresses, setAddresses] = useState<Address[]>([]);
  const [qty, setQty] = useState<Record<string, number>>({});
  const [pickupAddressId, setPickupAddressId] = useState("");
  const [deliveryAddressId, setDeliveryAddressId] = useState("");
  const [schedule, setSchedule] = useState("");
  const [paymentMethod, setPaymentMethod] = useState<"online" | "cash_on_delivery">("cash_on_delivery");
  const [notes, setNotes] = useState("");
  const [err, setErr] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  // new address form
  const [addrLabel, setAddrLabel] = useState("Home");
  const [addrLine1, setAddrLine1] = useState("");
  const [addrCity, setAddrCity] = useState("Ogbomoso");

  const load = async () => {
    if (!providerId) return;
    const { provider: p, services: s } = await fetchProviderWithServices(providerId);
    if (p.data) setProvider(p.data as ProviderProfile);
    setServices((s.data as ServiceItem[]) ?? []);
    if (user) {
      const a = await fetchMyAddresses();
      const list = (a.data as Address[]) ?? [];
      setAddresses(list);
      const def = list.find((x) => x.is_default) || list[0];
      if (def) { setPickupAddressId(def.id); setDeliveryAddressId(def.id); }
    }
  };

  useEffect(() => { void load(); }, [providerId, user]);

  const selectedItems = useMemo(
    () => services.filter((s) => (qty[s.id] || 0) > 0).map((s) => ({ service_id: s.id, quantity: qty[s.id], service: s })),
    [services, qty]
  );

  const subtotal = selectedItems.reduce((sum, it) => sum + Number(it.service.price) * it.quantity, 0);
  const commissionRate = 0.2; // display estimate only; server computes actual
  const commission = Math.round(subtotal * commissionRate);
  const total = subtotal; // delivery/discount configurable later

  const addAddress = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    setErr(null);
    const { data, error } = await createAddress({
      user_id: user.id,
      label: addrLabel,
      line1: addrLine1,
      city: addrCity,
      state: "Oyo",
      is_default: addresses.length === 0,
    });
    if (error) setErr(error.message);
    else if (data) {
      const next = [data as Address, ...addresses];
      setAddresses(next);
      setPickupAddressId((v) => v || (data as Address).id);
      setDeliveryAddressId((v) => v || (data as Address).id);
      setAddrLine1("");
      setMsg("Address saved.");
    }
  };

  const placeOrder = async () => {
    if (!user || !providerId) return;
    setErr(null); setMsg(null);
    if (selectedItems.length === 0) { setErr("Select at least one service."); return; }
    if (!pickupAddressId || !deliveryAddressId) { setErr("Select pickup and delivery addresses."); return; }
    setSubmitting(true);
    const { data, error } = await createOrderWithItems({
      providerId,
      pickupAddressId,
      deliveryAddressId,
      pickupSchedule: schedule ? new Date(schedule).toISOString() : null,
      paymentMethod,
      notes,
      items: selectedItems.map((i) => ({ service_id: i.service_id, quantity: i.quantity })),
    });
    setSubmitting(false);
    if (error) { setErr(error.message); return; }
    const order = data as any;
    navigate(`/orders/${order.id}`);
  };

  return (
    <div className="mx-auto max-w-6xl px-4 py-10">
      <Link to="/find-laundry" className="text-sm text-brand-700 hover:underline">&larr; Back to providers</Link>
      <h1 className="mt-3 text-3xl">Book laundry service</h1>
      <p className="mt-2 text-slate-600">
        {provider ? `Booking with ${provider.business_name}` : "Loading provider..."}.
        {" "}Totals shown are estimates; final totals are calculated server-side by Supabase.
      </p>

      {err && <div className="mt-4 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">{err}</div>}
      {msg && <div className="mt-4 rounded-xl bg-emerald-50 px-4 py-3 text-sm text-emerald-700">{msg}</div>}

      <div className="mt-8 grid gap-6 lg:grid-cols-[1fr_360px]">
        <div className="space-y-6">
          <div className="card">
            <h2 className="font-sans text-base font-semibold">1. Select services</h2>
            <div className="mt-4 space-y-3">
              {services.length === 0 && <p className="text-sm text-slate-500">No active services listed by this provider yet.</p>}
              {services.map((s) => (
                <div key={s.id} className="flex items-center justify-between gap-4 rounded-xl border border-slate-100 p-4">
                  <div>
                    <div className="font-medium text-slate-900">{s.name}</div>
                    <div className="text-sm text-slate-500">{s.category} · {s.pricing_type.replace("_", " ")} · {s.turnaround_hours}h</div>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="text-sm font-semibold">₦{Number(s.price).toLocaleString()}</span>
                    <input
                      type="number" min={0} className="input !w-20"
                      value={qty[s.id] || 0}
                      onChange={(e) => setQty((prev) => ({ ...prev, [s.id]: Math.max(0, Number(e.target.value)) }))}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="card">
            <h2 className="font-sans text-base font-semibold">2. Pickup & delivery address</h2>
            <div className="mt-4 grid gap-4 md:grid-cols-2">
              <div>
                <label className="label">Pickup address</label>
                <select className="input" value={pickupAddressId} onChange={(e) => setPickupAddressId(e.target.value)}>
                  <option value="">Select address</option>
                  {addresses.map((a) => <option key={a.id} value={a.id}>{a.label}: {a.line1}, {a.city}</option>)}
                </select>
              </div>
              <div>
                <label className="label">Delivery address</label>
                <select className="input" value={deliveryAddressId} onChange={(e) => setDeliveryAddressId(e.target.value)}>
                  <option value="">Select address</option>
                  {addresses.map((a) => <option key={a.id} value={a.id}>{a.label}: {a.line1}, {a.city}</option>)}
                </select>
              </div>
            </div>

            <form onSubmit={addAddress} className="mt-5 border-t border-slate-100 pt-5">
              <p className="text-sm font-medium text-slate-800">Add new address</p>
              <div className="mt-3 grid gap-3 md:grid-cols-3">
                <input className="input" placeholder="Label (Home/Work)" value={addrLabel} onChange={(e) => setAddrLabel(e.target.value)} />
                <input className="input md:col-span-2" placeholder="Address line" value={addrLine1} onChange={(e) => setAddrLine1(e.target.value)} required />
              </div>
              <div className="mt-3 grid gap-3 md:grid-cols-3">
                <input className="input" placeholder="City" value={addrCity} onChange={(e) => setAddrCity(e.target.value)} />
                <div className="md:col-span-2"><button className="btn-secondary" type="submit">Save address</button></div>
              </div>
            </form>
          </div>

          <div className="card">
            <h2 className="font-sans text-base font-semibold">3. Schedule & payment</h2>
            <div className="mt-4 grid gap-4 md:grid-cols-2">
              <div>
                <label className="label">Pickup time (optional)</label>
                <input className="input" type="datetime-local" value={schedule} onChange={(e) => setSchedule(e.target.value)} />
              </div>
              <div>
                <label className="label">Payment method</label>
                <select className="input" value={paymentMethod} onChange={(e) => setPaymentMethod(e.target.value as any)}>
                  <option value="cash_on_delivery">Cash on delivery (MVP)</option>
                  <option value="online">Online payment (Paystack - Phase 2)</option>
                </select>
              </div>
            </div>
            <div className="mt-4">
              <label className="label">Notes for provider</label>
              <textarea className="input min-h-24" value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Gate code, delicate items, etc." />
            </div>
          </div>
        </div>

        <div className="card h-fit">
          <h2 className="font-sans text-base font-semibold">Order summary</h2>
          <div className="mt-4 space-y-3 text-sm">
            {selectedItems.length === 0 && <p className="text-slate-500">No services selected.</p>}
            {selectedItems.map((it) => (
              <div key={it.service_id} className="flex justify-between">
                <span className="text-slate-600">{it.service.name} x {it.quantity}</span>
                <span>₦{(Number(it.service.price) * it.quantity).toLocaleString()}</span>
              </div>
            ))}
            <div className="border-t border-slate-100 pt-3 flex justify-between"><span className="text-slate-500">Subtotal (estimate)</span><span>₦{subtotal.toLocaleString()}</span></div>
            <div className="flex justify-between"><span className="text-slate-500">Platform commission (est.)</span><span>₦{commission.toLocaleString()}</span></div>
            <div className="flex justify-between font-semibold text-slate-900 border-t border-slate-100 pt-3"><span>Total (est.)</span><span>₦{total.toLocaleString()}</span></div>
          </div>
          <p className="mt-4 text-xs text-slate-500">Server computes final totals/commission. Online payment is marked paid only after server-side Paystack verification (Phase 2).</p>
          <button className="btn-primary mt-5 w-full" onClick={() => void placeOrder()} disabled={submitting || !provider || provider.status !== "approved" || !provider.is_online}>
            {submitting ? "Placing order..." : "Place order"}
          </button>
          {provider && (!provider.is_online || provider.status !== "approved") && (
            <p className="mt-2 text-xs text-amber-700">This provider is not currently available for new orders.</p>
          )}
        </div>
      </div>
    </div>
  );
}
