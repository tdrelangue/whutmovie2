'use client'

import { useEffect, useId, useRef } from 'react'

const FOCUSABLE = 'button:not([disabled]), input:not([disabled]), select, textarea, [href], [tabindex]:not([tabindex="-1"])'

/**
 * A dialog over the page: Escape or a click outside closes it, focus moves
 * into it when it opens and goes back where it was when it closes.
 * `title` is shown in the header and names the dialog for screen readers.
 */
export default function Modal({ title, onClose, className = '', boxStyle, headActions = null, closeLabel, children }) {
  const titleId = useId()
  const boxRef = useRef(null)
  const onCloseRef = useRef(onClose)
  useEffect(() => { onCloseRef.current = onClose })

  useEffect(() => {
    const previous = document.activeElement
    const box = boxRef.current
    const first = box?.querySelector('[autofocus]') ?? box?.querySelector(FOCUSABLE)
    first?.focus()
    function handleKey(event) {
      if (event.key === 'Escape') onCloseRef.current()
    }
    window.addEventListener('keydown', handleKey)
    return () => {
      window.removeEventListener('keydown', handleKey)
      if (previous instanceof HTMLElement) previous.focus()
    }
  }, [])

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div ref={boxRef} className={`modal-box ${className}`} style={boxStyle} role="dialog" aria-modal="true"
        aria-labelledby={titleId} onClick={e => e.stopPropagation()}>
        <div className="modal-head">
          <span className="modal-title" id={titleId}>{title}</span>
          <div className="modal-head-actions">
            {headActions}
            <button type="button" className="icon-btn" onClick={onClose} aria-label={closeLabel}>✕</button>
          </div>
        </div>
        {children}
      </div>
    </div>
  )
}
