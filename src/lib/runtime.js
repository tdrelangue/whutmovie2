/**
 * Movie runtime helpers. Runtime is stored in minutes (Movie.runtime, nullable).
 */

const MAX_RUNTIME_MINUTES = 1000;

/**
 * Parse a runtime typed in an admin form. Returns whole minutes, or null when
 * the field is empty or not a sensible length.
 * @param {FormDataEntryValue | null | undefined} value
 * @returns {number | null}
 */
export function parseRuntime(value) {
  const text = value?.toString().trim();
  if (!text) return null;
  const minutes = Number(text);
  if (!Number.isInteger(minutes) || minutes < 1 || minutes > MAX_RUNTIME_MINUTES) return null;
  return minutes;
}

/**
 * Format minutes for display: 95 → "1h 35", 120 → "2h", 48 → "48 min".
 * @param {number | null | undefined} minutes
 * @returns {string | null}
 */
export function formatRuntime(minutes) {
  if (!Number.isInteger(minutes) || minutes < 1) return null;
  if (minutes < 60) return `${minutes} min`;
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  return rest === 0 ? `${hours}h` : `${hours}h ${String(rest).padStart(2, "0")}`;
}
