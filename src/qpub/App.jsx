'use client'

import { useEffect, useMemo, useReducer, useRef, useState } from 'react'
import { uid, TEAM_COLORS, defaultLayoutForType, QUESTION_TYPES, DRINK_TYPES, DEFAULT_DRINK_RATIO, DEFAULT_VIDEO_SETTINGS, videoCoverLabels, questionYouTubeIds, nextQuestion } from './utils'
import { gameReducer, initialGame } from './game/game-flow'
import { YouTubePoolProvider } from './media/youtube-pool'
import { LangProvider, LangSwitch, useLang } from './i18n/lang'
import { MediaRemoteProvider } from './media/media-remote'
import { attachLocalVideos } from './media/local-media'
import { useAccountSaves } from './use-account-saves'
import { SAVES_KEY, isValidSaveData, parseSaveFile, remapPlayers, restoreRounds, restoreTeams, saveFileSlug, serializeGame } from './saves'
import AdminView from './admin/AdminView'
import GameView from './game/GameView'
import SixDegreesView from './sixdegrees/SixDegreesView'
import RoomPanel from './room/RoomPanel'
import { useHostRoom } from './room/use-host-room'
import { buildPhoneState, MAX_PLAYERS } from './room/protocol'
import { planJoin } from './room/join-team'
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
  'open': 100,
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
  const account = useAccountSaves()
  const [view, setView] = useState('admin')

  // ── Game state ───────────────────────────────────────────────────
  const [game, dispatch] = useReducer(gameReducer, initialGame)
  const {
    gameActive, scores, roundIdx, questionIdx, gamePhase, questionPhase,
    buzzedTeamId, questionResult, cdRunning, cdFrozen, cdCurrentPoints, duelShown,
    hintsShown, misses,
  } = game

  // ── Phones ───────────────────────────────────────────────────────
  // players: { playerId: teamId } for every phone that joined a team.
  const [players, setPlayers] = useState({})
  const [isRoomWanted, setIsRoomWanted] = useState(false)
  const [isRoomShown, setIsRoomShown] = useState(false)
  // Presenter's phone: video status on this screen.
  const [mediaStatus, setMediaStatus] = useState('idle')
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
    if (type === 'open') return { id: uid(), text: '', prompt: '', posterUrl: null, posterFileName: '', fileUrl: null, fileName: '', link: '', hints: [], expected: '', alsoAccepted: '', points: pts, ...drink, trailerUrl: null, trailerFileName: '', trailerLink: '' }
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

  // ── Game flow (see game/game-flow.js) ──────────────────────────
  const content = { rounds, teams, drinkingMode }
  const launchGame = () => {
    dispatch({ type: 'launch', ...content })
    setView('game')
  }
  const startFromDrinkIntro = () => dispatch({ type: 'startFromDrinkIntro', ...content })
  const startRoundFromIntro = () => dispatch({ type: 'startRound', ...content })
  const startQuestion = () => dispatch({ type: 'startQuestion', ...content })
  const buzz = (teamId) => dispatch({ type: 'buzz', teamId, ...content })
  const judgeAnswer = (correct, points, selectedOptionIdx) =>
    dispatch({ type: 'judge', correct, points, selectedOptionIdx, ...content })
  const skipToReveal = () => dispatch({ type: 'reveal' })
  const rejectBuzz = () => dispatch({ type: 'rejectBuzz' })
  const setCdRunning = (running) => dispatch({ type: 'setCdRunning', running })
  const startCountdown = () => setCdRunning(true)
  const setCdCurrentPoints = (points) => dispatch({ type: 'setCdPoints', points })
  const setDuelShown = (which) => dispatch({ type: 'showDuel', which })
  const showHint = (n) => dispatch({ type: 'showHint', n, ...content })
  const typedAnswer = (text) => dispatch({ type: 'typedAnswer', text, ...content })
  const acceptMiss = (id) => dispatch({ type: 'acceptMiss', id, ...content })
  const advanceGame = () => dispatch({ type: 'advance', ...content })
  // The countdown timer lives on the game screen: leaving it pauses the clock.
  const showView = (next) => {
    if (next !== 'game' && cdRunning) setCdRunning(false)
    setView(next)
  }
  const resetGame = () => {
    dispatch({ type: 'reset' })
    setView('admin')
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
    roundIdx, questionIdx, questionPhase, buzzedTeamId, questionResult, hintsShown, misses,
  }), [teams, scores, players, rounds, gameActive, gamePhase, roundIdx, questionIdx, questionPhase, buzzedTeamId, questionResult, hintsShown, misses])

  // Phone messages arrive between renders: these refs hold what the last
  // join changed, so two phones joining at once both count.
  const liveTeamsRef = useRef(teams)
  const livePlayersRef = useRef(players)
  useEffect(() => { liveTeamsRef.current = teams }, [teams])
  useEffect(() => { livePlayersRef.current = players }, [players])

  const assignPlayer = (playerId, teamId) => {
    livePlayersRef.current = { ...livePlayersRef.current, [playerId]: teamId }
    setPlayers(p => ({ ...p, [playerId]: teamId }))
  }

  const joinFromPhone = ({ playerId, teamName }) => {
    const isKnown = Object.hasOwn(livePlayersRef.current, playerId)
    // During a game a phone stays on its team: it can't answer for a rival.
    if (isKnown && gameActive) return
    if (!isKnown && Object.keys(livePlayersRef.current).length >= MAX_PLAYERS) return
    const known = liveTeamsRef.current
    const plan = planJoin({ teams: known, players: livePlayersRef.current, scores, teamName })
    if (!plan) return
    if (plan.type === 'join') {
      assignPlayer(playerId, plan.team.id)
      return
    }
    if (plan.type === 'replace') {
      // Same id and colour: a game already started keeps working.
      liveTeamsRef.current = known.map(team => (team.id === plan.team.id ? { ...team, name: teamName } : team))
      updateTeam(plan.team.id, { name: teamName })
      assignPlayer(playerId, plan.team.id)
      return
    }
    const team = { id: uid(), name: teamName, color: TEAM_COLORS[known.length % TEAM_COLORS.length] }
    liveTeamsRef.current = [...known, team]
    setTeams(ts => [...ts, team])
    assignPlayer(playerId, team.id)
  }

  // The reducer takes only the first answer that fits the open question.
  const answerFromPhone = ({ playerId, key, choice, text }) => {
    const teamId = players[playerId]
    if (teamId) dispatch({ type: 'phoneAnswer', teamId, key, choice, text, ...content })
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
    cdRunning, cdFrozen, cdPoints, mediaStatus, duelShown, hintsShown, misses,
  }), [teams, scores, players, rounds, gameActive, gamePhase, drinkingMode, roundIdx, questionIdx, questionPhase, buzzedTeamId, questionResult, canLaunch, isLastQuestion, isLastRound, cdRunning, cdFrozen, cdPoints, mediaStatus, duelShown, hintsShown, misses])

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
      setCdRunning, setDuelShown, showHint, media,
    })
  }

  const phoneRoom = useHostRoom({
    isWanted: isRoomWanted, phoneState, presenterState,
    onMessage: handlePhoneMessage, onCommand: handlePresenterCommand,
  })


  // ── Save / Load (localStorage, see saves.js) ───────────────────
  const readSaves = () => {
    try { return JSON.parse(localStorage.getItem(SAVES_KEY) || '[]') }
    catch { return [] }
  }

  const writeSaves = (saves) => {
    try {
      localStorage.setItem(SAVES_KEY, JSON.stringify(saves))
      return true
    } catch {
      alert(t('Impossible de sauvegarder (localStorage plein ?)'))
      return false
    }
  }

  const currentGame = () => serializeGame({ drinkingMode, pointSettings, drinkRatios, layouts, videoSettings, teams, rounds })

  // Saved in this browser, and also on the admin account when asked.
  // The browser copy is kept even if the account one fails.
  // Returns where it went: { isInBrowser, accountError }.
  const saveGame = async (name, toAccount = false) => {
    const data = currentGame()
    const isInBrowser = writeSaves([...readSaves(), { id: uid(), name, savedAt: new Date().toISOString(), data }])
    if (!toAccount) return { isInBrowser, accountError: null }
    try {
      await account.upload(name, data)
      return { isInBrowser, accountError: null }
    } catch (e) {
      return { isInBrowser, accountError: e.message }
    }
  }

  const loadSave = (saveId) => {
    const entry = readSaves().find(s => s.id === saveId)
    if (entry) applySaveData(entry.data)
  }

  // An account save comes from the server: checked like an imported file.
  const fetchAccountData = async (saveId) => {
    const save = await account.fetchData(saveId)
    if (!isValidSaveData(save?.data)) throw new Error('Sauvegarde invalide.')
    return save.data
  }
  const loadAccountSave = async (saveId) => applySaveData(await fetchAccountData(saveId))

  // Puts a save's rounds after the current ones. Teams, points and every
  // other setting stay those of the game being made. Returns how many.
  const appendRounds = (data) => {
    const added = restoreRounds(data)
    setRounds(rs => [...rs, ...added])
    attachStoredVideos(added)
    return added.length
  }
  const addSave = (saveId) => {
    const entry = readSaves().find(s => s.id === saveId)
    return entry ? appendRounds(entry.data) : 0
  }
  const addAccountSave = async (saveId) => appendRounds(await fetchAccountData(saveId))

  // Videos picked on this computer come back from the browser's storage.
  // A round edited or removed meanwhile is left as it is.
  const attachStoredVideos = (restored) => {
    attachLocalVideos(restored).then(withVideos => {
      const ready = new Map(restored.map((round, i) => [round, withVideos[i]]))
      setRounds(rs => rs.map(round => ready.get(round) ?? round))
    }).catch(() => {})
  }

  const uploadLocalSave = async (saveId) => {
    const entry = readSaves().find(s => s.id === saveId)
    if (entry) await account.upload(entry.name, entry.data)
  }

  const applySaveData = (data) => {
    setDrinkingMode(data.drinkingMode ?? false)
    setPointSettings({ ...DEFAULT_POINTS, ...(data.pointSettings ?? {}) })
    setDrinkRatios({ ...defaultDrinkRatios(), ...(data.drinkRatios ?? {}) })
    setLayouts({ ...defaultLayouts(), ...(data.layouts ?? {}) })
    setVideoSettings({ ...DEFAULT_VIDEO_SETTINGS, ...(data.videoSettings ?? {}) })
    const loadedTeams = restoreTeams(data)
    setTeams(loadedTeams)
    setPlayers(p => remapPlayers(p, teams, loadedTeams))
    const loaded = restoreRounds(data)
    setRounds(loaded)
    attachStoredVideos(loaded)
    setSelectedRoundId(null)
    dispatch({ type: 'reset' })
  }

  const deleteSave = (saveId) => {
    writeSaves(readSaves().filter(s => s.id !== saveId))
  }

  const exportSave = (saveId) => {
    const entry = readSaves().find(s => s.id === saveId)
    if (!entry) return
    const slug = saveFileSlug(entry.name)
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
        writeSaves([...readSaves(), parseSaveFile(reader.result, t('Sauvegarde importée'))])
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
          <button className={`nav-tab ${view === 'admin' ? 'active' : ''}`} onClick={() => showView('admin')}>
            ⚙ Admin
          </button>
          <button className={`nav-tab ${view === 'game' ? 'active' : ''}`} onClick={() => setView('game')} disabled={!gameActive}>
            🎮 {t('Jeu')}
          </button>
          <button className={`nav-tab ${view === 'sixdegrees' ? 'active' : ''}`} onClick={() => showView('sixdegrees')}>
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
            onAddSave={addSave}
            onDeleteSave={deleteSave}
            onGetSaves={readSaves}
            onExportSave={exportSave}
            onImportSave={importSave}
            account={{ ...account, load: loadAccountSave, add: addAccountSave, uploadLocal: uploadLocalSave }}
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
            hintsShown={hintsShown} misses={misses}
            onShowHint={showHint} onTypedAnswer={typedAnswer} onAcceptMiss={acceptMiss}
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
