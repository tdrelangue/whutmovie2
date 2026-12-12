// Small readers for admin FormData. Server actions are public endpoints,
// so every value is checked here rather than trusted.

export function text(formData, name) {
  return formData.get(name)?.toString().trim() ?? "";
}

export function optionalText(formData, name) {
  return text(formData, name) || null;
}

export function optionalInt(formData, name, { min = -Infinity, max = Infinity } = {}) {
  const raw = text(formData, name);
  if (!raw) return null;
  const n = Number(raw);
  return Number.isInteger(n) && n >= min && n <= max ? n : null;
}

/** Rank 1-3 for a top pick, or null for an honorable mention. */
export function pickRank(formData, name = "rank") {
  return optionalInt(formData, name, { min: 1, max: 3 });
}
