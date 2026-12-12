// TMDB poster URLs are stored at w500. Lists only need a small copy.
export function posterAt(url, size) {
  if (!url) return null;
  return url.replace(/\/t\/p\/w\d+\//, `/t/p/${size}/`);
}
