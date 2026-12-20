import { supabase } from "./supabase";

export async function fetchMyProviderProfile(userId: string) {
  return supabase.from("provider_profiles").select("*").eq("user_id", userId).maybeSingle();
}

export async function upsertMyProviderProfile(input: {
  user_id: string;
  business_name: string;
  description?: string;
  address_line: string;
  city: string;
  service_radius_km: number;
  accepts_pickup: boolean;
  accepts_delivery: boolean;
}) {
  return supabase.from("provider_profiles").upsert(input, { onConflict: "user_id" }).select().single();
}

export async function fetchMyServices(providerId: string) {
  return supabase.from("provider_services").select("*").eq("provider_id", providerId).order("created_at", { ascending: true });
}

export async function addProviderService(input: {
  provider_id: string;
  name: string;
  category: string;
  pricing_type: "per_item" | "per_kg" | "package";
  price: number;
  turnaround_hours: number;
}) {
  return supabase.from("provider_services").insert({ ...input, is_active: true }).select().single();
}

export async function setProviderOnline(providerId: string, isOnline: boolean) {
  return supabase.from("provider_profiles").update({ is_online: isOnline }).eq("id", providerId).select().single();
}
