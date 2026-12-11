import { useEffect } from 'react'
import { getYouTubeId } from '../utils'
import { probeVideoDuration, probeYouTubeDuration } from '../media/local-media'

/**
 * Countdown rounds tie the point timer to the video's real length, so the
 * duration is read from the video itself (the attached file first, else
 * the YouTube link) and never typed by hand.
 */
export function useCountdownDuration(round, question, patch) {
  const isCountdown = round.type === 'countdown'
  const fileUrl = question.fileUrl
  const ytId = getYouTubeId(question.link)

  useEffect(() => {
    if (!isCountdown || (!fileUrl && !ytId)) return undefined
    let isCancelled = false
    const probe = fileUrl ? probeVideoDuration(fileUrl) : probeYouTubeDuration(ytId)
    probe
      .then((duration) => {
        if (!isCancelled && duration > 0) patch({ duration: Math.round(duration) })
      })
      .catch(() => {}) // the duration field stays editable as a fallback
    return () => { isCancelled = true }
    // patch is recreated every render; only the video source matters here.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isCountdown, fileUrl, ytId])
}
