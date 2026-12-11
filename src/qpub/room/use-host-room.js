'use client'

import { useEffect, useRef, useState } from 'react'
import { getHostKey, openRoom } from './transport'
import { isFromSender, parseInbound } from './protocol'
import { parsePresenterCommand } from './presenter-protocol'

// The laptop's side of the room. Opens once phones are wanted, publishes
// every new player state and presenter state, answers "hello" with the
// latest one, and passes checked messages to onMessage / onCommand.
export function useHostRoom({ isWanted, phoneState, presenterState, onMessage, onCommand }) {
  const [link, setLink] = useState(null)
  const [status, setStatus] = useState('idle')
  const [error, setError] = useState(null)
  const [attempt, setAttempt] = useState(0)
  const stateRef = useRef(phoneState)
  const presenterStateRef = useRef(presenterState)
  const onMessageRef = useRef(onMessage)
  const onCommandRef = useRef(onCommand)

  useEffect(() => {
    stateRef.current = phoneState
    presenterStateRef.current = presenterState
    onMessageRef.current = onMessage
    onCommandRef.current = onCommand
  })

  useEffect(() => {
    if (!isWanted) return undefined
    let opened = null
    let isCancelled = false
    const unsubscribers = []

    // A phone may only speak for itself: its message must come from the
    // Ably client its token was made for (the token route gives "p-<playerId>").
    function handleInbound(raw, senderId) {
      const message = parseInbound(raw)
      if (!message || !isFromSender(message.playerId, senderId, opened?.mode)) return
      if (message.type === 'hello') opened?.publish('state', stateRef.current)
      onMessageRef.current?.(message)
    }

    function handleCommand(raw) {
      const command = parsePresenterCommand(raw)
      if (!command) return
      if (command.type === 'hello') opened?.publish('pstate', presenterStateRef.current)
      else onCommandRef.current?.(command)
    }

    async function connect() {
      setStatus('connecting')
      setError(null)
      try {
        opened = await openRoom({ role: 'host', hostKey: getHostKey() })
        if (isCancelled) { opened.close(); return }
        unsubscribers.push(opened.onStatus(setStatus))
        unsubscribers.push(opened.subscribe('in', handleInbound))
        unsubscribers.push(opened.subscribe('cmd', handleCommand))
        setLink(opened)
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
      opened?.close()
      setLink(null)
    }
  }, [isWanted, attempt])

  useEffect(() => {
    if (link && phoneState) link.publish('state', phoneState)
  }, [link, phoneState])

  useEffect(() => {
    if (link && presenterState) link.publish('pstate', presenterState)
  }, [link, presenterState])

  return {
    room: link?.room ?? null,
    presenterKey: link?.presenterKey ?? null,
    mode: link?.mode ?? null,
    status,
    error,
    retry: () => setAttempt(n => n + 1),
  }
}
