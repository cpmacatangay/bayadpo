/* global URL */
const LOCAL_HOSTS = new Set(["127.0.0.1", "localhost", "::1", "[::1]"]);

export function assertLocalSeedUrl(
  rawUrl,
  allowRemote = process.env.BAYADPO_ALLOW_REMOTE_SEED === "1"
) {
  const host = new URL(rawUrl).hostname;
  if (LOCAL_HOSTS.has(host) || allowRemote) return;
  throw new Error(
    `Refusing to seed non-local Supabase at ${host}. Set BAYADPO_ALLOW_REMOTE_SEED=1 only for an intentional non-production environment.`
  );
}
