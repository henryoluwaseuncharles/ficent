// Supabase Edge Function: Paystack webhook (Phase 2)
// Deploy with: supabase functions deploy paystack-webhook
// Set secrets: PAYSTACK_SECRET_KEY, SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY
// Verify Paystack signature (HMAC SHA512) and process idempotently.

import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "content-type, x-paystack-signature",
};

function toHex(buffer: ArrayBuffer) {
  return Array.from(new Uint8Array(buffer)).map((b) => b.toString(16).padStart(2, "0")).join("");
}

async function verifySignature(rawBody: string, signature: string, secret: string) {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey("raw", enc.encode(secret), { name: "HMAC", hash: "SHA-512" }, false, ["sign"]);
  const sig = await crypto.subtle.sign("HMAC", key, enc.encode(rawBody));
  return toHex(sig) === signature;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return new Response("Method not allowed", { status: 405 });

  const secret = Deno.env.get("PAYSTACK_SECRET_KEY");
  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const serviceRole = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!secret || !supabaseUrl || !serviceRole) {
    return new Response("Server misconfigured", { status: 500 });
  }

  const signature = req.headers.get("x-paystack-signature") || "";
  const rawBody = await req.text();
  const valid = await verifySignature(rawBody, signature, secret);
  if (!valid) return new Response("Invalid signature", { status: 401 });

  const event = JSON.parse(rawBody);
  const supabase = createClient(supabaseUrl, serviceRole);

  // Idempotency: record/reference check should be done in DB (unique payment reference).
  if (event.event === "charge.success") {
    const reference = event.data?.reference;
    const metadata = event.data?.metadata || {};
    const orderId = metadata.order_id;

    if (orderId && reference) {
      // Mark payment as paid (server-side only). Use unique reference to prevent duplicates.
      await supabase.from("payments").upsert({
        order_id: orderId,
        provider_reference: reference,
        status: "paid",
        amount: (event.data.amount || 0) / 100,
        raw: event,
      }, { onConflict: "provider_reference" });

      await supabase.from("orders").update({ payment_status: "paid", status: "searching_provider" }).eq("id", orderId).eq("payment_status", "unpaid");
      // TODO: dispatch provider request after verified payment.
    }
  }

  return new Response(JSON.stringify({ received: true }), { headers: { ...corsHeaders, "Content-Type": "application/json" } });
});
