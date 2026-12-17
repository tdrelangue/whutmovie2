/**
 * The page a "Back" link goes to, from `?from=`. Only pages of this site:
 * anything that could lead elsewhere becomes null.
 * @param {unknown} from
 * @returns {string | null}
 */
export function sanitizeFromUrl(from) {
  if (!from || typeof from !== "string") return null;

  let decoded;
  try {
    decoded = decodeURIComponent(from);
  } catch {
    return null;
  }

  if (!decoded.startsWith("/")) return null;
  if (/^\/[/\\]/.test(decoded)) return null; // "//site" and "/\site" leave this one
  if (/[a-zA-Z][a-zA-Z0-9+.-]*:/.test(decoded)) return null; // a protocol or a Windows path
  return decoded;
}
