import { createClient } from "@supabase/supabase-js";

const url = process.env.VITE_SUPABASE_URL;
const anonKey = process.env.VITE_SUPABASE_ANON_KEY;
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!url || !anonKey || !serviceKey) {
  throw new Error(
    "Set VITE_SUPABASE_URL, VITE_SUPABASE_ANON_KEY, and SUPABASE_SERVICE_ROLE_KEY in .env.local."
  );
}

const admin = createClient(url, serviceKey, {
  auth: { autoRefreshToken: false, persistSession: false }
});
const client = createClient(url, anonKey, {
  auth: { autoRefreshToken: false, persistSession: false }
});

const password = "BayadPo123!";
const users = [
  { email: "ada@bayadpo.test", name: "Ada" },
  { email: "ben@bayadpo.test", name: "Ben" },
  { email: "cy@bayadpo.test", name: "Cy" }
];

function fail(message, error) {
  console.error(message, error ?? "");
  process.exit(1);
}

async function ensureUser(email, name) {
  const { data, error } = await admin.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
    user_metadata: { display_name: name }
  });

  if (!error) {
    return data.user;
  }

  if (!/already|registered|exists/i.test(error.message)) {
    fail(`Could not create ${email}`, error);
  }

  const { data: list, error: listError } = await admin.auth.admin.listUsers({
    page: 1,
    perPage: 1000
  });
  if (listError) {
    fail("Could not list existing users", listError);
  }

  const existing = list.users.find((user) => user.email?.toLowerCase() === email.toLowerCase());
  if (!existing) {
    fail(`Could not find existing user ${email}`, error);
  }
  return existing;
}

