import { useImperativeHandle, useRef } from 'react'
import { getYouTubeId } from '../utils'
import { YouTubeSlot } from '../media/youtube-slot'
import './VideoBox.css'

function FileVideoPlayer({ ref, fileUrl, onPlaying, onPause, disableNativeFullscreen }) {
  const videoRef = useRef(null)
  useImperativeHandle(ref, () => ({
    play: () => videoRef.current?.play(),
    pause: () => videoRef.current?.pause(),
    resume: () => videoRef.current?.play(),
  }), [])
  return (
    <video
      ref={videoRef}
      className="video-box-frame"
      src={fileUrl}
      controls
      // Chromium's native per-video fullscreen only fullscreens the <video>
      // itself, leaving out sibling UI such as the countdown ring. Callers
      // that need more than the video disable it and provide their own.
      controlsList={disableNativeFullscreen ? 'nofullscreen' : undefined}
      preload="auto"
      onPlaying={onPlaying}
      onPause={onPause}
    />
  )
}

/**
 * Shows a question's video: a file from this computer when one is attached
 * (instant, works offline), otherwise the YouTube link through the shared
 * player pool (pre-loaded, cropped, no YouTube title or logo).
 * Ref exposes play()/pause()/resume(). onPlaying fires only once the
 * picture is actually visible, which is what a synced timer should wait for.
 */
export default function VideoBox({ ref, link, fileUrl, onPlaying, onPause, emptyText = 'Aucune vidéo', className = '', disableNativeFullscreen = false }) {
  if (fileUrl) {
    return (
      <div className={`video-box ${className}`}>
        <FileVideoPlayer ref={ref} fileUrl={fileUrl} onPlaying={onPlaying} onPause={onPause} disableNativeFullscreen={disableNativeFullscreen} />
      </div>
    )
  }

  const ytId = getYouTubeId(link)
  if (ytId) {
    return (
      <div className={`video-box ${className}`}>
        <YouTubeSlot ref={ref} videoId={ytId} onPlaying={onPlaying} onPause={onPause} />
      </div>
    )
  }

  return <div className={`video-box-empty ${className}`}>{emptyText}</div>
}
