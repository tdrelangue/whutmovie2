"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { loadYouTubeApi, YT_ERRORS } from "./youtube-api";

const PLAYER_VARS = {
  autoplay: 0,
  controls: 0,
  rel: 0,
  modestbranding: 1,
  iv_load_policy: 3,
  disablekb: 1,
  fs: 0,
  playsinline: 1,
  cc_load_policy: 0,
  enablejsapi: 1,
};

// YouTube shows its own small round pause symbol in the middle of the
// picture for about 3 s after any play, seek or speed change (tested: no
// API call avoids it, and cropping can't reach the middle). It never shows
// the title or channel. Callers may cover it for this long after a start.
export const YT_BUTTON_MS = 3200;

/**
 * One YouTube player that can be pre-loaded while hidden, so start() shows
 * the picture almost instantly.
 * - prewarm=false: the old way, nothing loads until start().
 * - prewarm=true: plays muted until buffered, then pauses at 0:00.
 *
 * status: loading → warming → ready → playing ⇄ paused → ended, or error.
 * timings (ms): readyMs, warmMs (buffered), startLatencyMs (start() → visible).
 */
export function usePrewarmedPlayer({ videoId, hostRef, prewarm }) {
  const playerRef = useRef(null);
  const phaseRef = useRef("loading");
  const startAtRef = useRef(null);
  const mountAtRef = useRef(0);
  const [status, setStatus] = useState("loading");
  const [error, setError] = useState(null);
  const [timings, setTimings] = useState({});

  const setPhase = useCallback((phase) => {
    phaseRef.current = phase;
    setStatus(phase);
  }, []);

  const markPlaying = useCallback(() => {
    if (startAtRef.current !== null) {
      const latency = Math.round(performance.now() - startAtRef.current);
      startAtRef.current = null;
      setTimings((t) => ({ ...t, startLatencyMs: latency }));
    }
    setPhase("playing");
  }, [setPhase]);

  const holdAtStart = useCallback(
    (player) => {
      player.pauseVideo();
      player.seekTo(0, true);
      setTimings((t) => ({ ...t, warmMs: Math.round(performance.now() - mountAtRef.current) }));
      setPhase("ready");
    },
    [setPhase]
  );

  const handleReady = useCallback(
    (event) => {
      setTimings((t) => ({ ...t, readyMs: Math.round(performance.now() - mountAtRef.current) }));
      if (phaseRef.current === "start-requested") {
        // start() was called before the player existed: run it now.
        event.target.unMute();
        event.target.playVideo();
        return;
      }
      if (!prewarm) {
        setPhase("ready");
        return;
      }
      setPhase("warming");
      event.target.mute();
      event.target.playVideo();
    },
    [prewarm, setPhase]
  );

  const handleStateChange = useCallback(
    (event) => {
      const states = window.YT.PlayerState;
      const phase = phaseRef.current;
      if (event.data === states.PLAYING) {
        if (phase === "warming") holdAtStart(event.target);
        else if (phase === "start-requested" || phase === "paused") markPlaying();
      } else if (event.data === states.PAUSED && phase === "playing") {
        setPhase("paused");
      } else if (event.data === states.ENDED) {
        setPhase("ended");
      }
    },
    [holdAtStart, markPlaying, setPhase]
  );

  useEffect(() => {
    let cancelled = false;
    mountAtRef.current = performance.now();
    loadYouTubeApi().then((YT) => {
      if (cancelled || !hostRef.current) return;
      playerRef.current = new YT.Player(hostRef.current, {
        videoId,
        width: "100%",
        height: "100%",
        playerVars: { ...PLAYER_VARS, origin: window.location.origin },
        events: {
          onReady: (e) => !cancelled && handleReady(e),
          onStateChange: (e) => !cancelled && handleStateChange(e),
          onError: (e) => {
            if (cancelled) return;
            setError(YT_ERRORS[e.data] ?? `YouTube error ${e.data}`);
            setPhase("error");
          },
        },
      });
    }).catch(() => {
      if (cancelled) return;
      setError("YouTube unavailable (blocked or offline)");
      setPhase("error");
    });
    return () => {
      cancelled = true;
      playerRef.current?.destroy?.();
      playerRef.current = null;
    };
    // The player is built once per video; handlers read refs for live values.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [videoId]);

  const start = useCallback(() => {
    const player = playerRef.current;
    startAtRef.current = performance.now();
    const previous = phaseRef.current;
    phaseRef.current = "start-requested";
    if (!player?.playVideo) return; // handleReady will start it
    // Started again after it already played: from the top.
    // Still warming (playing muted): rewinding also makes YouTube report
    // PLAYING again, which is what marks the start.
    if (previous === "playing" || previous === "ended" || previous === "warming") player.seekTo(0, true);
    player.unMute();
    player.setVolume(100);
    player.playVideo();
  }, []);

  const pause = useCallback(() => playerRef.current?.pauseVideo?.(), []);
  const resume = useCallback(() => playerRef.current?.playVideo?.(), []);

  return { status, error, timings, start, pause, resume };
}
