'use client'

import { createContext, useContext, useEffect, useMemo, useRef } from 'react'

// Lets the presenter's phone start, pause and resume the videos on the
// laptop. Every VideoBox on screen registers here with a role ('main' for
// the question's video, 'trailer' for the trailer shown after the answer)
// and reports whether it is playing.
//
// status: 'playing' (a video is playing), 'paused' (one was played, then
// paused) or 'idle' (nothing started yet).

const MediaRemoteContext = createContext(null)

function computeStatus(entries) {
  const states = [...entries.values()].map(entry => entry.state)
  if (states.includes('playing')) return 'playing'
  if (states.includes('paused')) return 'paused'
  return 'idle'
}

export function MediaRemoteProvider({ remoteRef, onStatus, children }) {
  const entriesRef = useRef(new Map())
  const onStatusRef = useRef(onStatus)
  useEffect(() => { onStatusRef.current = onStatus })

  const registry = useMemo(() => {
    const notify = () => onStatusRef.current?.(computeStatus(entriesRef.current))
    return {
      register: (key, entry) => { entriesRef.current.set(key, entry); notify() },
      unregister: (key) => { entriesRef.current.delete(key); notify() },
      notify,
    }
  }, [])

  useEffect(() => {
    const entries = () => [...entriesRef.current.values()]
    remoteRef.current = {
      start: (role) => entries().find(entry => entry.role === role)?.controls.start(),
      pauseAll: () => entries().filter(entry => entry.state === 'playing').forEach(entry => entry.controls.pause()),
      resume: () => entries().find(entry => entry.state === 'paused')?.controls.resume(),
    }
  }, [remoteRef])

  return <MediaRemoteContext.Provider value={registry}>{children}</MediaRemoteContext.Provider>
}

let nextKey = 0

// For VideoBox: registers one video while it is on screen. Returns
// callbacks to wire to the player's onPlaying / onPause.
export function useMediaRemoteEntry(role, controlsRef) {
  const registry = useContext(MediaRemoteContext)
  const entryRef = useRef(null)

  useEffect(() => {
    if (!registry || !role) return undefined
    const key = `v${nextKey += 1}`
    const entry = {
      role,
      state: 'idle',
      controls: {
        start: () => controlsRef.current?.play(),
        pause: () => controlsRef.current?.pause(),
        resume: () => controlsRef.current?.resume(),
      },
    }
    entryRef.current = entry
    registry.register(key, entry)
    return () => { entryRef.current = null; registry.unregister(key) }
  }, [registry, role, controlsRef])

  const setState = (state) => {
    if (!entryRef.current || entryRef.current.state === state) return
    entryRef.current.state = state
    registry?.notify()
  }

  return {
    handlePlaying: () => setState('playing'),
    handlePause: () => setState('paused'),
  }
}
