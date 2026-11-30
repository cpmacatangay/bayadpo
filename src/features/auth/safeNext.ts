/**
 * OAuth returns through a URL. Only allow same-site paths back into the app so
 * a crafted `next` parameter cannot turn the callback into an open redirect.
 */
export function safeNextPath(value: string | null | undefined): string {
  if (!value) return "/";
  if (!value.startsWith("/")) return "/";
  if (value.startsWith("//") || value.startsWith("/\\")) return "/";
  if (
    [...value].some((character) => {
      const code = character.charCodeAt(0);
      return code < 32 || code === 127;
    })
  ) {
    return "/";
  }
  return value;
}
