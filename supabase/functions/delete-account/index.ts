// Account closure for BayadPo. No money moves; this anonymizes the profile and
// removes the auth identity after the person has no open balance and owns no
// active group with other members.

import { createClient } from "https://esm.sh/@supabase/supabase-js@2.119.2";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS"
};

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...cors, "Content-Type": "application/json" }
  });
}

export type ClosureDeps = {
  env?: (key: string) => string | undefined;
  createClient?: typeof createClient;
};

export async function handleRequest(request: Request, deps: ClosureDeps = {}): Promise<Response> {
  if (request.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (request.method !== "POST") return json({ error: "Method not allowed." }, 405);

  const env = deps.env ?? ((key: string) => Deno.env.get(key));
  const makeClient = deps.createClient ?? createClient;
  const url = env("SUPABASE_URL");
  const anonKey = env("SUPABASE_ANON_KEY");
  const serviceKey = env("SUPABASE_SERVICE_ROLE_KEY");
  const authorization = request.headers.get("Authorization");

  if (!url || !anonKey || !serviceKey) {
    return json({ error: "Account closure is not configured." }, 500);
  }
  if (!authorization) return json({ error: "Please sign in again." }, 401);

  const userClient = makeClient(url, anonKey, {
    global: { headers: { Authorization: authorization } }
  });
  const admin = makeClient(url, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false }
  });

  const {
    data: { user },
    error: userError
  } = await userClient.auth.getUser();

  if (userError || !user) return json({ error: "Please sign in again." }, 401);

  const { data: paymentQrPath } = await userClient.rpc("get_payment_qr", {
    p_user: user.id
  });

  const { error: closureError } = await userClient.rpc("close_account");
  if (closureError) {
    return json(
      { error: closureError.details ?? closureError.message ?? "Could not close the account." },
      409
    );
  }

  if (typeof paymentQrPath === "string" && paymentQrPath) {
    await admin.storage
      .from("payment-qr")
      .remove([paymentQrPath])
      .catch(() => null);
  }

  const { error: deleteError } = await admin.auth.admin.deleteUser(user.id);
  if (deleteError) {
    const { error: banError } = await admin.auth.admin.updateUserById(user.id, {
      ban_duration: "876000h"
    });
    const accessToken = authorization.replace(/^Bearer\s+/i, "");
    await admin.auth.admin.signOut(accessToken, "global").catch(() => null);

    return json(
      {
        error: banError
          ? "Your record closed, but the sign-in cleanup failed."
          : "Your record closed, but the sign-in cleanup is incomplete."
      },
      500
    );
  }

  return json({ success: true });
}

if (import.meta.main) Deno.serve((request) => handleRequest(request));
