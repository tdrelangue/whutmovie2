import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { makeStyle, DEFAULT_LAYOUT } from '../utils'
import VideoBox from './VideoBox'
import AnswerMedia from './AnswerMedia'
import { useLang } from '../i18n/lang'
import SplitPane from './SplitPane'
import StageFrame from './StageFrame'
import './CountdownQ.css'

function Ring({ current, max }) {
  const display = Math.ceil(current)
  const R = 72
  const circ = 2 * Math.PI * R
  const ratio = max > 0 ? current / max : 0
  const color = ratio > 0.6 ? '#00FF88' : ratio > 0.3 ? '#FFE600' : '#FF1144'
  const offset = circ * (1 - ratio)

  return (
    <svg viewBox="0 0 184 184" width="184" height="184" className="cd-ring-svg">
      {/* Track */}
      <circle cx="92" cy="92" r={R} fill="none" stroke="rgba(255,255,255,0.05)" strokeWidth="14" />
      {/* Arc */}
      <circle
        cx="92" cy="92" r={R}
        fill="none"
        stroke={color}
        strokeWidth="14"
        strokeLinecap="round"
        strokeDasharray={circ}
        strokeDashoffset={offset}
        transform="rotate(-90 92 92)"
        style={{
          filter: `drop-shadow(0 0 10px ${color})`,
          transition: 'stroke-dashoffset .08s linear, stroke .3s ease',
        }}
      />
      {/* Value */}
      <text x="92" y="88" textAnchor="middle" dominantBaseline="middle"
        fill={color} fontFamily="'Bangers', cursive" fontSize="54"
        style={{ filter: `drop-shadow(0 0 7px ${color})` }}
      >{display}</text>
      <text x="92" y="124" textAnchor="middle"
        fill="rgba(255,255,255,0.28)" fontFamily="'Oswald', sans-serif" fontSize="11" letterSpacing="3"
      >POINTS</text>
    </svg>
  )
}

// The ring moves ten times a second: smooth to the eye, and the whole game
// screen doesn't redraw at 20 Hz while YouTube is decoding.
const TICK_MS = 100

