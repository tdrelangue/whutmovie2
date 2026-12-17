const WAIT_MS = 15_000;

/**
 * Sends a change to one of the site's own routes. Never throws: no answer
 * (offline, or nothing after 15 s) comes back as `isLost`.
 * @param {string} url
 * @param {{ method?: string, body?: unknown }} [options]
 * @returns {Promise<{ isOk: boolean, isLost: boolean, status: number, data: Record<string, any> }>}
 */
export async function sendJson(url, { method = "POST", body } = {}) {
  try {
    const res = await fetch(url, {
      method,
      signal: AbortSignal.timeout(WAIT_MS),
      ...(body !== undefined && { headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }),
    });
    const data = await res.json().catch(() => null);
    return { isOk: res.ok, isLost: false, status: res.status, data: data ?? {} };
  } catch {
    return { isOk: false, isLost: true, status: 0, data: {} };
  }
}
