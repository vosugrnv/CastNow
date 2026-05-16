/** Xác nhận nạp PayOS: đọc tiền từ PayOS + bảng payos_topup_sessions, cộng ví (idempotent theo external_ref). */
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.2";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

async function fetchPayOs(orderCode: number, cid: string, apiKey: string) {
  const url = `https://api-merchant.payos.vn/v2/payment-requests/${orderCode}`;
  const res = await fetch(url, { headers: { "x-client-id": cid, "x-api-key": apiKey } });
  const json = (await res.json()) as Record<string, unknown>;
  if (!res.ok || json.code !== "00") {
    return { ok: false as const, desc: typeof json.desc === "string" ? json.desc : res.statusText };
  }
  return { ok: true as const, data: json.data as Record<string, unknown> };
}

function isPaid(data: Record<string, unknown>): boolean {
  if (data.status === "CANCELLED") return false;
  const amt = Number(data.amount);
  const paid = Number(data.amountPaid);
  return Number.isFinite(amt) && amt > 0 && Number.isFinite(paid) && paid >= amt;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: cors });
  }

  try {
    const body = req.method === "POST" ? await req.json().catch(() => ({})) : {};
    const raw = (body as { orderCode?: number }).orderCode;
    const orderCode = typeof raw === "number" ? raw : typeof raw === "string" ? parseInt(raw, 10) : NaN;
    if (!Number.isFinite(orderCode)) {
      return new Response(JSON.stringify({ ok: false, error: "orderCode_required" }), {
        headers: { ...cors, "Content-Type": "application/json" },
        status: 400,
      });
    }

    const payosClient = Deno.env.get("PAYOS_CLIENT_ID") ?? "";
    const payosKey = Deno.env.get("PAYOS_API_KEY") ?? "";

    const supabaseUrl = Deno.env.get("SUPABASE_URL") ?? "";
    const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
    if (!payosClient || !payosKey || !supabaseUrl || !serviceKey) {
      return new Response(JSON.stringify({ ok: false, error: "server_misconfigured" }), {
        headers: { ...cors, "Content-Type": "application/json" },
        status: 500,
      });
    }

    const pr = await fetchPayOs(orderCode, payosClient, payosKey);
    if (!pr.ok || !pr.data || !isPaid(pr.data)) {
      return new Response(JSON.stringify({ ok: false, error: "not_paid_or_pending", detail: !pr.ok ? pr.desc : null }), {
        headers: { ...cors, "Content-Type": "application/json" },
        status: 200,
      });
    }

    const admin = createClient(supabaseUrl, serviceKey, { auth: { persistSession: false } });

    const { data: sess, error: seErr } = await admin
      .from("payos_topup_sessions")
      .select("user_id, amount")
      .eq("order_code", orderCode)
      .maybeSingle();

    if (seErr || !sess?.user_id) {
      return new Response(JSON.stringify({ ok: false, error: "session_not_found" }), {
        headers: { ...cors, "Content-Type": "application/json" },
        status: 200,
      });
    }

    const payosAmount = Number(pr.data.amount);
    const sessAmount = Number(sess.amount);
    if (Math.round(payosAmount) !== Math.round(sessAmount)) {
      return new Response(JSON.stringify({ ok: false, error: "amount_mismatch" }), {
        headers: { ...cors, "Content-Type": "application/json" },
        status: 200,
      });
    }

    const userId = String(sess.user_id);
    const amt = sessAmount;

    const { data: applied, error: rpcErr } = await admin.rpc("app_payos_credit_wallet_if_new", {
      p_user_id: userId,
      p_amount: amt,
      p_external_ref: `payos:${orderCode}`,
    });

    if (rpcErr) {
      console.error("[payos-confirm] rpc:", rpcErr);
      return new Response(JSON.stringify({ ok: false, error: "credit_failed", detail: rpcErr.message }), {
        headers: { ...cors, "Content-Type": "application/json" },
        status: 500,
      });
    }

    const credited = Boolean(applied);

    return new Response(JSON.stringify({ ok: credited, credited, orderCode }), {
      headers: { ...cors, "Content-Type": "application/json" },
      status: 200,
    });
  } catch (e) {
    console.error("[payos-confirm]", e);
    return new Response(JSON.stringify({ ok: false, error: "internal_error" }), {
      headers: { ...cors, "Content-Type": "application/json" },
      status: 500,
    });
  }
});
