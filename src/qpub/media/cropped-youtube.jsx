"use client";

import { useEffect, useImperativeHandle, useRef, useState } from "react";
import { usePrewarmedPlayer, YT_BUTTON_MS } from "./use-prewarmed-player";

/**
 * A YouTube video with none of YouTube's own chrome visible:
 * - the iframe is rendered `zoom` times larger than its frame and centred,
 *   so the title bar (top) and logo (bottom corner) fall outside the frame;
 * - pointer-events are off, so hovering never wakes YouTube's overlay;
 * - our own opaque cover hides the player whenever it isn't playing
 *   (YouTube's paused and end screens show the title and related videos).
 * `shieldMs` re-creates the old game's blind delay for comparison (0 = off).
 * `hasBadge` puts our own round badge over the middle for the ~3 s YouTube
 *   shows its pause symbol there after each start or resume.
 *
 * Exposes start/pause/resume through `ref`. Reports status and timings
 * through `onReport` so a parent can show them. `onClick` makes the whole
 * frame clickable (e.g. play/pause); `labels` overrides the cover texts.
 */
export function CroppedYouTube({
  ref,
  videoId,
  zoom = 1.35,
  prewarm = true,
  shieldMs = 0,
  hasBadge = false,
  isActive = true,
  onReport,
  onClick,
  labels,
}) {
  const hostRef = useRef(null);
  const player = usePrewarmedPlayer({ videoId, hostRef, prewarm });
  const isRevealed = useRevealAfter(player.status === "playing", shieldMs);
  const isBadgeUp = useBadgeWindow(isRevealed) && hasBadge;

  useImperativeHandle(ref, () => ({ start: player.start, pause: player.pause, resume: player.resume }), [
    player.start,
    player.pause,
    player.resume,
  ]);

  useEffect(() => {
    onReport?.(videoId, { status: player.status, error: player.error, timings: player.timings, isRevealed });
  }, [onReport, videoId, player.status, player.error, player.timings, isRevealed]);

  const offset = `${(-(zoom - 1) / 2) * 100}%`;
  const frameStyle = { width: `${zoom * 100}%`, height: `${zoom * 100}%`, left: offset, top: offset };

  return (
    <div
      className={`absolute inset-0 overflow-hidden bg-black ${isActive ? "z-10" : "z-0 opacity-0"} ${onClick ? "cursor-pointer" : ""}`}
      aria-hidden={!isActive}
      onClick={onClick}
    >
      <div className="pointer-events-none absolute" style={frameStyle}>
        <div ref={hostRef} className="h-full w-full" />
      </div>
      <Badge isVisible={isBadgeUp} />
      {!isRevealed && <Cover status={player.status} error={player.error} labels={labels} />}
    </div>
  );
}

function useRevealAfter(isPlaying, delayMs) {
  const [isRevealed, setIsRevealed] = useState(false);
  useEffect(() => {
    if (!isPlaying) {
      setIsRevealed(false);
      return undefined;
    }
    if (delayMs <= 0) {
      setIsRevealed(true);
      return undefined;
    }
    const id = setTimeout(() => setIsRevealed(true), delayMs);
    return () => clearTimeout(id);
  }, [isPlaying, delayMs]);
  return isRevealed;
}

// True until the picture is revealed and for YT_BUTTON_MS after that, so
// the badge is already in place the instant the cover lifts.
function useBadgeWindow(isRevealed) {
  const [isExpired, setIsExpired] = useState(false);
  useEffect(() => {
    setIsExpired(false);
    if (!isRevealed) return undefined;
    const id = setTimeout(() => setIsExpired(true), YT_BUTTON_MS);
    return () => clearTimeout(id);
  }, [isRevealed]);
  return !isRevealed || !isExpired;
}

function Badge({ isVisible }) {
  return (
    <div
      className={`pointer-events-none absolute left-1/2 top-1/2 flex h-20 w-20 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-neutral-950/85 text-3xl shadow-lg backdrop-blur-md ${isVisible ? "opacity-100" : "opacity-0 transition-opacity duration-500"}`}
      aria-hidden="true"
    >
      🍺
    </div>
  );
}

const COVER_LABELS = {
  loading: "Loading…",
  warming: "Preparing…",
  ready: "Ready",
  "start-requested": "Starting…",
  playing: "Starting…",
  paused: "Paused",
  ended: "Finished",
};

function Cover({ status, error, labels }) {
  const texts = { ...COVER_LABELS, ...labels };
  const label = status === "error" ? error : texts[status] ?? status;
  return (
    <div className="absolute inset-0 flex items-center justify-center bg-black text-lg text-neutral-400">
      {label}
    </div>
  );
}
