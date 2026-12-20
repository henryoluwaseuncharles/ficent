import { supabase } from "./supabase";

export async function fetchProvidersForAdmin() {
  return supabase.from("provider_profiles").select("*").order("created_at", { ascending: false });
}

export async function fetchAllOrdersForAdmin() {
  return supabase.from("orders").select("*").order("created_at", { ascending: false }).limit(100);
}

export async function fetchAuditLogs() {
  return supabase.from("admin_audit_logs").select("*").order("created_at", { ascending: false }).limit(100);
}

export async function adminSetProviderStatus(providerId: string, status: "pending" | "approved" | "rejected" | "suspended", reason?: string) {
  return supabase.rpc("admin_set_provider_status", {
    p_provider_id: providerId,
    p_status: status,
    p_reason: reason ?? null,
  });
}

export async function adminSetUserSuspended(userId: string, suspended: boolean, reason?: string) {
  return supabase.rpc("admin_set_user_suspended", {
    p_user_id: userId,
    p_suspended: suspended,
    p_reason: reason ?? null,
  });
}
