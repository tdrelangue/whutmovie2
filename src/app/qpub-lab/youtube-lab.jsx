"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { CroppedYouTube } from "@/components/qpub/cropped-youtube";
import { getYouTubeId } from "@/components/qpub/youtube-api";
import { LabControls, LabMetrics, LabSettings } from "./lab-panels";
import { MODES } from "./lab-modes";

// The videos the game actually used (from the old local download folder).
const DEFAULT_IDS = `05eEgXfvFZI 07pPmCfKi3U 0tFaQYSFLuE 5D-aYfrthJc 5Fxa5NuVrqU 5cVMiat8edc 7AgZebTmtiY
7dRaq9lk6bo 96Y24a0cyCE 9oI-940ciDc Am-WRuD6km8 Bg82z3UWLQQ CsZUGoa3JHc DCVG8bJxR7g DbJgOYuapRY
DuWEEKeJLMI E2WViGjaOwo EO9ctKn_Mdc EnZ8L0FRIcg FztU3Kndrxk HO7L75vE-Ro IQbMaBW49nk J2BJzYZxgjk
JInNMEkyPkE JnRGse9PKNk KKMvSGNuGHE L2CyPAKmEng MrImaVAWoAs NMKZ5e5h430 NxlNbcGhCXY PmXgUa9BUGQ
Q00wg4hwH2o RK0yd4LtLdg Ryg9KYXXq0U U18sOypRW8s Z77nfYs433w _dY-kACvfgc a6ZRTlGO1do aAjKywKvcgI
bKn-NdqSkU4 cG_e8k9PILM dJu00a3Jhhk dc80jUxf51I fCrzrKjUtoE fduI1byuG1E gb9jO6cNVqY hVKgY1ilx0Y
jE5dJDgZ644 lXBLv71E3bw njrEbNZcydM nx8-zdCgTCk sO8g8VmFf0M sXCKMNVI5Xw uxAQovDxMK8 v4Qv26IWyGU
xNP_FyUjysk yXulj8Lgcyg`;


function parseIds(text) {
  const ids = text.split(/[\s,]+/).map(getYouTubeId).filter(Boolean);
  return [...new Set(ids)];
}

export function YouTubeLab() {
  const [idsText, setIdsText] = useState(DEFAULT_IDS);
  const [ids, setIds] = useState(() => parseIds(DEFAULT_IDS));
  const [index, setIndex] = useState(0);
  const [mode, setMode] = useState("new");
  const [zoom, setZoom] = useState(1.25);
  const [hasBadge, setHasBadge] = useState(true);
  const [reports, setReports] = useState({});
  const [history, setHistory] = useState([]);
  const activeRef = useRef(null);

  const currentId = ids[index];
  // New mode keeps the next video mounted (hidden) so it is already buffered.
  const mounted = MODES[mode].prewarm ? ids.slice(index, index + 2) : ids.slice(index, index + 1);

  // Time from pressing Start until the picture is actually visible.
  const startAtRef = useRef(null);
  const currentIdRef = useRef(currentId);
  const modeRef = useRef(mode);
  useEffect(() => {
    currentIdRef.current = currentId;
    modeRef.current = mode;
  }, [currentId, mode]);

  const handleReport = useCallback((videoId, report) => {
    setReports((r) => ({ ...r, [videoId]: report }));
    if (videoId !== currentIdRef.current || !report.isRevealed || startAtRef.current === null) return;
    const visibleMs = Math.round(performance.now() - startAtRef.current);
    startAtRef.current = null;
    setHistory((h) => [{ id: videoId, mode: modeRef.current, visibleMs, at: Date.now() }, ...h].slice(0, 30));
  }, []);

  function handleStart(delayMs) {
    const run = () => {
      startAtRef.current = performance.now();
      activeRef.current?.start();
    };
    if (delayMs > 0) setTimeout(run, delayMs);
    else run();
  }

  function handleApplyIds() {
    setIds(parseIds(idsText));
    setIndex(0);
    setReports({});
  }

  function handleShuffle() {
    setIds((list) => [...list].sort(() => Math.random() - 0.5));
    setIndex(0);
    setReports({});
  }

  function handleNext() {
    startAtRef.current = null;
    setIndex((i) => Math.min(i + 1, ids.length - 1));
  }

  function handleModeChange(nextMode) {
    setMode(nextMode);
    setReports({});
  }

  return (
    <div className="fixed inset-0 z-50 flex flex-col gap-3 overflow-y-auto bg-neutral-950 p-4 text-neutral-100">
      <h1 className="text-xl font-semibold">Question pour une Boisson: YouTube test</h1>
      <LabSettings
        mode={mode}
        onModeChange={handleModeChange}
        zoom={zoom}
        onZoomChange={setZoom}
        hasBadge={hasBadge}
        onBadgeChange={setHasBadge}
        idsText={idsText}
        onIdsTextChange={setIdsText}
        onApplyIds={handleApplyIds}
        onShuffle={handleShuffle}
      />
      <div className="relative mx-auto aspect-video w-full max-w-5xl shrink-0 overflow-hidden rounded-lg bg-black">
        {mounted.map((id) => (
          <CroppedYouTube
            key={`${mode}-${id}`}
            ref={id === currentId ? activeRef : undefined}
            videoId={id}
            zoom={zoom}
            prewarm={MODES[mode].prewarm}
            shieldMs={MODES[mode].shieldMs}
            hasBadge={hasBadge && mode === "new"}
            isActive={id === currentId}
            onReport={handleReport}
          />
        ))}
      </div>
      <LabControls
        index={index}
        total={ids.length}
        playerRef={activeRef}
        onStart={handleStart}
        status={reports[currentId]?.status}
        onNext={handleNext}
      />
      <LabMetrics current={reports[currentId]} next={reports[ids[index + 1]]} history={history} mode={mode} />
    </div>
  );
}
