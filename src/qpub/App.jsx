'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import { uid, TEAM_COLORS, defaultLayoutForType, QUESTION_TYPES, DRINK_TYPES, DEFAULT_DRINK_RATIO, DEFAULT_VIDEO_SETTINGS, videoCoverLabels, questionYouTubeIds, nextQuestion, awardedPoints } from './utils'
import { YouTubePoolProvider } from './media/youtube-pool'
import { LangProvider, LangSwitch, useLang } from './i18n/lang'
import { MediaRemoteProvider } from './media/media-remote'
import { attachLocalVideos, questionForSave } from './media/local-media'
import AdminView from './admin/AdminView'
import GameView from './game/GameView'
import SixDegreesView from './sixdegrees/SixDegreesView'
import RoomPanel from './room/RoomPanel'
import { useHostRoom } from './room/use-host-room'
import { buildPhoneState, checkAnswer, questionKey, MAX_TEAMS } from './room/protocol'
import { buildPresenterState } from './room/presenter-protocol'
import { runPresenterCommand } from './room/run-presenter-command'
import './styles/global.css'

const defaultLayouts = () => Object.fromEntries(QUESTION_TYPES.map(t => [t, defaultLayoutForType(t)]))
const defaultDrinkRatios = () => Object.fromEntries(DRINK_TYPES.map(t => [t, DEFAULT_DRINK_RATIO]))

export const DEFAULT_POINTS = {
  synopsis: 100,
  clip: 100,
  countdown: 5,
  'synopsis-mc': 100,
  'clip-mc': 100,
  'trailer-duel': 100,
}

export default function App(props) {
  return <LangProvider><QpubGame {...props} /></LangProvider>
}

