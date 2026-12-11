"use client";

import { MODES } from "./lab-modes";

const BUTTON = "rounded-md border border-neutral-700 px-3 py-2 text-sm hover:bg-neutral-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-neutral-300 disabled:opacity-40";
const PRIMARY = "rounded-md bg-red-800 px-4 py-2 text-sm font-semibold hover:bg-red-700 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-neutral-300 disabled:opacity-40";

export function LabSettings({ mode, onModeChange, zoom, onZoomChange, hasBadge, onBadgeChange, idsText, onIdsTextChange, onApplyIds, onShuffle }) {
  return (
    <section className="flex flex-wrap items-end gap-4 text-sm">
      <fieldset className="flex gap-3">
        <legend className="mb-1 text-neutral-400">Player</legend>
        {Object.entries(MODES).map(([key, m]) => (
          <label key={key} className="flex items-center gap-1">
            <input type="radio" name="mode" checked={mode === key} onChange={() => onModeChange(key)} />
            {m.label}
          </label>
        ))}
      </fieldset>
      <label className="flex flex-col gap-1">
        <span className="text-neutral-400">Crop zoom: {zoom.toFixed(2)}×</span>
        <input type="range" min="1" max="1.6" step="0.05" value={zoom} onChange={(e) => onZoomChange(Number(e.target.value))} />
      </label>
      <label className="flex items-center gap-1">
        <input type="checkbox" checked={hasBadge} onChange={(e) => onBadgeChange(e.target.checked)} />
        Cover YouTube&apos;s pause symbol with a 🍺 badge
      </label>
      <details className="min-w-64 flex-1">
        <summary className="cursor-pointer text-neutral-400">Video list (links or IDs)</summary>
        <textarea
          className="mt-2 h-24 w-full rounded-md bg-neutral-900 p-2 font-mono text-xs"
          value={idsText}
          onChange={(e) => onIdsTextChange(e.target.value)}
        />
        <button type="button" className={BUTTON} onClick={onApplyIds}>Use this list</button>
      </details>
      <button type="button" className={BUTTON} onClick={onShuffle}>Shuffle</button>
    </section>
  );
}

export function LabControls({ index, total, playerRef, onStart, status, onNext }) {
  const isPlaying = status === "playing";
  const canStart = status === "ready" || status === "warming" || status === "loading";
  return (
    <section className="flex flex-wrap items-center justify-center gap-3">
      <button type="button" className={PRIMARY} disabled={!canStart} onClick={() => onStart(0)}>
        ▶ Start
      </button>
      <button type="button" className={BUTTON} disabled={!canStart} onClick={() => onStart(3000)}>
        Start in 3 s (like from a phone)
      </button>
      <button
        type="button"
        className={BUTTON}
        disabled={!isPlaying && status !== "paused"}
        onClick={() => (isPlaying ? playerRef.current?.pause() : playerRef.current?.resume())}
      >
        {isPlaying ? "Pause" : "Resume"}
      </button>
      <button type="button" className={BUTTON} disabled={index >= total - 1} onClick={onNext}>
        Next video →
      </button>
      <span className="text-sm text-neutral-400">
        {index + 1} / {total}
      </span>
    </section>
  );
}

function formatMs(ms) {
  return ms === undefined ? "–" : `${(ms / 1000).toFixed(2)} s`;
}

export function LabMetrics({ current, next, history, mode }) {
  const done = history.filter((h) => h.mode === mode);
  const average = done.length ? done.reduce((sum, h) => sum + h.visibleMs, 0) / done.length : undefined;
  return (
    <section className="mx-auto grid w-full max-w-5xl gap-4 text-sm sm:grid-cols-3">
      <div className="rounded-md bg-neutral-900 p-3">
        <h2 className="mb-1 font-semibold">This video</h2>
        <p>Status: {current?.status ?? "–"} {current?.error && <span className="text-red-400">({current.error})</span>}</p>
        <p>Player ready after: {formatMs(current?.timings?.readyMs)}</p>
        <p>Pre-loaded after: {formatMs(current?.timings?.warmMs)}</p>
      </div>
      <div className="rounded-md bg-neutral-900 p-3">
        <h2 className="mb-1 font-semibold">Next video</h2>
        <p>Status: {next?.status ?? "not loaded"} {next?.error && <span className="text-red-400">({next.error})</span>}</p>
        <p>Pre-loaded after: {formatMs(next?.timings?.warmMs)}</p>
      </div>
      <div className="rounded-md bg-neutral-900 p-3">
        <h2 className="mb-1 font-semibold">Start → picture visible</h2>
        <p>Average ({MODES[mode].label.split(":")[0]}): {formatMs(average)}</p>
        <ol className="mt-1 max-h-28 overflow-y-auto font-mono text-xs text-neutral-400">
          {history.map((h) => (
            <li key={h.at}>
              {h.id} · {h.mode} · {formatMs(h.visibleMs)}
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
