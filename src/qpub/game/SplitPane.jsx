import { useEffect, useRef } from 'react'
import './SplitPane.css'

/**
 * Two-pane layout for a question's media block + controls block, split by
 * one shared, draggable boundary — not two independent sizes. In live
 * gameplay it just renders the static split (no handle); in the admin
 * layout editor (`editable`), dragging the handle updates `splitPct` live
 * via `onResize`. `orientation` picks stacked (column: media top) or
 * side-by-side (row: media left).
 */
export default function SplitPane({ orientation = 'column', splitPct = 70, editable = false, onResize, media, controls }) {
  const containerRef = useRef(null)
  const draggingRef = useRef(false)
  const isRow = orientation === 'row'

  useEffect(() => {
    if (!editable) return
    const onMove = (e) => {
      if (!draggingRef.current || !containerRef.current) return
      const rect = containerRef.current.getBoundingClientRect()
      const pct = isRow
        ? ((e.clientX - rect.left) / rect.width) * 100
        : ((e.clientY - rect.top) / rect.height) * 100
      onResize(Math.round(Math.min(88, Math.max(12, pct))))
    }
    const onUp = () => { draggingRef.current = false }
    window.addEventListener('mousemove', onMove)
    window.addEventListener('mouseup', onUp)
    return () => {
      window.removeEventListener('mousemove', onMove)
      window.removeEventListener('mouseup', onUp)
    }
  }, [editable, isRow, onResize])

  const template = editable ? `${splitPct}% 10px ${100 - splitPct}%` : `${splitPct}% ${100 - splitPct}%`

  return (
    <div
      ref={containerRef}
      className={`split-pane ${isRow ? 'split-pane--row' : 'split-pane--col'} ${editable ? '' : 'split-pane--gapped'}`}
      style={{ [isRow ? 'gridTemplateColumns' : 'gridTemplateRows']: template }}
    >
      <div className="split-pane-media">{media}</div>
      {editable && (
        <div
          className={`split-pane-handle ${isRow ? 'is-row' : 'is-col'}`}
          onMouseDown={(e) => { e.preventDefault(); draggingRef.current = true }}
        />
      )}
      <div className="split-pane-controls">{controls}</div>
    </div>
  )
}
