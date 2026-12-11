import { useEffect, useRef } from 'react'
import './StageFrame.css'

/**
 * Wraps a question's whole stage in a centered box whose width is
 * adjustable — some question types read better narrow and centered
 * (synopsis text), others want the full width (a wide-but-short screen
 * showing a countdown round's side-by-side video/buzzer split). In the
 * admin layout editor (`editable`), dragging either edge resizes the box
 * symmetrically about center; in live gameplay it's just the static
 * configured width, no handles.
 */
export default function StageFrame({ widthPct = 100, editable = false, onResize, className = '', children }) {
  const outerRef = useRef(null)
  const draggingRef = useRef(false)

  useEffect(() => {
    if (!editable) return
    const onMove = (e) => {
      if (!draggingRef.current || !outerRef.current) return
      const rect = outerRef.current.getBoundingClientRect()
      const center = rect.left + rect.width / 2
      const halfPct = (Math.abs(e.clientX - center) / rect.width) * 100
      onResize(Math.round(Math.min(100, Math.max(30, halfPct * 2))))
    }
    const onUp = () => { draggingRef.current = false }
    window.addEventListener('mousemove', onMove)
    window.addEventListener('mouseup', onUp)
    return () => {
      window.removeEventListener('mousemove', onMove)
      window.removeEventListener('mouseup', onUp)
    }
  }, [editable, onResize])

  return (
    <div ref={outerRef} className="stage-frame">
      <div className={`stage-frame-inner ${className}`} style={{ width: `${widthPct}%` }}>
        {children}
      </div>
      {editable && (
        <>
          <div
            className="stage-frame-edge"
            style={{ left: `calc(50% - ${widthPct / 2}%)` }}
            onMouseDown={(e) => { e.preventDefault(); draggingRef.current = true }}
          />
          <div
            className="stage-frame-edge"
            style={{ left: `calc(50% + ${widthPct / 2}%)` }}
            onMouseDown={(e) => { e.preventDefault(); draggingRef.current = true }}
          />
        </>
      )}
    </div>
  )
}