function QpubGame({ fontClasses = '' }) {
  const { lang, t } = useLang()
  const coverLabels = useMemo(() => videoCoverLabels(t), [t])
  // The game covers the whole window on top of the site: lock the page
  // behind it so only the game scrolls.
  useEffect(() => {
    const previous = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => { document.body.style.overflow = previous }
  }, [])

  // ── Admin state ──────────────────────────────────────────────────
  const [teams, setTeams] = useState([])
  const [rounds, setRounds] = useState([])
  const [drinkingMode, setDrinkingMode] = useState(false)
  const [selectedRoundId, setSelectedRoundId] = useState(null)
  const [pointSettings, setPointSettings] = useState(DEFAULT_POINTS)
  const [drinkRatios, setDrinkRatios] = useState(defaultDrinkRatios)
  const [layouts, setLayouts] = useState(defaultLayouts)
  const [videoSettings, setVideoSettings] = useState(DEFAULT_VIDEO_SETTINGS)
  const [view, setView] = useState('admin')

  // ── Game state ───────────────────────────────────────────────────
  const [gameActive, setGameActive] = useState(false)
  const [scores, setScores] = useState({})
  const [roundIdx, setRoundIdx] = useState(0)
  const [questionIdx, setQuestionIdx] = useState(0)
  const [gamePhase, setGamePhase] = useState('intro')    // 'intro' | 'question' | 'end'
  const [questionPhase, setQuestionPhase] = useState('idle') // 'idle' | 'playing' | 'buzzed' | 'revealing'
  const [buzzedTeamId, setBuzzedTeamId] = useState(null)
  const [questionResult, setQuestionResult] = useState(null) // { correct, points, drinkers } | null
  const [cdRunning, setCdRunning] = useState(false)
  const [cdFrozen, setCdFrozen] = useState(false)
  const [cdCurrentPoints, setCdCurrentPoints] = useState(0)

  // ── Phones ───────────────────────────────────────────────────────
  // players: { playerId: teamId } for every phone that joined a team.
  const [players, setPlayers] = useState({})
  const [isRoomWanted, setIsRoomWanted] = useState(false)
  const [isRoomShown, setIsRoomShown] = useState(false)
  // Presenter's phone: video status on this screen, and which duel trailer is shown.
  const [mediaStatus, setMediaStatus] = useState('idle')
  const [duelShown, setDuelShown] = useState(null)
  const mediaRemoteRef = useRef(null)

  // ── Team handlers ────────────────────────────────────────────────
  const addTeam = (name) => setTeams(ts => {
    const color = TEAM_COLORS[ts.length % TEAM_COLORS.length]
    return [...ts, { id: uid(), name: name || t('Équipe {n}', { n: ts.length + 1 }), color }]
  })
  const removeTeam = (id) => setTeams(ts => ts.filter(t => t.id !== id))
  const updateTeam = (id, patch) => setTeams(ts => ts.map(t => t.id === id ? { ...t, ...patch } : t))

  // ── Round handlers ───────────────────────────────────────────────
  const addRound = () => {
    const r = {
      id: uid(),
      name: `Round ${rounds.length + 1}`,
      type: 'synopsis',
      answerLabels: { a: t('Vrai film'), b: t('Parodie') },
      intro: '',
      questions: [],
    }
    setRounds(rs => [...rs, r])
    setSelectedRoundId(r.id)
  }
  const removeRound = (id) => {
    setRounds(rs => rs.filter(r => r.id !== id))
    setSelectedRoundId(sel => sel === id ? null : sel)
  }
  const moveRound = (id, dir) => setRounds(rs => {
    const i = rs.findIndex(r => r.id === id)
    const j = i + dir
    if (j < 0 || j >= rs.length) return rs
    const a = [...rs]; [a[i], a[j]] = [a[j], a[i]]; return a
  })
  const updateRound = (id, patch) => setRounds(rs => rs.map(r => {
    if (r.id !== id) return r
    const next = { ...r, ...patch }
    if (patch.type && patch.type !== r.type) next.questions = []
    return next
  }))

  // ── Question handlers ────────────────────────────────────────────
  const makeQ = (type) => {
    const pts = pointSettings[type] ?? DEFAULT_POINTS[type] ?? 100
    // drinkMode: 'losers' (default — losing team(s) drink, count derived from
    // points via the type's ratio) or 'distribute' (the winning team hands
    // out drinks instead; the drink count IS the awarded score, so it scales
    // with the table — see distributeToAll). Not applicable to countdown,
    // which already ties its own points/duration ring to drinks directly.
    const drink = { drinkMode: 'losers', distributeToAll: false }
    if (type === 'synopsis')     return { id: uid(), text: '', posterUrl: null, posterFileName: '', answer: 'a', points: pts, ...drink, trailerUrl: null, trailerFileName: '', trailerLink: '' }
    if (type === 'clip')         return { id: uid(), fileUrl: null, fileName: '', link: '', answer: 'a', points: pts, ...drink, trailerUrl: null, trailerFileName: '', trailerLink: '' }
    if (type === 'synopsis-mc')  return { id: uid(), text: '', posterUrl: null, posterFileName: '', options: ['', '', '', ''], correctIdx: 0, points: pts, ...drink, trailerUrl: null, trailerFileName: '', trailerLink: '' }
    if (type === 'clip-mc')      return { id: uid(), fileUrl: null, fileName: '', link: '', options: ['', '', '', ''], correctIdx: 0, points: pts, ...drink, trailerUrl: null, trailerFileName: '', trailerLink: '' }
    if (type === 'trailer-duel') return { id: uid(), fileUrlA: null, fileNameA: '', linkA: '', fileUrlB: null, fileNameB: '', linkB: '', answer: 'a', points: pts, ...drink }
    return { id: uid(), fileUrl: null, fileName: '', link: '', maxPoints: pts, duration: 30, hint: '', trailerUrl: null, trailerFileName: '', trailerLink: '' }
  }
  const addQuestion = (roundId) => {
    const round = rounds.find(r => r.id === roundId)
    if (!round) return
    setRounds(rs => rs.map(r => r.id === roundId ? { ...r, questions: [...r.questions, makeQ(r.type)] } : r))
  }
  const removeQuestion = (roundId, qId) =>
    setRounds(rs => rs.map(r => r.id === roundId ? { ...r, questions: r.questions.filter(q => q.id !== qId) } : r))
  const updateQuestion = (roundId, qId, patch) =>
    setRounds(rs => rs.map(r => r.id === roundId
      ? { ...r, questions: r.questions.map(q => q.id === qId ? { ...q, ...patch } : q) }
      : r))
  const moveQuestion = (roundId, qId, dir) => setRounds(rs => rs.map(r => {
    if (r.id !== roundId) return r
    const i = r.questions.findIndex(q => q.id === qId)
    const j = i + dir
    if (j < 0 || j >= r.questions.length) return r
    const qs = [...r.questions]; [qs[i], qs[j]] = [qs[j], qs[i]]
    return { ...r, questions: qs }
  }))

  // ── Points settings ──────────────────────────────────────────────
  const updatePointSettings = (newSettings, applyToExisting) => {
    setPointSettings(newSettings)
    if (!applyToExisting) return
    setRounds(rs => rs.map(r => {
      const val = newSettings[r.type]
      if (val === undefined) return r
      const pointsKey = r.type === 'countdown' ? 'maxPoints' : 'points'
      return { ...r, questions: r.questions.map(q => ({ ...q, [pointsKey]: val })) }
    }))
  }

  // ── Drink ratio settings (per question type, non-countdown) ────────
  const updateDrinkRatios = (newRatios) => setDrinkRatios(newRatios)

  // ── Layout settings (per question type) ────────────────────────────
  const updateLayout = (type, patch) =>
    setLayouts(ls => ({ ...ls, [type]: { ...ls[type], ...patch } }))
  const resetLayout = (type) =>
    setLayouts(ls => ({ ...ls, [type]: defaultLayoutForType(type) }))

  // ── Game flow ────────────────────────────────────────────────────
  const resetQ = () => {
    setDuelShown(null)
    setBuzzedTeamId(null)
    setQuestionResult(null)
    setCdRunning(false)
    setCdFrozen(false)
  }

  const goToRound = (idx, currentRounds) => {
    const src = currentRounds ?? rounds
    const round = src[idx]
    if (!round) return
    setRoundIdx(idx)
    setQuestionIdx(0)
    resetQ()
    // Drinking mode forces the intro screen even with no intro text written —
    // it's the only place the per-round drink reminder shows, so it must
    // never be silently skipped.
    if (round.intro?.trim() || drinkingMode) {
      setGamePhase('intro')
    } else {
      setGamePhase('question')
      setQuestionPhase('idle')
      if (round.type === 'countdown') setCdCurrentPoints(round.questions[0]?.maxPoints ?? 5)
    }
  }

  const launchGame = () => {
    const init = {}
    teams.forEach(t => { init[t.id] = 0 })
    setScores(init)
    setGameActive(true)
    setView('game')
    // One-time explainer before the first round, only when drinking mode
    // is on — never shown again this session.
    if (drinkingMode) {
      setGamePhase('drinkintro')
      setRoundIdx(0)
    } else {
      goToRound(0, rounds)
    }
  }

  const startFromDrinkIntro = () => goToRound(0, rounds)

  const startRoundFromIntro = () => {
    const round = rounds[roundIdx]
    setGamePhase('question')
    setQuestionPhase('idle')
    setQuestionIdx(0)
    resetQ()
    if (round?.type === 'countdown') setCdCurrentPoints(round.questions[0]?.maxPoints ?? 5)
  }

  const startQuestion = () => {
    resetQ()
    setQuestionPhase('playing')
    const q = rounds[roundIdx]?.questions[questionIdx]
    if (rounds[roundIdx]?.type === 'countdown') setCdCurrentPoints(q?.maxPoints ?? 5)
  }

  const buzz = (teamId) => {
    if (questionPhase !== 'playing') return
    setBuzzedTeamId(teamId)
    setQuestionPhase('buzzed')
    if (rounds[roundIdx]?.type === 'countdown') {
      setCdRunning(false)
      setCdFrozen(true)
    }
  }

  // teamId defaults to the team that buzzed; a phone answer passes its own
  // team, since it buzzes and answers in the same message.
  const judgeAnswer = (correct, points, selectedOptionIdx = undefined, teamId = buzzedTeamId) => {
    const pts = points ?? 100
    const drinkers = correct
      ? teams.filter(t => t.id !== teamId).map(t => t.id)
      : teamId ? [teamId] : []
    if (correct && teamId) {
      setScores(s => ({ ...s, [teamId]: (s[teamId] || 0) + pts }))
    }
    setQuestionResult({ correct, points: pts, drinkers, selectedOptionIdx })
    setQuestionPhase('revealing')
    setCdRunning(false)
  }

  const skipToReveal = () => {
    setQuestionResult(null)
    setQuestionPhase('revealing')
    setCdRunning(false)
  }

  const rejectBuzz = () => {
    setBuzzedTeamId(null)
    setQuestionPhase('playing')
    setCdFrozen(false)
    setCdRunning(true)
  }

  const startCountdown = () => setCdRunning(true)

  const advanceGame = () => {
    const round = rounds[roundIdx]
    const nextQIdx = questionIdx + 1
    resetQ()
    if (nextQIdx < round.questions.length) {
      setQuestionIdx(nextQIdx)
      setQuestionPhase('idle')
      if (round.type === 'countdown') setCdCurrentPoints(round.questions[nextQIdx]?.maxPoints ?? 5)
    } else {
      const nextRIdx = roundIdx + 1
      if (nextRIdx < rounds.length) {
        goToRound(nextRIdx, rounds)
      } else {
        setGamePhase('end')
      }
    }
  }

  const resetGame = () => {
    setGameActive(false)
    setView('admin')
    resetQ()
    setScores({})
    setRoundIdx(0)
    setQuestionIdx(0)
    setGamePhase('intro')
    setQuestionPhase('idle')
  }

  // Videos to keep loaded in the background: the current question's and the
  // next one's, so each question starts without waiting for YouTube.
  const wantedVideoIds = useMemo(() => {
    if (!gameActive) return []
    const current = rounds[roundIdx]?.questions[questionIdx]
    const ids = [...questionYouTubeIds(current), ...questionYouTubeIds(nextQuestion(rounds, roundIdx, questionIdx))]
    return [...new Set(ids)]
  }, [gameActive, rounds, roundIdx, questionIdx])

  // ── Phones: room, state sent to phones, phone messages ─────────────
  // A reload of the tab keeps the room open (same host key, same code).
  useEffect(() => {
    if (sessionStorage.getItem('qpub_room_open') === '1') setIsRoomWanted(true)
  }, [])

  const openRoomPanel = () => {
    sessionStorage.setItem('qpub_room_open', '1')
    setIsRoomWanted(true)
    setIsRoomShown(true)
  }

  const phoneState = useMemo(() => buildPhoneState({
    teams, scores, players, rounds, gameActive, gamePhase,
    roundIdx, questionIdx, questionPhase, buzzedTeamId, questionResult,
  }), [teams, scores, players, rounds, gameActive, gamePhase, roundIdx, questionIdx, questionPhase, buzzedTeamId, questionResult])

  // Phone messages arrive between renders: these refs hold what the last
  // accepted message changed, so two answers sent at the same moment can't
  // both be taken.
  const liveTeamsRef = useRef(teams)
  const livePhaseRef = useRef(questionPhase)
  useEffect(() => { liveTeamsRef.current = teams }, [teams])
  useEffect(() => { livePhaseRef.current = questionPhase }, [questionPhase])

  const joinFromPhone = ({ playerId, teamName }) => {
    const known = liveTeamsRef.current
    const existing = known.find(t => t.name.toLocaleLowerCase('fr') === teamName.toLocaleLowerCase('fr'))
    if (existing) {
      setPlayers(p => ({ ...p, [playerId]: existing.id }))
      return
    }
    if (known.length >= MAX_TEAMS) return
    const team = { id: uid(), name: teamName, color: TEAM_COLORS[known.length % TEAM_COLORS.length] }
    liveTeamsRef.current = [...known, team]
    setTeams(ts => [...ts, team])
    setPlayers(p => ({ ...p, [playerId]: team.id }))
  }

  const answerFromPhone = ({ playerId, key, choice }) => {
    const teamId = players[playerId]
    const round = rounds[roundIdx]
    const question = round?.questions[questionIdx]
    if (!teamId || !teams.some(t => t.id === teamId) || !question) return
    if (gamePhase !== 'question' || key !== questionKey(roundIdx, questionIdx)) return
    if (livePhaseRef.current !== 'playing') return
    const checked = checkAnswer(round, question, choice)
    if (!checked) return
    if (checked.buzz) {
      livePhaseRef.current = 'buzzed'
      buzz(teamId)
      return
    }
    livePhaseRef.current = 'revealing'
    setBuzzedTeamId(teamId)
    const points = checked.correct ? awardedPoints(question, teams) : 0
    judgeAnswer(checked.correct, points, checked.selectedOptionIdx, teamId)
  }

  const handlePhoneMessage = (message) => {
    if (message.type === 'join') joinFromPhone(message)
    if (message.type === 'answer') answerFromPhone(message)
  }

  const canLaunch = teams.length >= 1 && rounds.length >= 1 && rounds.every(r => r.questions.length >= 1)

  // ── Presenter's phone ───────────────────────────────────────────
  const currentRound = rounds[roundIdx]
  const cdPoints = Math.ceil(cdCurrentPoints)
  const isLastQuestion = questionIdx >= (currentRound?.questions.length ?? 1) - 1
  const isLastRound = roundIdx >= rounds.length - 1
  const presenterState = useMemo(() => buildPresenterState({
    teams, scores, players, rounds, gameActive, gamePhase, drinkingMode,
    roundIdx, questionIdx, questionPhase, buzzedTeamId, questionResult,
    canLaunch, isLastQuestion, isLastRound,
    cdRunning, cdFrozen, cdPoints, mediaStatus, duelShown,
  }), [teams, scores, players, rounds, gameActive, gamePhase, drinkingMode, roundIdx, questionIdx, questionPhase, buzzedTeamId, questionResult, canLaunch, isLastQuestion, isLastRound, cdRunning, cdFrozen, cdPoints, mediaStatus, duelShown])

  const handlePresenterCommand = (command) => {
    const game = {
      teams, rounds, gameActive, gamePhase, roundIdx, questionIdx, questionPhase,
      canLaunch, cdRunning, cdFrozen, cdPoints, mediaStatus,
    }
    const media = {
      start: (role) => mediaRemoteRef.current?.start(role),
      pauseAll: () => mediaRemoteRef.current?.pauseAll(),
      resume: () => mediaRemoteRef.current?.resume(),
    }
    runPresenterCommand(command, game, {
      addTeam, updateTeam, removeTeam, launchGame, startFromDrinkIntro, startRoundFromIntro,
      startQuestion, startCountdown, buzz, judgeAnswer, rejectBuzz, skipToReveal, advanceGame, resetGame,
      setCdRunning, setDuelShown, media,
    })
  }

  const phoneRoom = useHostRoom({
    isWanted: isRoomWanted, phoneState, presenterState,
    onMessage: handlePhoneMessage, onCommand: handlePresenterCommand,
  })


  // ── Save / Load (localStorage) ──────────────────────────────────
  const LS_KEY = 'qpub_saves'

  const readSaves = () => {
    try { return JSON.parse(localStorage.getItem(LS_KEY) || '[]') }
    catch { return [] }
  }

  const writeSaves = (saves) => {
    try { localStorage.setItem(LS_KEY, JSON.stringify(saves)) }
    catch { alert(t('Impossible de sauvegarder (localStorage plein ?)')) }
  }

  const serializeState = () => ({
    drinkingMode,
    pointSettings,
    drinkRatios,
    layouts,
    videoSettings,
    teams: teams.map(({ id, ...rest }) => rest),
    rounds: rounds.map(r => ({
      ...r,
      id: undefined,
      questions: r.questions.map(q => {
        const { id, ...rest } = q
        // Browser-only video URLs are dropped (the file key stays); posters
        // are embedded data URLs and travel with the file.
        return questionForSave(rest)
      }),
    })),
  })

  const saveGame = (name) => {
    const saves = readSaves()
    saves.push({ id: uid(), name, savedAt: new Date().toISOString(), data: serializeState() })
    writeSaves(saves)
  }

  const loadSave = (saveId) => {
    const entry = readSaves().find(s => s.id === saveId)
    if (!entry) return
    const { data } = entry
    setDrinkingMode(data.drinkingMode ?? false)
    setPointSettings({ ...DEFAULT_POINTS, ...(data.pointSettings ?? {}) })
    setDrinkRatios({ ...defaultDrinkRatios(), ...(data.drinkRatios ?? {}) })
    setLayouts({ ...defaultLayouts(), ...(data.layouts ?? {}) })
    setVideoSettings({ ...DEFAULT_VIDEO_SETTINGS, ...(data.videoSettings ?? {}) })
    const loadedTeams = (data.teams ?? []).map(t => ({ ...t, id: uid() }))
    setTeams(loadedTeams)
    // Phones already in the room stay on the team with the same name.
    const newIdByName = Object.fromEntries(loadedTeams.map(t => [t.name.toLocaleLowerCase('fr'), t.id]))
    const oldNameById = Object.fromEntries(teams.map(t => [t.id, t.name.toLocaleLowerCase('fr')]))
    setPlayers(p => Object.fromEntries(Object.entries(p)
      .map(([playerId, teamId]) => [playerId, newIdByName[oldNameById[teamId]]])
      .filter(([, teamId]) => teamId)))
    const loaded = (data.rounds ?? []).map(r => ({
      ...r,
      id: uid(),
      // Old saves point to files on the old computer's disk: drop those
      // paths (names stay, so the admin shows what to re-attach).
      questions: (r.questions ?? []).map(q => ({ ...questionForSave(q), id: uid() })),
    }))
    setRounds(loaded)
    // Videos picked on this computer come back from the browser's storage.
    attachLocalVideos(loaded).then(setRounds).catch(() => {})
    setSelectedRoundId(null)
    setGameActive(false)
  }

  const deleteSave = (saveId) => {
    writeSaves(readSaves().filter(s => s.id !== saveId))
  }

  const exportSave = (saveId) => {
    const entry = readSaves().find(s => s.id === saveId)
    if (!entry) return
    const slug = entry.name.trim().toLowerCase()
      .replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '') || 'sauvegarde'
    const blob = new Blob([JSON.stringify(entry, null, 2)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `qpub-${slug}.json`
    a.click()
    URL.revokeObjectURL(url)
  }

  const importSave = (file) => new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => {
      try {
        const parsed = JSON.parse(reader.result)
        if (!parsed?.data?.teams || !parsed?.data?.rounds) throw new Error('shape')
        const saves = readSaves()
        saves.push({
          id: uid(),
          name: parsed.name || t('Sauvegarde importée'),
          savedAt: parsed.savedAt || new Date().toISOString(),
          data: parsed.data,
        })
        writeSaves(saves)
        resolve()
      } catch {
        reject(new Error('invalid'))
      }
    }
    reader.onerror = () => reject(new Error('read-error'))
    reader.readAsText(file)
  })

  return (
    <div lang={lang} className={`qpub-root ${fontClasses}`} style={{ position: 'fixed', inset: 0, zIndex: 60, display: 'flex', flexDirection: 'column', overflow: 'auto' }}>
      <nav className="navbar">
        <div className="navbar-brand">
          <span className="brand-q">Question</span>
          <span className="brand-p">pour une</span>
          <span className="brand-b">Boisson</span>
          <span className="brand-icon">🍺</span>
        </div>
        <button className={`room-chip ${phoneRoom.room ? 'is-open' : ''}`} onClick={openRoomPanel}>
          📱 {t('Téléphones')}
          {phoneRoom.room && <span className="room-chip-code">{phoneRoom.room}</span>}
        </button>
        <div className="navbar-tabs">
          <button className={`nav-tab ${view === 'admin' ? 'active' : ''}`} onClick={() => setView('admin')}>
            ⚙ Admin
          </button>
          <button className={`nav-tab ${view === 'game' ? 'active' : ''}`} onClick={() => setView('game')} disabled={!gameActive}>
            🎮 {t('Jeu')}
          </button>
          <button className={`nav-tab ${view === 'sixdegrees' ? 'active' : ''}`} onClick={() => setView('sixdegrees')}>
            🔗 Six Degrees
          </button>
        </div>
        <LangSwitch />
      </nav>

      <YouTubePoolProvider wantedIds={wantedVideoIds} zoom={videoSettings.zoom} hasBadge={videoSettings.hasBadge} labels={coverLabels}>
      <MediaRemoteProvider remoteRef={mediaRemoteRef} onStatus={setMediaStatus}>
      <main style={{ flex: 1, overflow: 'hidden', display: 'flex', flexDirection: 'column' }}>
        {view === 'admin' ? (
          <AdminView
            teams={teams} rounds={rounds} drinkingMode={drinkingMode}
            selectedRoundId={selectedRoundId} canLaunch={canLaunch}
            pointSettings={pointSettings} onUpdatePointSettings={updatePointSettings}
            drinkRatios={drinkRatios} onUpdateDrinkRatios={updateDrinkRatios}
            layouts={layouts} onUpdateLayout={updateLayout} onResetLayout={resetLayout}
            videoSettings={videoSettings} onUpdateVideoSettings={setVideoSettings}
            onAddTeam={addTeam} onRemoveTeam={removeTeam} onUpdateTeam={updateTeam}
            onAddRound={addRound} onRemoveRound={removeRound} onMoveRound={moveRound} onUpdateRound={updateRound}
            onSelectRound={setSelectedRoundId}
            onAddQuestion={addQuestion} onRemoveQuestion={removeQuestion}
            onUpdateQuestion={updateQuestion} onMoveQuestion={moveQuestion}
            onToggleDrinking={() => setDrinkingMode(d => !d)}
            onLaunch={launchGame}
            onSave={saveGame}
            onLoadSave={loadSave}
            onDeleteSave={deleteSave}
            onGetSaves={readSaves}
            onExportSave={exportSave}
            onImportSave={importSave}
          />
        ) : view === 'game' ? (
          <GameView
            teams={teams} rounds={rounds} scores={scores} drinkingMode={drinkingMode} layouts={layouts}
            drinkRatios={drinkRatios}
            roundIdx={roundIdx} questionIdx={questionIdx}
            gamePhase={gamePhase} questionPhase={questionPhase}
            buzzedTeamId={buzzedTeamId} questionResult={questionResult}
            cdRunning={cdRunning} cdFrozen={cdFrozen} cdCurrentPoints={cdCurrentPoints}
            onSetCdCurrentPoints={setCdCurrentPoints}
            duelShown={duelShown} onShowDuel={setDuelShown}
            onStartFromDrinkIntro={startFromDrinkIntro}
            onStartRoundFromIntro={startRoundFromIntro}
            onStartQuestion={startQuestion}
            onBuzz={buzz} onJudge={judgeAnswer} onSkipToReveal={skipToReveal}
            onRejectBuzz={rejectBuzz} onStartCountdown={startCountdown}
            onAdvance={advanceGame} onReset={resetGame}
          />
        ) : (
          <SixDegreesView />
        )}
      </main>
      </MediaRemoteProvider>
      </YouTubePoolProvider>

      {isRoomShown && (
        <RoomPanel
          room={phoneRoom.room} presenterKey={phoneRoom.presenterKey} mode={phoneRoom.mode} status={phoneRoom.status} error={phoneRoom.error}
          teams={teams} players={players}
          onRetry={phoneRoom.retry} onClose={() => setIsRoomShown(false)}
        />
      )}
    </div>
  )
}
