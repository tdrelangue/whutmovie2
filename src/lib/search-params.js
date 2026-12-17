const MAX_PAGE = 10_000;

/** One value from the address, even when it's repeated ("?q=a&q=b"). */
export function oneParam(value) {
  return (Array.isArray(value) ? value[0] : value) ?? "";
}

/** A page number from the address: at least 1, whatever was typed. */
export function pageParam(value) {
  const page = Number.parseInt(oneParam(value), 10);
  return Number.isNaN(page) ? 1 : Math.min(Math.max(page, 1), MAX_PAGE);
}
