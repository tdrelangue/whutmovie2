'use client'

import { useEffect, useState } from 'react'
import { makeStyle } from '../utils'
import { TEAM_NAME_MAX, cleanTeamName, phoneTag } from '../room/protocol'
import { usePlayerRoom } from './use-player-room'
import PhoneQuestion from './PhoneQuestion'
import { LangProvider, LangSwitch, useLang } from '../i18n/lang'
import { Announce, Announcer } from '../ui/announce'
import '../styles/global.css'
import './phone.css'

const ROOM_PATTERN = /^[A-HJ-NP-Z2-9]{5}$/
const JOIN_TIMEOUT_MS = 6000

function readRoomFromUrl() {
  const room = new URLSearchParams(window.location.search).get('r')?.trim().toUpperCase() ?? ''
  return ROOM_PATTERN.test(room) ? room : null
}

// Keeps the screen on while playing, where the phone allows it.
function useWakeLock(isActive) {
  useEffect(() => {
    if (!isActive || !navigator.wakeLock) return undefined
    let lock = null
    const request = () => navigator.wakeLock.request('screen').then(l => { lock = l }).catch(() => {})
    request()
    const handleVisibility = () => { if (document.visibilityState === 'visible') request() }
    document.addEventListener('visibilitychange', handleVisibility)
    return () => {
      document.removeEventListener('visibilitychange', handleVisibility)
      lock?.release().catch(() => {})
    }
  }, [isActive])
}

function CodeEntry({ onSubmit }) {
  const { t } = useLang()
  const [code, setCode] = useState('')
  const handleSubmit = (event) => {
    event.preventDefault()
    const room = code.trim().toUpperCase()
    if (ROOM_PATTERN.test(room)) onSubmit(room)
  }
  return (
    <form className="ph-form" onSubmit={handleSubmit}>
      <label className="ph-label" htmlFor="ph-code">{t('Code de la salle')}</label>
      <input id="ph-code" className="ph-input ph-input--code" value={code} maxLength={5}
        autoCapitalize="characters" autoComplete="off" spellCheck={false}
        onChange={e => setCode(e.target.value.toUpperCase())} />
      <button className="ph-primary" type="submit" disabled={!ROOM_PATTERN.test(code)}>{t('Entrer')}</button>
    </form>
  )
}

