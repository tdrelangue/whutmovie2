'use client'

import { useEffect, useState } from 'react'
import { makeStyle } from '../utils'
import './RoomPanel.css'

const STATUS_TEXT = {
  idle: 'Fermée',
  connecting: 'Connexion…',
  connected: 'Ouverte',
  reconnecting: 'Reconnexion…',
  closed: 'Fermée',
  failed: 'Erreur',
}

export function joinUrl(room) {
  return `${window.location.origin}/post-credits/play?r=${room}`
}

// The key travels after the #, so it is never sent to the server in a URL.
function presenterUrl(room, presenterKey) {
  return `${window.location.origin}/post-credits/host?r=${room}#k=${presenterKey}`
}

function useQrCode(text) {
  const [dataUrl, setDataUrl] = useState(null)
  useEffect(() => {
    if (!text) return undefined
    let isCancelled = false
    import('qrcode')
      .then(({ default: QRCode }) => QRCode.toDataURL(text, { margin: 1, width: 480, color: { dark: '#06060D', light: '#FFFFFF' } }))
      .then(url => { if (!isCancelled) setDataUrl(url) })
      .catch(() => { if (!isCancelled) setDataUrl(null) })
    return () => { isCancelled = true }
  }, [text])
  return text ? dataUrl : null
}

function TeamList({ teams, players }) {
  const counts = {}
  Object.values(players).forEach(teamId => { counts[teamId] = (counts[teamId] || 0) + 1 })
  if (teams.length === 0) return <p className="room-empty">Aucune équipe pour l&apos;instant.</p>
  return (
    <ul className="room-teams">
      {teams.map(team => (
        <li key={team.id} className="room-team" style={makeStyle(team.color)}>
          <span className="room-team-name">{team.name}</span>
          <span className="room-team-count">
            {counts[team.id] ? `📱 ${counts[team.id]}` : 'sans téléphone'}
          </span>
        </li>
      ))}
    </ul>
  )
}

// The lobby on the big screen: room code, QR code and the teams as they join.
export default function RoomPanel({ room, presenterKey, mode, status, error, teams, players, onRetry, onClose }) {
  const [isPresenterShown, setIsPresenterShown] = useState(false)
  const url = room ? joinUrl(room) : null
  const qr = useQrCode(url)
  const hostUrl = room && presenterKey && isPresenterShown ? presenterUrl(room, presenterKey) : null
  const hostQr = useQrCode(hostUrl)
  const isFailed = status === 'failed'

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-box room-box" role="dialog" aria-label="Salle des téléphones" onClick={e => e.stopPropagation()}>
        <div className="modal-head">
          <span className="modal-title">📱 Jouer avec les téléphones</span>
          <button className="modal-close" onClick={onClose} aria-label="Fermer">✕</button>
        </div>

        <div className="room-body">
          <div className="room-join">
            {isFailed ? (
              <div className="room-error">
                <p>{error || 'Connexion impossible.'}</p>
                <button className="room-retry" onClick={onRetry}>Réessayer</button>
              </div>
            ) : isPresenterShown ? (
              <>
                <div className="room-qr room-qr--presenter">
                  {hostQr ? <img src={hostQr} alt="QR code du téléphone du présentateur" /> : <span>…</span>}
                </div>
                <div className="room-presenter-warning">
                  🎤 Téléphone du présentateur. Ne le montrez pas aux joueurs :
                  il donne les réponses et le contrôle du jeu.
                </div>
                <button className="room-presenter-toggle" onClick={() => setIsPresenterShown(false)}>← QR des joueurs</button>
              </>
            ) : (
              <>
                <div className="room-qr">
                  {qr ? <img src={qr} alt={`QR code pour rejoindre la salle ${room}`} /> : <span>Connexion…</span>}
                </div>
                <div className="room-code-label">Code de la salle</div>
                <div className="room-code">{room ?? '·····'}</div>
                {url && <div className="room-url">{url}</div>}
                {presenterKey && (
                  <button className="room-presenter-toggle" onClick={() => setIsPresenterShown(true)}>🎤 QR du présentateur</button>
                )}
              </>
            )}
            <div className={`room-status room-status--${status}`}>
              ● {STATUS_TEXT[status] ?? status}
              {mode === 'local' && <span className="room-local"> · mode test (cet ordinateur seulement)</span>}
            </div>
          </div>

          <div className="room-side">
            <div className="room-side-title">Équipes</div>
            <TeamList teams={teams} players={players} />
            <p className="room-help">
              Scannez le QR code, entrez le nom de votre équipe et attendez le lancement.
              Les QCM et les questions à deux choix se jouent sur le téléphone ; le premier
              qui répond prend la main.
            </p>
          </div>
        </div>
      </div>
    </div>
  )
}
