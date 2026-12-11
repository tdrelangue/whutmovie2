'use client'

import { useEffect, useState } from 'react'
import { readPresenterAccess, usePresenterRoom } from './use-presenter-room'
import PresenterGame from './PresenterGame'
import PresenterTeams from './PresenterTeams'
import '../styles/global.css'
import './presenter.css'

const STATUS_TEXT = { connecting: 'Connexion…', connected: 'Connecté', reconnecting: 'Reconnexion…', failed: 'Erreur', closed: 'Fermé' }

function Shell({ room, status, children }) {
  return (
    <div className="qpub-root qpub-presenter">
      <header className="pr-head">
        <span className="pr-brand">🎤 Présentateur</span>
        {room && <span className={`pr-status pr-status--${status}`}>{room} · {STATUS_TEXT[status] ?? ''}</span>}
      </header>
      <main className="pr-main">{children}</main>
    </div>
  )
}

function Tabs({ tab, onTab, teamCount }) {
  return (
    <div className="pr-tabs" role="tablist">
      <button role="tab" aria-selected={tab === 'game'} className={tab === 'game' ? 'is-active' : ''} onClick={() => onTab('game')}>Jeu</button>
      <button role="tab" aria-selected={tab === 'teams'} className={tab === 'teams' ? 'is-active' : ''} onClick={() => onTab('teams')}>Équipes ({teamCount})</button>
    </div>
  )
}

// The presenter's phone: runs the whole game from one phone, or alongside
// the laptop and the players' phones.
export default function PresenterApp() {
  const [access, setAccess] = useState(undefined)
  const [tab, setTab] = useState('game')
  useEffect(() => { setAccess(readPresenterAccess()) }, [])
  const { state, status, error, isNotFound, send } = usePresenterRoom(access)

  if (access === undefined) return <Shell />
  if (!access) {
    return <Shell><p className="pr-error">Lien présentateur invalide. Scannez le QR code « présentateur » affiché par l’ordinateur.</p></Shell>
  }
  if (status === 'failed') return <Shell room={access.room} status={status}><p className="pr-error">{error}</p></Shell>
  if (!state) {
    return (
      <Shell room={access.room} status={status}>
        <p className="pr-muted">{isNotFound ? 'Pas de réponse de l’ordinateur. Vérifiez que le jeu est ouvert.' : 'Connexion…'}</p>
      </Shell>
    )
  }
  return (
    <Shell room={access.room} status={status}>
      <Tabs tab={tab} onTab={setTab} teamCount={state.teams.length} />
      {tab === 'teams' ? <PresenterTeams state={state} send={send} /> : <PresenterGame state={state} send={send} />}
    </Shell>
  )
}
