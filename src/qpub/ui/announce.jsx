'use client'

import { createContext, useContext, useEffect, useState } from 'react'

// Phones change screen on their own (question opens, a team has the hand,
// the result): a screen reader must hear it. One live region stays mounted
// for the whole page; each screen says what to announce with <Announce>.
const AnnounceContext = createContext(() => {})

export function Announcer({ children }) {
  const [message, setMessage] = useState('')
  return (
    <AnnounceContext.Provider value={setMessage}>
      {children}
      <div className="sr-only" role="status" aria-live="polite" aria-atomic="true">{message}</div>
    </AnnounceContext.Provider>
  )
}

export function Announce({ text }) {
  const announce = useContext(AnnounceContext)
  useEffect(() => { announce(text) }, [announce, text])
  return null
}
