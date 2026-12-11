// Per-IP request limit kept in memory. Best effort: each server instance
// counts on its own, so it slows a script down without replacing a
// firewall rule at the host (Vercel WAF). Enough to stop one machine from
// burning the Ably monthly quota or the TMDB quota in a loop.

const buckets = new Map();
const MAX_TRACKED = 5000;

function clientIp(request) {
  const forwarded = request.headers.get("x-forwarded-for");
  return forwarded?.split(",")[0].trim() || request.headers.get("x-real-ip") || "unknown";
}

function dropExpired(now) {
  for (const [key, bucket] of buckets) {
    if (bucket.resetAt <= now) buckets.delete(key);
  }
}

// True when this request is over the limit for its IP and name.
export function isRateLimited(request, { name, limit, windowMs }, now = Date.now()) {
  if (buckets.size > MAX_TRACKED) dropExpired(now);
  const key = `${name}:${clientIp(request)}`;
  const bucket = buckets.get(key);
  if (!bucket || bucket.resetAt <= now) {
    buckets.set(key, { count: 1, resetAt: now + windowMs });
    return false;
  }
  bucket.count += 1;
  return bucket.count > limit;
}

export function resetRateLimits() {
  buckets.clear();
}
