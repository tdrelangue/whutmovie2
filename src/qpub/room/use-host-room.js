'use client'

import { useEffect, useRef, useState } from 'react'
import { getHostKey, openRoom } from './transport'
import { parseInbound } from './protocol'

// The laptop's side of the room. Opens once phones are wanted, publishes
// every new phone state, answers "hello" with the latest state and passes
// checked phone messages to onMessage.
export function useHostRoom({ isWanted, phoneState, onMessage }) {
  const [link, setLink] = useState(null)
  const [status, setStatus] = useState('idle')
  const [error, setError] = useState(null)
  const [attempt, setAttempt] = useState(0)
  const stateRef = useRef(phoneState)
  const onMessageRef = useRef(onMessage)

  useEffect(() => {
    stateRef.current = phoneState
    onMessageRef.current = onMessage
  })

  useEffect(() => {
    if (!isWanted) return undefined
    let opened = null
    let isCancelled = false
    const unsubscribers = []

    function handleInbound(raw) {
      const message = parseInbound(raw)
      if (!message) return
      if (message.type === 'hello') opened?.publish('state', stateRef.current)
      onMessageRef.current?.(message)
    }

    async function connect() {
      setStatus('connecting')
      setError(null)
      try {
        opened = await openRoom({ role: 'host', hostKey: getHostKey() })
        if (isCancelled) { opened.close(); return }
        unsubscribers.push(opened.onStatus(setStatus))
        unsubscribers.push(opened.subscribe('in', handleInbound))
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

  return {
    room: link?.room ?? null,
    mode: link?.mode ?? null,
    status,
    error,
    retry: () => setAttempt(n => n + 1),
  }
}
