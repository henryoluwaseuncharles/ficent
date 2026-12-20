import { supabase } from "./supabase";

export async function fetchMyAddresses() {
  return supabase.from("addresses").select("*").order("is_default", { ascending: false }).order("created_at", { ascending: false });
}

export async function createAddress(input: {
  user_id: string;
  label: string;
  line1: string;
  line2?: string | null;
  city: string;
  state: string;
  is_default?: boolean;
}) {
  return supabase.from("addresses").insert(input).select().single();
}
