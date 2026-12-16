// What a visitor's username and password must look like, and where a visitor
// may be sent after signing in. No database here: see members.js.

const USERNAME = /^[a-z0-9_-]{3,20}$/;
export const PASSWORD_MIN = 8;
// bcrypt ignores everything after 72 bytes.
const PASSWORD_MAX_BYTES = 72;

/** @param {unknown} value */
export function cleanUsername(value) {
  return typeof value === "string" ? value.trim().toLowerCase() : "";
}

/**
 * Checks a sign-up form.
 * @param {{ username?: unknown, password?: unknown } | null} body
 * @returns {{ account: { username: string, password: string } } | { errors: { username?: string, password?: string } }}
 */
export function readNewAccount(body) {
  const username = cleanUsername(body?.username);
  const password = typeof body?.password === "string" ? body.password : "";
  const errors = {};
  if (!USERNAME.test(username)) errors.username = "3 to 20 characters: letters, numbers, - or _";
  if (password.length < PASSWORD_MIN) errors.password = `At least ${PASSWORD_MIN} characters`;
  else if (new TextEncoder().encode(password).length > PASSWORD_MAX_BYTES) errors.password = "That's too long. Keep it under 72 characters";
  return Object.keys(errors).length > 0 ? { errors } : { account: { username, password } };
}

/**
 * A page of this site to go to after signing in. Anything else (another site,
 * the sign-in pages themselves) becomes the homepage.
 * @param {unknown} value
 * @returns {string}
 */
export function safeNext(value) {
  const base = "http://site.invalid";
  if (typeof value !== "string" || !value.startsWith("/")) return "/";
  try {
    const url = new URL(value, base);
    if (url.origin !== base || url.pathname.startsWith("//") || /^\/sign(in|up)\/?$/.test(url.pathname)) return "/";
    return url.pathname + url.search;
  } catch {
    return "/";
  }
}

/**
 * A film id from a page address, or null when it can't be one.
 * @param {unknown} value
 * @returns {string | null}
 */
export function filmId(value) {
  return typeof value === "string" && /^[a-z0-9]{1,40}$/i.test(value) ? value : null;
}
