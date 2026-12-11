'use client'

import { useState } from 'react'
import { makeStyle } from '../utils'
import { TEAM_NAME_MAX, cleanTeamName } from '../room/protocol'

function TeamRow({ team, score, canRemove, send }) {
  const [draft, setDraft] = useState(null)
  const isEditing = draft !== null

  const handleSave = (event) => {
    event.preventDefault()
    const name = cleanTeamName(draft)
    if (name && name !== team.name) send({ type: 'teamRename', teamId: team.id, name })
    setDraft(null)
  }
  const handleRemove = () => {
    if (window.confirm(`Retirer l’équipe « ${team.name} » ?`)) send({ type: 'teamRemove', teamId: team.id })
  }

  return (
    <li className="pr-team" style={makeStyle(team.color)}>
      {isEditing ? (
        <form className="pr-team-edit" onSubmit={handleSave}>
          <input className="pr-input" value={draft} maxLength={TEAM_NAME_MAX} autoFocus
            aria-label={`Nouveau nom pour ${team.name}`} onChange={e => setDraft(e.target.value)} />
          <button className="pr-btn pr-btn--small" type="submit">OK</button>
          <button className="pr-btn pr-btn--small pr-btn--ghost" type="button" onClick={() => setDraft(null)}>Annuler</button>
        </form>
      ) : (
        <>
          <span className="pr-team-name">{team.name}</span>
          <span className="pr-team-meta">{team.phones > 0 ? `📱${team.phones}` : ''}</span>
          <span className="pr-team-score">{score}</span>
          <button className="pr-icon" onClick={() => setDraft(team.name)} aria-label={`Renommer ${team.name}`}>✎</button>
          {canRemove && <button className="pr-icon" onClick={handleRemove} aria-label={`Retirer ${team.name}`}>✕</button>}
        </>
      )}
    </li>
  )
}

// Teams as the presenter manages them: add, rename, remove (before the game).
export default function PresenterTeams({ state, send }) {
  const [name, setName] = useState('')
  const canAdd = state.teams.length < 12

  const handleAdd = (event) => {
    event.preventDefault()
    const clean = cleanTeamName(name)
    if (!clean) return
    send({ type: 'teamAdd', name: clean })
    setName('')
  }

  return (
    <section className="pr-panel" aria-label="Équipes">
      {state.teams.length === 0 && <p className="pr-muted">Aucune équipe. Ajoutez-en ou laissez les joueurs rejoindre avec leur téléphone.</p>}
      <ul className="pr-teams">
        {state.teams.map(team => (
          <TeamRow key={team.id} team={team} score={state.scores[team.id] || 0} canRemove={!state.gameActive} send={send} />
        ))}
      </ul>
      {canAdd && (
        <form className="pr-add" onSubmit={handleAdd}>
          <input className="pr-input" value={name} maxLength={TEAM_NAME_MAX} placeholder="Nouvelle équipe"
            aria-label="Nom de la nouvelle équipe" onChange={e => setName(e.target.value)} />
          <button className="pr-btn" type="submit" disabled={!cleanTeamName(name)}>+ Ajouter</button>
        </form>
      )}
    </section>
  )
}
