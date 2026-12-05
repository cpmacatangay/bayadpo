import { handleRequest } from "./index.ts";

const env = (key: string) =>
  ({
    SUPABASE_URL: "https://project.supabase.co",
    SUPABASE_ANON_KEY: "anon-key",
    SUPABASE_SERVICE_ROLE_KEY: "service-key"
  })[key];

function request(token = "access-token", method = "POST") {
  return new Request("https://project.supabase.co/functions/v1/delete-account", {
    method,
    headers: token ? { Authorization: `Bearer ${token}` } : {}
  });
}

function fakeClients(
  options: {
    userError?: { message: string } | null;
    rpcError?: { message: string; details?: string } | null;
    deleteError?: { message: string } | null;
    banError?: { message: string } | null;
    qrPath?: string | null;
  } = {}
) {
  const calls = {
    signOut: [] as string[],
    ban: [] as string[],
    deleted: [] as string[],
    removed: [] as string[]
  };
  const userClient = {
    auth: {
      getUser: async () => ({
        data: { user: options.userError ? null : { id: "user-1" } },
        error: options.userError ?? null
      })
    },
    rpc: async (fn: string) =>
      fn === "get_payment_qr"
        ? { data: options.qrPath ?? null, error: null }
        : { error: options.rpcError ?? null }
  };
  const admin = {
    auth: {
      admin: {
        deleteUser: async (id: string) => {
          calls.deleted.push(id);
          return { error: options.deleteError ?? null };
        },
        updateUserById: async (id: string) => {
          calls.ban.push(id);
          return { error: options.banError ?? null };
        },
        signOut: async (token: string) => {
          calls.signOut.push(token);
          return { error: null };
        }
      }
    },
    storage: {
      from: () => ({
        remove: async (paths: string[]) => {
          calls.removed.push(...paths);
          return { error: null };
        }
      })
    }
  };
  const createClient = ((_url: string, key: string) =>
    key === "service-key" ? admin : userClient) as never;

  return { createClient, calls };
}

Deno.test("closure rejects a non-POST request", async () => {
  const response = await handleRequest(request("token", "GET"), {
    env,
    createClient: fakeClients().createClient
  });
  if (response.status !== 405) throw new Error(`expected 405, got ${response.status}`);
});

Deno.test("closure requires configuration and a session", async () => {
  const missing = await handleRequest(request(), { env: () => undefined });
  if (missing.status !== 500) throw new Error(`expected 500, got ${missing.status}`);

  const anonymous = await handleRequest(request(""), {
    env,
    createClient: fakeClients().createClient
  });
  if (anonymous.status !== 401) throw new Error(`expected 401, got ${anonymous.status}`);
});

Deno.test("closure returns 409 with the RPC message", async () => {
  const fake = fakeClients({ rpcError: { message: "forbidden", details: "Close these first" } });
  const response = await handleRequest(request(), { env, createClient: fake.createClient });
  const body = await response.json();

  if (response.status !== 409) throw new Error(`expected 409, got ${response.status}`);
  if (body.error !== "Close these first") throw new Error(`unexpected error: ${body.error}`);
});

Deno.test("closure deletes the auth identity after success", async () => {
  const fake = fakeClients();
  const response = await handleRequest(request(), { env, createClient: fake.createClient });
  const body = await response.json();

  if (response.status !== 200 || body.success !== true) {
    throw new Error(`unexpected response: ${response.status} ${JSON.stringify(body)}`);
  }
  if (fake.calls.deleted[0] !== "user-1") throw new Error("the auth user was not deleted");
  if (fake.calls.ban.length !== 0) throw new Error("a successful closure should not need a ban");
});

Deno.test("closure removes the payment QR image", async () => {
  const fake = fakeClients({ qrPath: "user-1/qr.png" });
  const response = await handleRequest(request(), { env, createClient: fake.createClient });
  const body = await response.json();

  if (response.status !== 200 || body.success !== true) {
    throw new Error(`unexpected response: ${response.status} ${JSON.stringify(body)}`);
  }
  if (fake.calls.removed[0] !== "user-1/qr.png") {
    throw new Error("the payment QR was not removed");
  }
});

Deno.test("closure falls back to a ban when identity deletion fails", async () => {
  const fake = fakeClients({ deleteError: { message: "delete failed" } });
  const response = await handleRequest(request(), { env, createClient: fake.createClient });
  const body = await response.json();

  if (response.status !== 500) throw new Error(`expected 500, got ${response.status}`);
  if (fake.calls.ban[0] !== "user-1") throw new Error("the fallback ban was not applied");
  if (fake.calls.signOut[0] !== "access-token") throw new Error("the session was not revoked");
  if (!String(body.error).includes("cleanup")) {
    throw new Error(`unexpected error message: ${body.error}`);
  }
});