function JoinTeam({ teams, onJoin }) {
  const { t } = useLang()
  const [name, setName] = useState('')
  const [pendingAt, setPendingAt] = useState(null)
  const [isTooSlow, setIsTooSlow] = useState(false)
  useEffect(() => {
    if (!pendingAt) return undefined
    const timer = setTimeout(() => setIsTooSlow(true), JOIN_TIMEOUT_MS)
    return () => clearTimeout(timer)
  }, [pendingAt])

  const join = (teamName) => {
    const clean = cleanTeamName(teamName)
    if (!clean) return
    setIsTooSlow(false)
    setPendingAt(Date.now())
    onJoin(clean)
  }
  const handleSubmit = (event) => { event.preventDefault(); join(name) }

  return (
    <div className="ph-join">
      <form className="ph-form" onSubmit={handleSubmit}>
        <label className="ph-label" htmlFor="ph-team">{t('Nom de votre équipe')}</label>
        <input id="ph-team" className="ph-input" value={name} maxLength={TEAM_NAME_MAX}
          autoComplete="off" onChange={e => setName(e.target.value)} />
        <button className="ph-primary" type="submit" disabled={!cleanTeamName(name) || (pendingAt && !isTooSlow)}>
          {pendingAt && !isTooSlow ? t('Connexion…') : t('Rejoindre')}
        </button>
      </form>
      {isTooSlow && <p className="ph-error" role="alert">{t('Pas de réponse de l’écran. La salle est peut-être pleine (12 équipes) : réessayez ou rejoignez une équipe existante.')}</p>}
      {teams.length > 0 && (
        <div className="ph-existing">
          <div className="ph-label">{t('Ou rejoignez une équipe')}</div>
          <div className="ph-team-chips">
            {teams.map(team => (
              <button key={team.id} className="ph-team-chip" style={makeStyle(team.color)} onClick={() => join(team.name)}>
                {team.name}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}

function Ranking({ teams, scores, myTeamId }) {
  const { t } = useLang()
  const sorted = [...teams].sort((a, b) => (scores[b.id] || 0) - (scores[a.id] || 0))
  return (
    <ol className="ph-ranking">
      {sorted.map((team, i) => (
        <li key={team.id} className={`ph-rank ${team.id === myTeamId ? 'is-mine' : ''}`} style={makeStyle(team.color)}
          aria-current={team.id === myTeamId ? 'true' : undefined}>
          <span className="ph-rank-pos">{i + 1}</span>
          <span className="ph-rank-name">{team.name}{team.id === myTeamId && <span className="ph-rank-you"> {t('(vous)')}</span>}</span>
          <span className="ph-rank-score">{scores[team.id] || 0}</span>
        </li>
      ))}
    </ol>
  )
}

function GameScreen({ state, myTeam, onAnswer }) {
  const { t } = useLang()
  if (state.phase === 'lobby') {
    return <div className="ph-wait"><Announce text={t('En attente du lancement…')} /><div className="ph-big">{t('En attente du lancement…')}</div><div className="ph-hint">{t(state.teams.length > 1 ? '{n} équipes dans la salle' : '{n} équipe dans la salle', { n: state.teams.length })}</div></div>
  }
  if (state.phase === 'end') {
    return <div className="ph-end"><Announce text={t('Fin du jeu !')} /><div className="ph-big">{t('Fin du jeu !')}</div><Ranking teams={state.teams} scores={state.scores} myTeamId={myTeam.id} /></div>
  }
  if (state.phase === 'question' && state.question) {
    return <PhoneQuestion key={state.question.key} question={state.question} teams={state.teams} myTeamId={myTeam.id} onAnswer={onAnswer} />
  }
  return <div className="ph-wait"><Announce text={state.roundName ?? t('Ça arrive…')} /><div className="ph-big">{state.roundName ?? t('Ça arrive…')}</div><div className="ph-hint">{t('Regardez l’écran')}</div></div>
}

function Shell({ team, score, children }) {
  const { lang } = useLang()
  return (
    <div className="qpub-root qpub-phone" lang={lang} style={team ? makeStyle(team.color) : undefined}>
      <header className="ph-head">
        <span className="ph-brand">QPUB <span aria-hidden="true">🍺</span></span>
        {team && <span className="ph-team"><span className="ph-team-name">{team.name}</span><span className="ph-score">{score}</span></span>}
        <LangSwitch />
      </header>
      <Announcer><main className="ph-main">{children}</main></Announcer>
    </div>
  )
}

export default function PhoneApp() {
  return <LangProvider><PhoneGame /></LangProvider>
}

function PhoneGame() {
  const { t } = useLang()
  const [room, setRoom] = useState(null)
  const [isReady, setIsReady] = useState(false)
  useEffect(() => { setRoom(readRoomFromUrl()); setIsReady(true) }, [])
  const { playerId, state, status, error, isNotFound, send } = usePlayerRoom(room)
  const myTeam = state?.teams.find(t => t.id === state.players[phoneTag(playerId)]) ?? null
  useWakeLock(Boolean(myTeam))

  if (!isReady) return <Shell />
  if (!room) return <Shell><CodeEntry onSubmit={setRoom} /></Shell>
  if (status === 'failed') return <Shell><p className="ph-error" role="alert">{t(error)}</p></Shell>
  if (!state) {
    return (
      <Shell>
        <div className="ph-wait">
          <div className="ph-big">{isNotFound ? t('Salle introuvable') : t('Connexion…')}</div>
          {isNotFound && <div className="ph-hint">{t('Vérifiez le code {room} et que l’écran du jeu est ouvert.', { room })}</div>}
          {isNotFound && <button className="ph-secondary" onClick={() => setRoom(null)}>{t('Changer de code')}</button>}
        </div>
      </Shell>
    )
  }
  if (!myTeam) {
    return <Shell><JoinTeam teams={state.teams} onJoin={teamName => send({ type: 'join', teamName })} /></Shell>
  }
  return (
    <Shell team={myTeam} score={state.scores[myTeam.id] || 0}>
      {status === 'reconnecting' && <div className="ph-banner" role="status">{t('Reconnexion…')}</div>}
      <GameScreen state={state} myTeam={myTeam} onAnswer={(key, choice, text) => send(text === undefined ? { type: 'answer', key, choice } : { type: 'answer', key, text })} />
    </Shell>
  )
}
