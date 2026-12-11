"use client";

import { useEffect, useImperativeHandle, useRef, useState } from "react";
import { useYouTubePool } from "./youtube-pool";

/**
 * The on-screen spot for a pooled YouTube video. Renders an empty box; the
 * pool lays the (possibly already buffered) player over it.
 *
 * Same contract as the game's file player: `ref` exposes play()/pause(),
 * `onPlaying` fires only once the picture is actually visible (the
 * countdown timer starts on it), `onPause` when it stops.
 */
export function YouTubeSlot({ ref, videoId, onPlaying, onPause, className = "" }) {
  const pool = useYouTubePool();
  const slotRef = useRef(null);
  const [slot, setSlot] = useState(null);
  const callbacksRef = useRef({ onPlaying, onPause });

  useEffect(() => {
    callbacksRef.current = { onPlaying, onPause };
  }, [onPlaying, onPause]);

  useEffect(() => setSlot(slotRef.current), []);

  useEffect(() => {
    if (!slot) return undefined;
    pool.claim(videoId, slot);
    return () => pool.release(videoId, slot);
  }, [pool, videoId, slot]);

  useEffect(() => {
    let wasVisible = false;
    return pool.subscribe(videoId, (report) => {
      const isVisible = report.status === "playing" && report.isRevealed;
      if (isVisible && !wasVisible) callbacksRef.current.onPlaying?.();
      if (!isVisible && wasVisible) callbacksRef.current.onPause?.();
      wasVisible = isVisible;
    });
  }, [pool, videoId]);

  useImperativeHandle(
    ref,
    () => ({
      play: () => pool.control(videoId, "start"),
      pause: () => pool.control(videoId, "pause"),
      resume: () => pool.control(videoId, "resume"),
    }),
    [pool, videoId]
  );

  return <div ref={slotRef} className={`yt-slot ${className}`} />;
}
