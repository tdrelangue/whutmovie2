'use client'

import { useEffect, useRef, useState } from 'react'
import { openRoom } from '../room/transport'
import { PROTOCOL_VERSION } from '../room/protocol'

const HELLO_EVERY_MS = 2500
const NOT_FOUND_AFTER_MS = 8000
const KEY_STORE = 'qpub_presenter'

// The presenter key arrives after the # of the QR code link. It is kept for
// this tab (a reload stays connected) and removed from the address bar so
// it isn't on screen or in the history.
export function readPresenterAccess() {
  const params = new URLSearchParams(window.location.search)
  const hash = new URLSearchParams(window.location.hash.slice(1))
  const room = params.get('r')?.trim().toUpperCase() ?? ''
  const fromHash = hash.get('k') ?? ''
  if (/^[a-f0-9]{32}$/.test(fromHash) && room) {
    sessionStorage.setItem(KEY_STORE, JSON.stringify({ room, key: fromHash }))
    window.history.replaceState(null, '', `${window.location.pathname}?r=${room}`)
    return { room, key: fromHash }
  }
  try {
    const saved = JSON.parse(sessionStorage.getItem(KEY_STORE) ?? 'null')
    if (saved?.room === room && /^[a-f0-9]{32}$/.test(saved.key ?? '')) return saved
  } catch { /* nothing saved */ }
  return null
}

export function usePresenterRoom(access) {
  const [state, setState] = useState(null)
  const [status, setStatus] = useState('idle')
  const [error, setError] = useState(null)
  const [isNotFound, setIsNotFound] = useState(false)
  const linkRef = useRef(null)
  const hasStateRef = useRef(false)

  useEffect(() => {
    if (!access) return undefined
    let isCancelled = false
    const unsubscribers = []
    const timers = []
    const sayHello = () => linkRef.current?.publish('cmd', { type: 'hello' })

    function handleState(next) {
      if (next?.type !== 'pstate' || next.v !== PROTOCOL_VERSION) return
      hasStateRef.current = true
      setIsNotFound(false)
      setState(next)
    }

    function handleStatus(next) {
      setStatus(next)
      if (next === 'connected') sayHello()
    }

    async function connect() {
      setStatus('connecting')
      try {
        const link = await openRoom({ role: 'presenter', room: access.room, presenterKey: access.key })
        if (isCancelled) { link.close(); return }
        linkRef.current = link
        unsubscribers.push(link.subscribe('pstate', handleState))
        unsubscribers.push(link.onStatus(handleStatus))
        timers.push(setInterval(() => { if (!hasStateRef.current) sayHello() }, HELLO_EVERY_MS))
        timers.push(setTimeout(() => { if (!hasStateRef.current) setIsNotFound(true) }, NOT_FOUND_AFTER_MS))
      } catch (err) {
        if (isCancelled) return
        setStatus('failed')
        setError(err instanceof Error ? err.message : 'Connexion impossible.')
      }
    }

    connect()
    return () => {
      isCancelled = true
      unsubscribers.forEach(unsubscribe => unsubscribe())
      timers.forEach(timer => { clearInterval(timer); clearTimeout(timer) })
      linkRef.current?.close()
      linkRef.current = null
    }
  }, [access])

  const send = (command) => linkRef.current?.publish('cmd', command)

  return { state, status, error, isNotFound, send }
}
