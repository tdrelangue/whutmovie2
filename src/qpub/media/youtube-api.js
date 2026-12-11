// Loads the YouTube IFrame Player API script once per page and resolves
// with window.YT. Safe to call from many players at the same time.
let ytApiPromise = null;

export function loadYouTubeApi() {
  if (typeof window === "undefined") return Promise.reject(new Error("no window"));
  if (window.YT?.Player) return Promise.resolve(window.YT);
  if (ytApiPromise) return ytApiPromise;

  ytApiPromise = new Promise((resolve, reject) => {
    const previousReady = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = () => {
      previousReady?.();
      resolve(window.YT);
    };
    const tag = document.createElement("script");
    tag.src = "https://www.youtube.com/iframe_api";
    // Blocked script (offline, ad blocker): fail now, and let the next
    // player try again instead of waiting forever.
    tag.onerror = () => {
      ytApiPromise = null;
      tag.remove();
      reject(new Error("YouTube API unavailable"));
    };
    document.head.appendChild(tag);
  });
  return ytApiPromise;
}

/**
 * Extract the 11-character video ID from any common YouTube URL shape
 * (watch?v=, youtu.be/, embed/, shorts/) or a bare ID. Returns null if none.
 * @param {string} input
 * @returns {string | null}
 */
export function getYouTubeId(input) {
  if (!input) return null;
  const trimmed = input.trim();
  if (/^[\w-]{11}$/.test(trimmed)) return trimmed;
  const match = trimmed.match(
    /(?:youtube\.com\/(?:watch\?v=|embed\/|shorts\/)|youtu\.be\/)([\w-]{11})/
  );
  return match ? match[1] : null;
}

// Error codes from the IFrame API, in words a host can act on.
export const YT_ERRORS = {
  2: "Invalid video ID",
  5: "HTML5 player error",
  100: "Video removed or private",
  101: "Owner doesn't allow embedding",
  150: "Owner doesn't allow embedding",
};
