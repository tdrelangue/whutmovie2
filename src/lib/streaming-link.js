/**
 * Watch links added by hand. A link is either on a platform from our list
 * (stored as its id, "NETFLIX") or on any other website (stored as the
 * site's own name, "YouTube"), so a film is never credited to the wrong place.
 */
import { STREAMING_PLATFORMS, STREAMING_REGIONS, getPlatformById } from "./streaming-platforms.js";

/** Value of the "Another website" choice in the admin form. Never stored. */
export const OTHER_SITE = "OTHER";
export const SITE_NAME_MAX = 40;

const EVERYWHERE = "INTL";

const KNOWN_HOSTS = {
  "youtube.com": "YouTube",
  "youtu.be": "YouTube",
  "archive.org": "Internet Archive",
  "vimeo.com": "Vimeo",
  "dailymotion.com": "Dailymotion",
};

function httpsUrl(value) {
  try {
    const url = new URL(value);
    return url.protocol === "https:" && url.hostname.includes(".") ? url : null;
  } catch {
    return null;
  }
}

/**
 * The website's name from its address: "YouTube", or the bare host.
 * @param {string} value
 * @returns {string} "" when the address isn't a valid https:// one
 */
export function siteNameFromUrl(value) {
  const url = httpsUrl(value);
  if (!url) return "";
  const host = url.hostname.replace(/^(www|m)\./, "");
  return KNOWN_HOSTS[host] ?? host.slice(0, SITE_NAME_MAX);
}

function readPlatform(platform, siteName, url) {
  if (platform !== OTHER_SITE) return getPlatformById(platform)?.id ?? null;
  const name = siteName || siteNameFromUrl(url);
  if (!name || name.length > SITE_NAME_MAX) return null;
  // Typing "Netflix" as another website means the Netflix we already know.
  const known = STREAMING_PLATFORMS.find((p) => p.label.toLowerCase() === name.toLowerCase());
  return known?.id ?? name;
}

/**
 * Checks the admin form's values.
 * @param {{ platform: string, siteName?: string, region: string, url: string }} input
 * @returns {{ platform: string, region: string, url: string } | null} null when something is wrong
 */
export function readStreamingLink({ platform, siteName = "", region, url }) {
  if (!httpsUrl(url) || !STREAMING_REGIONS.some((r) => r.id === region)) return null;
  const stored = readPlatform(platform, siteName, url);
  return stored ? { platform: stored, region, url } : null;
}

/** True for a website outside our list that is open to every country. */
export function isOpenEverywhere(link) {
  return link.region === EVERYWHERE && !getPlatformById(link.platform);
}

/** Database filter for links that work in France; same rule as isOpenEverywhere. */
export const WATCHABLE_IN_FRANCE = {
  OR: [
    { region: "FR" },
    { region: EVERYWHERE, platform: { notIn: STREAMING_PLATFORMS.map((p) => p.id) } },
  ],
};
