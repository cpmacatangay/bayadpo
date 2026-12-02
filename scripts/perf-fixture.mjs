import { randomUUID } from "node:crypto";
import { performance } from "node:perf_hooks";
import { createClient } from "@supabase/supabase-js";
import { assertLocalSeedUrl } from "./seed-guard.mjs";

const url = process.env.VITE_SUPABASE_URL;
const anonKey = process.env.VITE_SUPABASE_ANON_KEY;
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!url || !anonKey || !serviceKey) {
  throw new Error(
    "Set VITE_SUPABASE_URL, VITE_SUPABASE_ANON_KEY, and SUPABASE_SERVICE_ROLE_KEY in .env.local."
  );
}
assertLocalSeedUrl(url);

const admin = createClient(url, serviceKey, {
  auth: { persistSession: false, autoRefreshToken: false }
});
const client = createClient(url, anonKey, {
  auth: { persistSession: false, autoRefreshToken: false }
});

const MEMBERS = 20;
const EXPENSES = 500;
const SAMPLES = 30;
const runId = Date.now();

function fail(message, error) {
  console.error(message, error ?? "");
  process.exit(1);
}

function percentile(values, p) {
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.min(sorted.length - 1, Math.ceil((p / 100) * sorted.length) - 1)];
}

function summary(values) {
  return {
    p50: Number(percentile(values, 50).toFixed(1)),
    p95: Number(percentile(values, 95).toFixed(1)),
    p99: Number(percentile(values, 99).toFixed(1)),
    min: Number(Math.min(...values).toFixed(1)),
    max: Number(Math.max(...values).toFixed(1))
  };
}

const { error: signInError } = await client.auth.signInWithPassword({
  email: "ada@bayadpo.test",
  password: "BayadPo123!"
});
if (signInError) fail("Could not sign in as Ada", signInError);

const emails = Array.from({ length: MEMBERS - 1 }, (_, i) => `perf-${runId}-${i + 1}@bayadpo.test`);

for (const email of emails) {
  const { error } = await admin.auth.admin.createUser({
    email,
    password: `Perf-${randomUUID()}`,
    email_confirm: true,
    user_metadata: { display_name: `Perf ${email.split("-")[1]}` }
  });
  if (error && !/already|duplicate/i.test(error.message)) fail("Could not create a fixture user", error);
}

const { data: group, error: groupError } = await client.rpc("create_group", {
  p_name: `Perf ${runId}`,
  p_group_type: "trip",
  p_simplify: true,
  p_member_emails: emails
});
if (groupError) fail("Could not create the fixture group", groupError);
const groupId = group.group.id;

const { data: members, error: memberError } = await admin
  .from("group_members")
  .select("user_id")
  .eq("group_id", groupId);
if (memberError) fail("Could not read fixture members", memberError);

const participants = members.map((member) => member.user_id);
const ownerId = participants[0];

for (let i = 1; i <= EXPENSES; i++) {
  const { error } = await client.rpc("create_expense", {
    p_expense: {
      client_request_id: randomUUID(),
      group_id: groupId,
      description: `Fixture expense ${i}`,
      expense_date: "2026-12-03",
      cost_minor: 10000,
      currency_code: "PHP",
      split_method: "equal",
      participants: participants.map((userId) => ({
        user_id: userId,
        paid_share_minor: userId === ownerId ? 10000 : 0
      }))
    }
  });
  if (error) fail(`Could not create fixture expense ${i}`, error);
}

async function measure(name, call) {
  const values = [];
  for (let i = 0; i < SAMPLES; i++) {
    const start = performance.now();
    const { error } = await call();
    values.push(performance.now() - start);
    if (error) fail(`${name} failed`, error);
  }
  return summary(values);
}

const dashboard = await measure("get_dashboard", () => client.rpc("get_dashboard"));
const groupDetail = await measure("get_group", () =>
  client.rpc("get_group", { p_group_id: groupId })
);

const result = {
  at: new Date().toISOString(),
  group_id: groupId,
  members: MEMBERS,
  expenses: EXPENSES,
  samples: SAMPLES,
  dashboard_ms: dashboard,
  group_ms: groupDetail
};

console.log(JSON.stringify(result, null, 2));
