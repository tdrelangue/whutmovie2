"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { CroppedYouTube } from "./cropped-youtube";

/**
 * Keeps YouTube players alive across questions so the next video is
 * already buffered when its question starts.
 *
 * Moving an iframe in the DOM reloads it, so players never move: they live
 * in one fixed layer, and each is laid over the on-screen spot ("slot") that
 * currently shows its video. Players for upcoming videos (`wantedIds`) sit
 * invisible until a slot claims them. A player that is neither wanted nor
 * claimed is destroyed.
 */
const PoolContext = createContext(null);

// Above the game and its modals (1000–2000), below nothing that overlaps a
// video on purpose. Fullscreen countdown puts its ring above this.
export const POOL_LAYER_Z = 2500;

export function YouTubePoolProvider({ wantedIds = [], zoom, hasBadge, labels, children }) {
  const [claims, setClaims] = useState({}); // videoId → slot element
  const handlesRef = useRef({}); // videoId → { start, pause, resume }
  const listenersRef = useRef({}); // videoId → Set(fn(report))
  const reportsRef = useRef({}); // videoId → last report

  const pendingStartRef = useRef(null); // videoId asked to start before its player exists

  const claim = useCallback((videoId, element) => {
    setClaims((c) => ({ ...c, [videoId]: element }));
  }, []);

  const release = useCallback((videoId, element) => {
    if (pendingStartRef.current === videoId) pendingStartRef.current = null;
    setClaims((c) => {
      if (c[videoId] !== element) return c;
      const next = { ...c };
      delete next[videoId];
      return next;
    });
  }, []);

  const subscribe = useCallback((videoId, listener) => {
    const set = (listenersRef.current[videoId] ??= new Set());
    set.add(listener);
    if (reportsRef.current[videoId]) listener(reportsRef.current[videoId]);
    return () => set.delete(listener);
  }, []);

  const handleReport = useCallback((videoId, report) => {
    reportsRef.current[videoId] = report;
    listenersRef.current[videoId]?.forEach((listener) => listener(report));
  }, []);

  const control = useCallback((videoId, action) => {
    const handle = handlesRef.current[videoId];
    if (handle) handle[action]?.();
    else if (action === "start") pendingStartRef.current = videoId;
  }, []);

  const runPendingStart = useCallback((videoId) => {
    if (pendingStartRef.current !== videoId) return;
    pendingStartRef.current = null;
    handlesRef.current[videoId]?.start();
  }, []);

  // A player that goes away takes its last report with it: a new player for
  // the same video must not inherit an old "playing" (it would start the
  // countdown clock before any picture shows).
  const forget = useCallback((videoId) => {
    delete reportsRef.current[videoId];
  }, []);

  const ids = useMemo(() => [...new Set([...wantedIds, ...Object.keys(claims)])], [wantedIds, claims]);
  const api = useMemo(() => ({ claim, release, subscribe, control }), [claim, release, subscribe, control]);

  return (
    <PoolContext.Provider value={api}>
      {children}
      <div className="pointer-events-none fixed inset-0" style={{ zIndex: POOL_LAYER_Z }} aria-hidden={ids.length === 0}>
        {ids.map((id) => (
          <PoolPlayer
            key={id}
            videoId={id}
            slot={claims[id] ?? null}
            handlesRef={handlesRef}
            zoom={zoom}
            hasBadge={hasBadge}
            labels={labels}
            onReport={handleReport}
            onGone={forget}
            onHandle={runPendingStart}
            onToggle={() => togglePlayback(id, reportsRef, control)}
            onUnclaimed={() => {
              if (reportsRef.current[id]?.status === "playing") control(id, "pause");
            }}
          />
        ))}
      </div>
    </PoolContext.Provider>
  );
}

function togglePlayback(videoId, reportsRef, control) {
  const status = reportsRef.current[videoId]?.status;
  if (status === "playing") control(videoId, "pause");
  else if (status === "paused") control(videoId, "resume");
  else if (status === "ready" || status === "warming" || status === "ended") control(videoId, "start");
}

// An unclaimed player waits off to the side at a normal video size (tiny or
// zero-size players get a low quality from YouTube), fully transparent.
const PARKED = { left: 0, top: 0, width: 640, height: 360 };

function PoolPlayer({ videoId, slot, handlesRef, zoom, hasBadge, labels, onReport, onGone, onHandle, onToggle, onUnclaimed }) {
  const frameRef = useRef(null);
  useEffect(() => () => onGone(videoId), [onGone, videoId]);
  const onUnclaimedRef = useRef(onUnclaimed);
  useEffect(() => {
    onUnclaimedRef.current = onUnclaimed;
  }, [onUnclaimed]);

  // A video taken off screen (next question, other duel trailer) must not
  // keep playing out of sight.
  useEffect(() => {
    if (!slot) onUnclaimedRef.current?.();
  }, [slot]);
  const handleRef = useCallback(
    (handle) => {
      if (handle) {
        handlesRef.current[videoId] = handle;
        onHandle(videoId);
      } else delete handlesRef.current[videoId];
    },
    [handlesRef, videoId, onHandle]
  );

  useFollowSlot(frameRef, slot);

  return (
    <div
      ref={frameRef}
      className={slot ? "pointer-events-auto fixed" : "fixed opacity-0"}
      style={slot ? undefined : PARKED}
    >
      <CroppedYouTube
        ref={handleRef}
        videoId={videoId}
        zoom={zoom}
        hasBadge={hasBadge}
        labels={labels}
        isActive
        onReport={onReport}
        onClick={slot ? onToggle : undefined}
      />
    </div>
  );
}

// Keeps the player exactly over its slot, every frame (the slot moves when
// a split pane is dragged, the window resizes or a modal animates).
function useFollowSlot(frameRef, slot) {
  useEffect(() => {
    const frame = frameRef.current;
    if (!slot || !frame) return undefined;
    let raf = 0;
    let last = "";
    const follow = () => {
      const r = slot.getBoundingClientRect();
      const key = `${r.left},${r.top},${r.width},${r.height}`;
      if (key !== last) {
        last = key;
        Object.assign(frame.style, { left: `${r.left}px`, top: `${r.top}px`, width: `${r.width}px`, height: `${r.height}px` });
      }
      raf = requestAnimationFrame(follow);
    };
    follow();
    return () => cancelAnimationFrame(raf);
  }, [frameRef, slot]);
}

/** Pool access for a slot. Throws if used outside YouTubePoolProvider. */
export function useYouTubePool() {
  const pool = useContext(PoolContext);
  if (!pool) throw new Error("useYouTubePool must be used inside YouTubePoolProvider");
  return pool;
}
