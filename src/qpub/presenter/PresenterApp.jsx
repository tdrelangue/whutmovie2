'use client'

import { useEffect, useState } from 'react'
import { readPresenterAccess, usePresenterRoom } from './use-presenter-room'
import PresenterGame from './PresenterGame'
import PresenterTeams from './PresenterTeams'
import { LangProvider, LangSwitch, useLang } from '../i18n/lang'
import '../styles/global.css'
import './presenter.css'

const STATUS_TEXT = { connecting: 'Connexion…', connected: 'Connecté', reconnecting: 'Reconnexion…', failed: 'Erreur', closed: 'Fermé' }

function Shell({ room, status, children }) {
  const { t, lang } = useLang()
  return (
    <div className="qpub-root qpub-presenter" lang={lang}>
      <header className="pr-head">
        <div className="pr-id">
          <span className="pr-brand"><span aria-hidden="true">🎤</span> {t('Présentateur')}</span>
          {room && <span className={`pr-status pr-status--${status}`} role="status">{room} · {t(STATUS_TEXT[status] ?? '')}</span>}
        </div>
        <LangSwitch />
      </header>
      <main className="pr-main">{children}</main>
    </div>
  )
}

function Tabs({ tab, onTab, teamCount }) {
  const { t } = useLang()
  return (
    <nav className="pr-tabs" aria-label={t('Écrans du présentateur')}>
      <button type="button" aria-pressed={tab === 'game'} className={tab === 'game' ? 'is-active' : ''} onClick={() => onTab('game')}>{t('Jeu')}</button>
      <button type="button" aria-pressed={tab === 'teams'} className={tab === 'teams' ? 'is-active' : ''} onClick={() => onTab('teams')}>{t('Équipes')} ({teamCount})</button>
    </nav>
  )
}

// The presenter's phone: runs the whole game from one phone, or alongside
// the laptop and the players' phones.
export default function PresenterApp() {
  return <LangProvider><PresenterRemote /></LangProvider>
}

function PresenterRemote() {
  const { t } = useLang()
  const [access, setAccess] = useState(undefined)
  const [tab, setTab] = useState('game')
  useEffect(() => { setAccess(readPresenterAccess()) }, [])
  const { state, status, error, isNotFound, send } = usePresenterRoom(access)

  if (access === undefined) return <Shell />
  if (!access) {
    return <Shell><p className="pr-error">{t('Lien présentateur invalide. Scannez le QR code « présentateur » affiché par l’ordinateur.')}</p></Shell>
  }
  if (status === 'failed') return <Shell room={access.room} status={status}><p className="pr-error">{t(error)}</p></Shell>
  if (!state) {
    return (
      <Shell room={access.room} status={status}>
        <p className="pr-muted">{isNotFound ? t('Pas de réponse de l’ordinateur. Vérifiez que le jeu est ouvert.') : t('Connexion…')}</p>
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
