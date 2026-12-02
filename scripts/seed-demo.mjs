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

  // The demo group is more useful when every member can settle with every other
  // member, not only with the account that ran the seed.
  const friendPairs = [
    [ids.Ada, ids.Ben],
    [ids.Ada, ids.Cy],
    [ids.Ben, ids.Cy]
  ];

  for (const [a, b] of friendPairs) {
    const { error: friendError } = await admin.from("friendships").insert({
      user_a: a < b ? a : b,
      user_b: a < b ? b : a
    });
    if (friendError && !/duplicate|already|exists/i.test(friendError.message)) {
      fail("Could not create a demo friendship", friendError);
    }
  }

  const { data: categories, error: categoryError } = await admin
    .from("categories")
    .select("id, name");
  if (categoryError) {
    fail("Could not read categories", categoryError);
  }
  const category = Object.fromEntries(categories.map((row) => [row.name, row.id]));

  const { data: dashboard, error: dashboardError } = await client.rpc("get_dashboard");
  if (dashboardError) {
    fail("Could not read the current dashboard", dashboardError);
  }

  let groupId = dashboard.groups.find((group) => group.name === "Baguio Trip")?.id;
  let secondGroupId = null;
  let inviteToken = null;

  if (groupId) {
    const { data: groupData, error: groupError } = await client.rpc("get_group", {
      p_group_id: groupId
    });
    if (groupError) {
      fail("Could not read the existing demo group", groupError);
    }
    if (groupData.expenses.length > 0) {
      console.log(
        JSON.stringify(
          {
            group_id: groupId,
            users: ids,
            note: "Baguio Trip already has expenses; demo seed skipped."
          },
          null,
          2
        )
      );
      return;
    }
  } else {
    const { data: group, error: groupError } = await client.rpc("create_group", {
      p_name: "Baguio Trip",
      p_group_type: "trip",
      p_simplify: true,
      p_member_emails: [users[1].email, users[2].email]
    });
    if (groupError) {
      fail("Could not create the demo group", groupError);
    }
    groupId = group.group.id;
  }

  // A second, empty group with an active invite gives local testing a clean
  // place to join without touching the Baguio Trip balances. Create it before
  // the Baguio expenses so the home feed still leads with the richer group.
  secondGroupId = dashboard.groups.find((group) => group.name === "Manila Weekend")?.id;

  if (!secondGroupId) {
    const { data: secondGroup, error: secondGroupError } = await client.rpc("create_group", {
      p_name: "Manila Weekend",
      p_group_type: "trip",
      p_simplify: true,
      p_member_emails: [users[2].email]
    });
    if (secondGroupError) {
      fail("Could not create the second demo group", secondGroupError);
    }
    secondGroupId = secondGroup.group.id;

    const { data: invite, error: inviteError } = await client.rpc("create_group_invite", {
      p_group_id: secondGroupId
    });
    if (inviteError) {
      fail("Could not create the demo invite", inviteError);
    }
    inviteToken = invite.token;
  }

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
    cost_minor: 185000,
    category_id: category.Food,
    split_method: "equal",
    participants: [
      { user_id: ids.Ada, paid_share_minor: 185000 },
      { user_id: ids.Ben, paid_share_minor: 0 },
      { user_id: ids.Cy, paid_share_minor: 0 }
    ]
  });

  await expense({
    group_id: groupId,
    description: "Rental",
    cost_minor: 420000,
    category_id: category.Travel,
    split_method: "exact",
    participants: [
      { user_id: ids.Ada, paid_share_minor: 420000, owed_share_minor: 210000 },
      { user_id: ids.Ben, paid_share_minor: 0, owed_share_minor: 140000 },
      { user_id: ids.Cy, paid_share_minor: 0, owed_share_minor: 70000 }
    ]
  });

  await expense({
    group_id: groupId,
    description: "Groceries",
    cost_minor: 124000,
    category_id: category.Groceries,
    split_method: "percent",
    participants: [
      { user_id: ids.Ada, paid_share_minor: 0, split_value: 5000 },
      { user_id: ids.Ben, paid_share_minor: 124000, split_value: 3000 },
      { user_id: ids.Cy, paid_share_minor: 0, split_value: 2000 }
    ]
  });

  await expense({
    group_id: groupId,
    description: "Gas",
    cost_minor: 180000,
    category_id: category.Transportation,
    split_method: "shares",
    participants: [
      { user_id: ids.Ada, paid_share_minor: 0, split_value: 1 },
      { user_id: ids.Ben, paid_share_minor: 0, split_value: 2 },
      { user_id: ids.Cy, paid_share_minor: 180000, split_value: 3 }
    ]
  });

  await expense({
    group_id: groupId,
    description: "Multi-payer snacks",
    cost_minor: 64000,
    category_id: category.Food,
    split_method: "equal",
    participants: [
      { user_id: ids.Ada, paid_share_minor: 38400 },
      { user_id: ids.Ben, paid_share_minor: 25600 },
      { user_id: ids.Cy, paid_share_minor: 0 }
    ]
  });

  await expense({
    group_id: groupId,
    description: "Dessert",
    cost_minor: 45000,
    category_id: category.Food,
    split_method: "exact",
    participants: [
      { user_id: ids.Ada, paid_share_minor: 0, owed_share_minor: 15000 },
      { user_id: ids.Ben, paid_share_minor: 0, owed_share_minor: 15000 },
      { user_id: ids.Cy, paid_share_minor: 45000, owed_share_minor: 15000 }
    ]
  });

  for (const settlement of [
    {
      from: ids.Ben,
      to: ids.Ada,
      amount: 50000,
      summary: "Ben recorded a ₱500.00 payment to Ada"
    },
    {
      from: ids.Cy,
      to: ids.Ada,
      amount: 30000,
      summary: "Cy recorded a ₱300.00 payment to Ada"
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
        note: settlement.summary,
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
      metadata: { summary: settlement.summary }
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
        second_group_id: secondGroupId,
        invite_token: inviteToken,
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
