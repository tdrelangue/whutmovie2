import { useImperativeHandle, useRef } from 'react'
import { getYouTubeId } from '../utils'
import { YouTubeSlot } from '../media/youtube-slot'
import { useMediaRemoteEntry } from '../media/media-remote'
import { useLang } from '../i18n/lang'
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
 * remoteRole names the video for the presenter's phone ('main', 'trailer');
 * null keeps it out of the remote (the countdown drives its own video).
 */
export default function VideoBox({ ref, link, fileUrl, onPlaying, onPause, emptyText = null, className = '', disableNativeFullscreen = false, remoteRole = 'main' }) {
  const { t } = useLang()
  const playerRef = useRef(null)
  const ytId = fileUrl ? null : getYouTubeId(link)
  const hasVideo = Boolean(fileUrl || ytId)
  const remote = useMediaRemoteEntry(hasVideo ? remoteRole : null, playerRef)
  useImperativeHandle(ref, () => ({
    play: () => playerRef.current?.play(),
    pause: () => playerRef.current?.pause(),
    resume: () => playerRef.current?.resume(),
  }), [])

  const handlePlaying = () => { remote.handlePlaying(); onPlaying?.() }
  const handlePause = () => { remote.handlePause(); onPause?.() }

  if (fileUrl) {
    return (
      <div className={`video-box ${className}`}>
        <FileVideoPlayer ref={playerRef} fileUrl={fileUrl} onPlaying={handlePlaying} onPause={handlePause} disableNativeFullscreen={disableNativeFullscreen} />
      </div>
    )
  }

  if (ytId) {
    return (
      <div className={`video-box ${className}`}>
        <YouTubeSlot ref={playerRef} videoId={ytId} onPlaying={handlePlaying} onPause={handlePause} />
      </div>
    )
  }

  return <div className={`video-box-empty ${className}`}>{emptyText ?? t('Aucune vidéo')}</div>
}
