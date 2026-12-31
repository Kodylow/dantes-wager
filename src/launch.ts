/** A link copied out of the studio must still load a player's own Journey.
 * Use one policy even for switches read as soon as a renderer module loads. */
export function launchOptions(search: string, hostname: string, mode: string, dev: boolean, previewFlag?: string) {
  const friends = mode === 'friends';
  const preview = !friends && previewFlag === '1';
  const studio = !friends && (dev || preview);
  const local = hostname === 'localhost' || hostname === '127.0.0.1' || hostname === '[::1]';
  const raw = new URLSearchParams(search);
  const query = new URLSearchParams();
  for (const [key, value] of raw) {
    // Local release checks drive the real menus via ?open. Even on loopback a
    // friends build must exercise normal progression, including in ?test links.
    if (studio || (local && !friends) || (local && key === 'open') || key === 'gl' || key === 'quality') query.append(key, value);
  }
  return { query, studio, preview, bundledVoices: friends || preview };
}

export const launch = launchOptions(
  globalThis.location?.search ?? '', globalThis.location?.hostname ?? '',
  import.meta.env?.MODE, import.meta.env?.DEV, import.meta.env?.VITE_PREVIEW,
);