async function main() {
  for (const user of users) {
    await ensureUser(user.email, user.name);
  }

  const { error: signInError } = await client.auth.signInWithPassword({
    email: users[0].email,
    password
  });
  if (signInError) {
    fail("Could not sign in as Ada", signInError);
  }

  const { data: profiles, error: profileError } = await admin
    .from("profiles")
    .select("id, display_name")
    .in(
      "display_name",
      users.map((user) => user.name)
    );
  if (profileError) {
    fail("Could not read demo profiles", profileError);
  }

  const ids = Object.fromEntries(profiles.map((profile) => [profile.display_name, profile.id]));
  const { data: categories, error: categoryError } = await admin
    .from("categories")
    .select("id, name");
  if (categoryError) {
    fail("Could not read categories", categoryError);
  }
  const category = Object.fromEntries(categories.map((row) => [row.name, row.id]));

  const { data: group, error: groupError } = await client.rpc("create_group", {
    p_name: "Baguio Trip",
    p_group_type: "trip",
    p_simplify: true,
    p_member_emails: [users[1].email, users[2].email]
  });
  if (groupError) {
    fail("Could not create the demo group", groupError);
  }

  const groupId = group.group.id;
  const today = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Manila",
    year: "numeric",
    month: "2-digit",
    day: "2-digit"
  }).format(new Date());

  async function expense(payload) {
    const { data, error } = await client.rpc("create_expense", {
      p_expense: {
        client_request_id: crypto.randomUUID(),
        expense_date: today,
        currency_code: "PHP",
        ...payload
      }
    });
    if (error) {
      fail(`Could not create expense ${payload.description}`, error);
    }
    return data;
  }

  const dinner = await expense({
    group_id: groupId,
    description: "Dinner",
    cost_minor: 10000,
    category_id: category.Food,
    split_method: "equal",
    participants: [
      { user_id: ids.Ada, paid_share_minor: 10000 },
      { user_id: ids.Ben, paid_share_minor: 0 },
      { user_id: ids.Cy, paid_share_minor: 0 }
    ]
  });

  await expense({
    group_id: groupId,
    description: "Rental",
    cost_minor: 30000,
    category_id: category.Travel,
    split_method: "exact",
    participants: [
      { user_id: ids.Ada, paid_share_minor: 30000, owed_share_minor: 15000 },
      { user_id: ids.Ben, paid_share_minor: 0, owed_share_minor: 10000 },
      { user_id: ids.Cy, paid_share_minor: 0, owed_share_minor: 5000 }
    ]
  });

  await expense({
    group_id: groupId,
    description: "Groceries",
    cost_minor: 12000,
    category_id: category.Groceries,
    split_method: "percent",
    participants: [
      { user_id: ids.Ada, paid_share_minor: 0, split_value: 5000 },
      { user_id: ids.Ben, paid_share_minor: 12000, split_value: 3000 },
      { user_id: ids.Cy, paid_share_minor: 0, split_value: 2000 }
    ]
  });

  await expense({
    group_id: groupId,
    description: "Gas",
    cost_minor: 9000,
    category_id: category.Transportation,
    split_method: "shares",
    participants: [
      { user_id: ids.Ada, paid_share_minor: 0, split_value: 1 },
      { user_id: ids.Ben, paid_share_minor: 0, split_value: 2 },
      { user_id: ids.Cy, paid_share_minor: 9000, split_value: 3 }
    ]
  });

  await expense({
    group_id: groupId,
    description: "Multi-payer snacks",
    cost_minor: 10000,
    category_id: category.Food,
    split_method: "equal",
    participants: [
      { user_id: ids.Ada, paid_share_minor: 6000 },
      { user_id: ids.Ben, paid_share_minor: 4000 },
      { user_id: ids.Cy, paid_share_minor: 0 }
    ]
  });

  await expense({
    group_id: groupId,
    description: "Dessert",
    cost_minor: 4500,
    category_id: category.Food,
    split_method: "exact",
    participants: [
      { user_id: ids.Ada, paid_share_minor: 0, owed_share_minor: 1500 },
      { user_id: ids.Ben, paid_share_minor: 0, owed_share_minor: 1500 },
      { user_id: ids.Cy, paid_share_minor: 4500, owed_share_minor: 1500 }
    ]
  });

  for (const settlement of [
    {
      from: ids.Ben,
      to: ids.Ada,
      amount: 2000,
      note: "Ben paid Ada in cash"
    },
    {
      from: ids.Cy,
      to: ids.Ada,
      amount: 1000,
      note: "Cy paid Ada via bank transfer"
    }
  ]) {
    const { data, error } = await admin
      .from("settlements")
      .insert({
        group_id: groupId,
        from_user_id: settlement.from,
        to_user_id: settlement.to,
        amount_minor: settlement.amount,
        settlement_date: today,
        note: settlement.note,
        created_by: settlement.from
      })
      .select("id")
      .single();
    if (error) {
      fail("Could not create settlement", error);
    }

    const { error: activityError } = await admin.from("activity_events").insert({
      group_id: groupId,
      settlement_id: data.id,
      actor_id: settlement.from,
      type: "settlement_created",
      metadata: {
        summary: `Recorded a settlement of ₱${(settlement.amount / 100).toFixed(2)}`
      }
    });
    if (activityError) {
      fail("Could not record settlement activity", activityError);
    }
  }

  const { error: commentError } = await admin.from("comments").insert({
    expense_id: dinner.expense.id,
    author_id: ids.Ben,
    body: "I had the pasta."
  });
  if (commentError) {
    fail("Could not create demo comment", commentError);
  }

  const { error: commentActivityError } = await admin.from("activity_events").insert({
    group_id: groupId,
    expense_id: dinner.expense.id,
    actor_id: ids.Ben,
    type: "comment_created",
    metadata: { summary: "Ben commented on Dinner" }
  });
  if (commentActivityError) {
    fail("Could not record comment activity", commentActivityError);
  }

  console.log(
    JSON.stringify(
      {
        group_id: groupId,
        users: ids,
        expenses: 6,
        settlements: 2,
        comments: 1
      },
      null,
      2
    )
  );
}

main().catch((error) => fail("Demo seed failed", error));
