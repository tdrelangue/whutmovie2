'use client'

import { useEffect, useRef, useState } from 'react'
import { getPlayerId, openRoom } from '../room/transport'
import { PROTOCOL_VERSION } from '../room/protocol'

const HELLO_EVERY_MS = 2500
const NOT_FOUND_AFTER_MS = 8000

// The phone's side of the room: connects, keeps asking for the state until
// the laptop answers, then follows every state it publishes.
export function usePlayerRoom(room) {
  const [playerId, setPlayerId] = useState(null)
  const [state, setState] = useState(null)
  const [status, setStatus] = useState('idle')
  const [error, setError] = useState(null)
  const [isNotFound, setIsNotFound] = useState(false)
  const linkRef = useRef(null)
  const hasStateRef = useRef(false)

  useEffect(() => {
    if (!room) return undefined
    const id = getPlayerId()
    setPlayerId(id)
    let isCancelled = false
    const unsubscribers = []
    const timers = []

    const sayHello = () => linkRef.current?.publish('in', { type: 'hello', playerId: id })

    function handleState(next) {
      if (next?.type !== 'state' || next.v !== PROTOCOL_VERSION) return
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
        const link = await openRoom({ role: 'player', room, playerId: id })
        if (isCancelled) { link.close(); return }
        linkRef.current = link
        unsubscribers.push(link.subscribe('state', handleState))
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
  }, [room])

  const send = (message) => {
    if (playerId) linkRef.current?.publish('in', { ...message, playerId })
  }

  return { playerId, state, status, error, isNotFound, send }
}
