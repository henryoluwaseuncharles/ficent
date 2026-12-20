import { supabase } from "./supabase";
import type { Order, OrderStatus } from "../types";

export async function fetchMyOrders() {
  return supabase
    .from("orders")
    .select("*")
    .order("created_at", { ascending: false });
}

export async function fetchOrderById(orderId: string) {
  return supabase.from("orders").select("*").eq("id", orderId).single();
}

export async function fetchOrderHistory(orderId: string) {
  return supabase
    .from("order_status_history")
    .select("*")
    .eq("order_id", orderId)
    .order("created_at", { ascending: true });
}

export async function transitionOrderStatus(orderId: string, toStatus: OrderStatus, note?: string) {
  return supabase.rpc("transition_order_status", {
    p_order_id: orderId,
    p_to_status: toStatus,
    p_note: note ?? null,
  });
}

export async function acceptProviderRequest(requestId: string) {
  return supabase.rpc("accept_provider_request", { p_request_id: requestId });
}

export async function rejectProviderRequest(requestId: string) {
  return supabase.rpc("reject_provider_request", { p_request_id: requestId });
}

export async function fetchMyProviderRequests() {
  return supabase
    .from("provider_requests")
    .select("*, orders(*)")
    .eq("status", "pending")
    .order("created_at", { ascending: false });
}

export function subscribeToOrder(orderId: string, onChange: (order: Order) => void) {
  const channel = supabase
    .channel(`order-${orderId}`)
    .on(
      "postgres_changes",
      { event: "UPDATE", schema: "public", table: "orders", filter: `id=eq.${orderId}` },
      (payload) => onChange(payload.new as Order)
    )
    .subscribe();
  return () => {
    void supabase.removeChannel(channel);
  };
}
