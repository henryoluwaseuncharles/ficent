import { supabase } from "./supabase";

export async function fetchProviderWithServices(providerId: string) {
  const provider = await supabase.from("provider_profiles").select("*").eq("id", providerId).single();
  const services = await supabase
    .from("provider_services")
    .select("*")
    .eq("provider_id", providerId)
    .eq("is_active", true)
    .order("category", { ascending: true });
  return { provider, services };
}

export async function createOrderWithItems(input: {
  providerId: string;
  pickupAddressId: string;
  deliveryAddressId: string;
  pickupSchedule: string | null;
  paymentMethod: "online" | "cash_on_delivery";
  notes: string;
  items: Array<{ service_id: string; quantity: number }>;
}) {
  return supabase.rpc("create_order_with_items", {
    p_provider_id: input.providerId,
    p_pickup_address_id: input.pickupAddressId,
    p_delivery_address_id: input.deliveryAddressId,
    p_pickup_schedule: input.pickupSchedule,
    p_payment_method: input.paymentMethod,
    p_notes: input.notes || null,
    p_items: input.items,
  });
}