export default function CountdownQ({
  question, round,
  questionPhase, questionResult, buzzedTeamId,
  teams, drinkingMode,
  cdRunning, cdFrozen, cdCurrentPoints,
  isLastQuestion, isLastRound,
  onSetCdCurrentPoints,
  onStart, onBuzz, onJudge, onSkip, onRejectBuzz, onStartCountdown, onAdvance,
  layout = DEFAULT_LAYOUT,
}) {
  const startTimeRef   = useRef(null)
  const startPtsRef    = useRef(cdCurrentPoints)
  const { t } = useLang()
  const intervalRef    = useRef(null)
  const videoRef        = useRef(null)
  const videoWrapRef    = useRef(null)
  const [isFullscreen, setIsFullscreen] = useState(false)

  // Fullscreen covers the whole game root, not just the video box: the
  // YouTube player lives in a layer of the game root (see media/
  // youtube-pool.jsx), so fullscreening only the box would leave it out.
  // While fullscreen the video box fills the screen (.is-fullscreen) and
  // the ring is portaled to the root so it floats above the video.
  const gameRoot = () => videoWrapRef.current?.closest('.qpub-root') ?? null
  // Kept apart from the video ref: on unmount React has already cleared that one.
  const fullscreenRootRef = useRef(null)

  useEffect(() => {
    const onFsChange = () => setIsFullscreen(document.fullscreenElement !== null && document.fullscreenElement === gameRoot())
    document.addEventListener('fullscreenchange', onFsChange)
    return () => {
      document.removeEventListener('fullscreenchange', onFsChange)
    }
  }, [])

  // Leaving the question while fullscreen leaves fullscreen too.
  useEffect(() => () => {
    const root = fullscreenRootRef.current
    if (root && document.fullscreenElement === root) document.exitFullscreen().catch(() => {})
  }, [])

  const toggleFullscreen = () => {
    if (document.fullscreenElement) {
      document.exitFullscreen().catch(() => {})
      return
    }
    fullscreenRootRef.current = gameRoot()
    fullscreenRootRef.current?.requestFullscreen().catch(() => {})
  }
  // The points-timer must not start on the click that *requests* playback —
  // it has to wait for the video to actually be visible to players (past
  // buffering / the YouTube brand-flash shield), or the clock burns time
  // nobody could see. VideoBox's onPlaying only fires at that real moment.
  const [videoPlaying, setVideoPlaying] = useState(false)

  const displayPts    = Math.ceil(cdCurrentPoints)
  const timedOut      = cdCurrentPoints <= 0
  const buzzedTeam    = teams.find(t => t.id === buzzedTeamId)
  const isRevealing   = questionPhase === 'revealing'

  const handleStart = () => {
    onStart()
    onStartCountdown()
  }

  // Video and timer always move together: playing whenever the countdown is
  // actually ticking, paused the instant a team buzzes (freezing the score),
  // resumed together on "reprendre". No separate video-only control needed.
  useEffect(() => {
    const vb = videoRef.current
    if (!vb) return
    if (questionPhase === 'playing' && cdRunning && !cdFrozen) vb.play()
    else vb.pause()
  }, [questionPhase, cdRunning, cdFrozen])

  // Timer engine — gated on videoPlaying, not just cdRunning, so it only
  // ticks while the video is genuinely on screen.
  useEffect(() => {
    clearInterval(intervalRef.current)
    if (!cdRunning || cdFrozen || !videoPlaying) return

    const timePerPt = (question.duration * 1000) / question.maxPoints
    startTimeRef.current  = Date.now()
    startPtsRef.current   = cdCurrentPoints

    intervalRef.current = setInterval(() => {
      const elapsed  = Date.now() - startTimeRef.current
      const dropped  = elapsed / timePerPt
      const newVal   = Math.max(0, startPtsRef.current - dropped)
      onSetCdCurrentPoints(newVal)
      if (newVal <= 0) {
        clearInterval(intervalRef.current)
        // Round's allotted time is up — stop the clip here rather than
        // letting it keep playing to its full native length. This is what
        // makes `duration` an actual cap, not just a scoring-speed knob.
        videoRef.current?.pause()
      }
    }, TICK_MS)

    return () => clearInterval(intervalRef.current)
  }, [cdRunning, cdFrozen, videoPlaying]) // eslint-disable-line react-hooks/exhaustive-deps

  // Number-key shortcuts to buzz for a team by creation order (1 = first
  // team created, …, 0 = tenth) — lets the game master buzz from the
  // numpad instead of clicking, while eligibility mirrors the on-screen
  // buzz panel exactly (same phase/timeout gate).
  useEffect(() => {
    const buzzEligible = questionPhase === 'playing' && !timedOut
    if (!buzzEligible) return

    const handleKeyDown = (e) => {
      const tag = document.activeElement?.tagName
      if (tag === 'INPUT' || tag === 'TEXTAREA') return
      const digit = /^Numpad(\d)$/.exec(e.code)?.[1] ?? (/^\d$/.test(e.key) ? e.key : null)
      if (digit === null) return
      const idx = digit === '0' ? 9 : Number(digit) - 1
      const team = teams[idx]
      if (team) onBuzz(team.id)
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [questionPhase, timedOut, teams, onBuzz])

  const nextLabel = isLastQuestion && isLastRound ? t('🏆 Voir les résultats')
                  : isLastQuestion ? t('→ Round suivant')
                  : t('→ Question suivante')

  // Defined once, rendered in one of two places: normally as a static block
  // in the controls pane (the real right-hand zone), or — while fullscreen —
  // portaled into the video wrapper so it floats over the video instead of
  // disappearing with it (native fullscreen only keeps the <video>'s own
  // subtree, and by then this block has moved out of it).
  const ringBlock = (
    <div className="cdq-ring-panel">
      <button type="button" className="cdq-fullscreen-btn" onClick={toggleFullscreen} aria-pressed={isFullscreen}
        aria-label={isFullscreen ? t('Quitter le plein écran') : t('Plein écran')} title={isFullscreen ? t('Quitter le plein écran') : t('Plein écran')}>
        <span aria-hidden="true">{isFullscreen ? '✕' : '⛶'}</span>
      </button>
      <Ring current={cdCurrentPoints} max={question.maxPoints} />

      {questionPhase === 'idle' && (
        <button className="cdq-btn start" onClick={handleStart}>{t('▶ Lancer')}</button>
      )}
      {questionPhase === 'playing' && cdRunning && !timedOut && (
        <p className="cdq-hint">{t('Buzzez pour figer les points !')}</p>
      )}
      {/* Paused from the presenter's phone: video and points wait together. */}
      {questionPhase === 'playing' && !cdRunning && !cdFrozen && !timedOut && (
        <>
          <p className="cdq-hint">{t('⏸ En pause')}</p>
          <button className="cdq-btn start" onClick={onStartCountdown}>{t('▶ Reprendre')}</button>
        </>
      )}
      {questionPhase === 'playing' && timedOut && (
        <div className="cdq-timeout">
          <div className="cdq-timeout-val">{t('ZÉRO')}</div>
          <div className="cdq-timeout-sub">{t('Personne n\'a buzzé à temps')}</div>
          <button className="cdq-btn reveal" onClick={onSkip}>{t('Révéler')}</button>
        </div>
      )}
    </div>
  )

  return (
    <StageFrame widthPct={layout.widthPct ?? 100} editable={layout.editable} onResize={layout.onResizeWidth} className="cdq">
      <SplitPane
        orientation={layout.orientation} splitPct={layout.splitPct}
        editable={layout.editable} onResize={layout.onResize}
        media={
          <div className={`cdq-video-wrap ${isFullscreen ? 'is-fullscreen' : ''}`} ref={videoWrapRef}>
            <AnswerMedia question={question} isRevealed={isRevealing}>
              <VideoBox
                ref={videoRef}
                link={question.link} fileUrl={question.fileUrl}
                onPlaying={() => setVideoPlaying(true)}
                onPause={() => setVideoPlaying(false)}
                emptyText={t('Aucune vidéo chargée')}
                disableNativeFullscreen
                remoteRole={null}
              />
            </AnswerMedia>
          </div>
        }
        controls={<>
          {!isFullscreen && ringBlock}
          {/* Buzz panel */}
          {questionPhase === 'playing' && !timedOut && (
            <div className="cdq-buzz-panel">
              <div className="buzz-label">{t('BUZZER !')}</div>
              <div className="buzz-buttons">
                {teams.map(team => (
                  <button
                    key={team.id}
                    className="buzz-btn"
                    style={makeStyle(team.color)}
                    onClick={() => onBuzz(team.id)}
                  >{team.name}</button>
                ))}
              </div>
              <button className="reveal-link" onClick={onSkip}>{t('Révéler sans buzz')}</button>
            </div>
          )}

          {/* Judge panel */}
          {questionPhase === 'buzzed' && buzzedTeam && (
            <div className="cdq-judge">
              <div className="frozen-display">
                <span className="frozen-label">{t('FIGÉ À')}</span>
                <span className="frozen-val" style={{ color: cdCurrentPoints > question.maxPoints * .3 ? '#FFE600' : '#FF1144' }}>
                  {displayPts}
                </span>
                <span className="frozen-unit">pt{displayPts !== 1 ? 's' : ''}</span>
              </div>
              <div className="judge-team" style={makeStyle(buzzedTeam.color)}>{t('{team} a buzzé !', { team: buzzedTeam.name })}</div>
              <div className="judge-buttons">
                <button className="judge-btn correct" onClick={() => onJudge(true, displayPts)}>{t('✓ CORRECT')}</button>
                <button className="judge-btn wrong"   onClick={onRejectBuzz}>{t('✗ FAUX — reprendre')}</button>
              </div>
            </div>
          )}

          {/* Result */}
          {isRevealing && (
            <div className="cdq-result" style={{ animation: 'slide-up .3s ease-out' }}>
              {questionResult ? (
                <div className={`verdict ${questionResult.correct ? 'correct' : 'wrong'}`}>
                  {questionResult.correct
                    ? t(questionResult.points === 1 ? '✓ {team} marque {n} pt !' : '✓ {team} marque {n} pts !', { team: buzzedTeam?.name, n: questionResult.points })
                    : t('✗ Raté !')}
                </div>
              ) : (
                <div className="verdict nobuzz">{t('Aucune équipe n\'a répondu')}</div>
              )}

              {question.hint && (
                <div className="hint-line">💡 {question.hint}</div>
              )}

              {drinkingMode && questionResult?.drinkers?.length > 0 && (
                <div className="drink-block">
                  <div className="drink-title">🍺 {t('À boire !')}</div>
                  <div className="drink-chips">
                    {teams.filter(t => questionResult.drinkers.includes(t.id)).map(t => (
                      <div key={t.id} className="drink-chip" style={makeStyle(t.color)}>{t.name}</div>
                    ))}
                  </div>
                </div>
              )}

              <button className="next-btn" onClick={onAdvance}>{nextLabel}</button>
            </div>
          )}
        </>}
      />
      {isFullscreen && gameRoot() && createPortal(<div className="cdq-fs-ring">{ringBlock}</div>, gameRoot())}
    </StageFrame>
  )
}
