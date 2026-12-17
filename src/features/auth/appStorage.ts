export function clearAppStorage(storage: Storage = window.localStorage) {
  try {
    for (const key of Object.keys(storage)) {
      if (key.startsWith("bayadpo:")) storage.removeItem(key);
    }
  } catch {
    // Storage can be unavailable in private or restricted browser contexts.
  }
}
