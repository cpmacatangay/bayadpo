// Account closure for BayadPo. No money moves; this only anonymizes a person
// after they have no open balance and own no active group with other members.

import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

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

Deno.serve(async (request) => {
  if (request.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (request.method !== "POST") return json({ error: "Method not allowed." }, 405);

  const url = Deno.env.get("SUPABASE_URL");
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY");
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  const authorization = request.headers.get("Authorization");

  if (!url || !anonKey || !serviceKey) {
    return json({ error: "Account closure is not configured." }, 500);
  }
  if (!authorization) return json({ error: "Please sign in again." }, 401);

  const userClient = createClient(url, anonKey, {
    global: { headers: { Authorization: authorization } }
  });
  const admin = createClient(url, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false }
  });

  const {
    data: { user },
    error: userError
  } = await userClient.auth.getUser();

  if (userError || !user) return json({ error: "Please sign in again." }, 401);

  const { data: status, error: statusError } = await userClient.rpc("account_closure_status");
  if (statusError) {
    return json({ error: statusError.message }, 400);
  }
  if (!status?.can_close) {
    return json(
      {
        error:
          "Close every balance and archive or hand over any shared group you own before closing your account.",
        status
      },
      409
    );
  }

  const now = new Date().toISOString();

  const { error: archiveError } = await admin
    .from("groups")
    .update({ archived_at: now })
    .eq("created_by", user.id)
    .is("archived_at", null);
  if (archiveError) return json({ error: "Could not archive your solo groups." }, 500);

  const { error: membershipsError } = await admin
    .from("group_members")
    .update({ left_at: now })
    .eq("user_id", user.id)
    .is("left_at", null);
  if (membershipsError) return json({ error: "Could not remove your memberships." }, 500);

  const { error: friendsError } = await admin
    .from("friendships")
    .delete()
    .or(`user_a.eq.${user.id},user_b.eq.${user.id}`);
  if (friendsError) return json({ error: "Could not remove your friendships." }, 500);

  const { error: profileError } = await admin
    .from("profiles")
    .update({
      display_name: "Former member",
      avatar_url: null,
      deleted_at: now
    })
    .eq("id", user.id);
  if (profileError) return json({ error: "Could not close your profile." }, 500);

  const { error: banError } = await admin.auth.admin.updateUserById(user.id, {
    ban_duration: "876000h"
  });
  if (banError) return json({ error: "Your record closed, but the sign-in ban failed." }, 500);

  return json({ success: true });
});
