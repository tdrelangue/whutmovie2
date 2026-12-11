import { useEffect, useRef, useState } from 'react'
import { uid, TEAM_COLORS, makeStyle } from '../utils'
import './SixDegreesView.css'
import { useLang } from '../i18n/lang'

const API = '/api/qpub/sixdegrees'

// Debounced actor-name search against TMDB (proxied through the local server).
function useActorSearch(query) {
  const [results, setResults] = useState([])
  useEffect(() => {
    if (!query.trim()) { setResults([]); return }
    const controller = new AbortController()
    const id = setTimeout(() => {
      fetch(`${API}/search?q=${encodeURIComponent(query)}`, { signal: controller.signal })
        .then(r => r.json())
        .then(data => setResults(data.results ?? []))
        .catch(() => {})
    }, 200)
    return () => { clearTimeout(id); controller.abort() }
  }, [query])
  return results
}

function ActorPicker({ placeholder, onPick, disabled }) {
  const [query, setQuery] = useState('')
  const results = useActorSearch(query)

  const pick = (actor) => {
    onPick(actor)
    setQuery('')
  }

  return (
    <div className="sd-picker">
      <input
        className="sd-picker-input"
        value={query}
        placeholder={placeholder}
        disabled={disabled}
        onChange={e => setQuery(e.target.value)}
      />
      {results.length > 0 && (
        <div className="sd-picker-results">
          {results.map(r => (
            <button key={r.personId} className="sd-picker-row" onClick={() => pick(r)}>
              <span className="sd-picker-name">{r.name}</span>
              {r.knownFor && <span className="sd-picker-credits">{r.knownFor}</span>}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

function NotReady({ message }) {
  const { t } = useLang()
  return (
    <div className="sd-setup-card">
      <div className="sd-title">🔗 Six Degrees</div>
      <div className="sd-body-text">{t(message)}</div>
      <button className="sd-btn" onClick={() => window.location.reload()}>↺ {t('Réessayer')}</button>
    </div>
  )
}

// The routes answer { error } with a 4xx/5xx status: that becomes a thrown
// error, never an empty list that would leave the turn stuck.
async function fetchJson(url, options) {
  const res = await fetch(url, options)
  const data = await res.json().catch(() => ({}))
  if (!res.ok) throw new Error(data.error || 'Erreur inattendue')
  return data
}

async function fetchMovies(personId) {
  return (await fetchJson(`${API}/actor/${personId}/movies`)).movies ?? []
}

async function fetchCast(titleId) {
  return (await fetchJson(`${API}/movie/${titleId}/cast`)).cast ?? []
}

function fetchRandomTarget() {
  return fetchJson(`${API}/random-target`, { method: 'POST' })
}

// ── Setup screen: teams, duplicate mode, starting actor — a random target
//    is drawn (random movie → random cast member, not filtered by fame) the
//    instant a starting actor is picked, in parallel with team setup. A
//    redo button lets you re-roll a target nobody at the table recognizes. ──
function SetupScreen({ teams, onAddTeam, onRemoveTeam, onRenameTeam, duplicateMode, onSetDuplicateMode,
  targetState, targetError, targetName, onPickStart, onRedoTarget, onBegin }) {
  const { t } = useLang()
  return (
    <div className="sd-setup-card">
      <div className="sd-title">🔗 Six Degrees</div>
      <div className="sd-body-text">{t('Reliez deux acteurs par une chaîne de films partagés — comme le jeu de Kevin Bacon.')}</div>

      <div className="sd-setup-section">
        <span className="lbl">{t('Équipes')}</span>
        <div className="sd-teams-list">
          {teams.map(team => (
            <div key={team.id} className="sd-team-row" style={makeStyle(team.color)}>
              <input value={team.name} onChange={e => onRenameTeam(team.id, e.target.value)} />
              <button className="sd-team-remove" onClick={() => onRemoveTeam(team.id)} disabled={teams.length <= 1}>✕</button>
            </div>
          ))}
        </div>
        <button className="sd-add-team-btn" onClick={onAddTeam}>+ {t('Équipe')}</button>
      </div>

      <div className="sd-setup-section">
        <span className="lbl">{t('Mode')}</span>
        <div className="sd-mode-toggle">
          <button className={duplicateMode === 'strict' ? 'active' : ''} onClick={() => onSetDuplicateMode('strict')}>
            {t('Strict — pas de doublons')}
          </button>
          <button className={duplicateMode === 'exploratory' ? 'active' : ''} onClick={() => onSetDuplicateMode('exploratory')}>
            {t('Exploratoire — doublons permis')}
          </button>
        </div>
      </div>

      <div className="sd-setup-section">
        <span className="lbl">{t('Acteur de départ')}</span>
        <ActorPicker placeholder={t('Nom d\'un acteur ou d\'une actrice…')} onPick={onPickStart} disabled={targetState === 'loading'} />
        {targetState === 'loading' && <div className="sd-graph-status">{t('🔄 Tirage de la cible… (vous pouvez continuer à configurer les équipes pendant ce temps)')}</div>}
        {targetState === 'ready' && (
          <div className="sd-target-row">
            <div className="sd-graph-status ok">{t('✓ Cible : {name}', { name: targetName })}</div>
            <button className="sd-btn sd-btn-sm" onClick={onRedoTarget} disabled={targetState === 'loading'}>{t('🔄 Choisir un autre')}</button>
          </div>
        )}
        {targetState === 'error' && <div className="sd-graph-status bad">⚠ {t(targetError)}</div>}
      </div>

      <button className="sd-btn" disabled={targetState !== 'ready' || teams.length < 1} onClick={onBegin}>
        {t('▶ Commencer la partie')}
      </button>
    </div>
  )
}

export default function SixDegreesView() {
  const [status, setStatus] = useState('checking') // 'checking' | 'not-ready' | 'setup' | 'playing' | 'won'
  const [statusMessage, setStatusMessage] = useState('')

  const { t } = useLang()
  const [teams, setTeams] = useState(() => [{ id: uid(), name: t('Équipe {n}', { n: 1 }), color: TEAM_COLORS[0] }])
  const [duplicateMode, setDuplicateMode] = useState('strict')
  const [roundIndex, setRoundIndex] = useState(0)

  const [startActor, setStartActor] = useState(null)
  const [targetState, setTargetState] = useState('idle') // 'idle' | 'loading' | 'ready' | 'error'
  const [targetError, setTargetError] = useState('')
  const [target, setTarget] = useState(null)

  const [path, setPath] = useState([])
  const [turnLog, setTurnLog] = useState([]) // [{ teamIdx, movie }]
  const [currentTeamIdx, setCurrentTeamIdx] = useState(0)
  const [movieChoices, setMovieChoices] = useState(null)
  const [selectedMovie, setSelectedMovie] = useState(null)
  const [validatedMovie, setValidatedMovie] = useState(null)
  const [castChoices, setCastChoices] = useState(null)
  // A failed TMDB call during a turn: its message and how to try again.
  const [loadError, setLoadError] = useState(null)
  const targetRequestRef = useRef(0)

  const loadInto = async (load, setChoices) => {
    setLoadError(null)
    try {
      setChoices(await load())
    } catch (e) {
      setLoadError({ message: e.message, retry: () => loadInto(load, setChoices) })
    }
  }

  useEffect(() => {
    fetch(`${API}/status`)
      .then(r => r.json())
      .then(data => {
        if (data.ready) setStatus('setup')
        else { setStatus('not-ready'); setStatusMessage(data.error || 'Service non prêt.') }
      })
      .catch(() => { setStatus('not-ready'); setStatusMessage('Le service Six Degrees ne répond pas, réessayez.') })
  }, [])

  const addTeam = () => setTeams(ts => [...ts, { id: uid(), name: t('Équipe {n}', { n: ts.length + 1 }), color: TEAM_COLORS[ts.length % TEAM_COLORS.length] }])
  const removeTeam = (id) => setTeams(ts => ts.length > 1 ? ts.filter(t => t.id !== id) : ts)
  const renameTeam = (id, name) => setTeams(ts => ts.map(t => t.id === id ? { ...t, name } : t))

  // Only the latest draw counts: an older answer arriving late is dropped.
  const rollTarget = async () => {
    const request = ++targetRequestRef.current
    setTargetState('loading')
    setTargetError('')
    try {
      const data = await fetchRandomTarget()
      if (request !== targetRequestRef.current) return
      setTarget(data)
      setTargetState('ready')
    } catch (e) {
      if (request !== targetRequestRef.current) return
      setTargetState('error')
      setTargetError(e.message)
    }
  }

  const pickStart = (actor) => {
    setStartActor(actor)
    rollTarget()
  }

  const beginRound = async () => {
    setPath([startActor])
    setTurnLog([])
    setCurrentTeamIdx(roundIndex % teams.length)
    setValidatedMovie(null)
    setCastChoices(null)
    setSelectedMovie(null)
    setStatus('playing')
    await loadInto(() => fetchMovies(startActor.personId), setMovieChoices)
  }

  const validateMovie = async () => {
    const movie = selectedMovie
    setValidatedMovie(movie)
    setSelectedMovie(null)
    setMovieChoices(null)
    await loadInto(() => fetchCast(movie.titleId), setCastChoices)
  }

  const pickActor = async (actor) => {
    const nextPath = [...path, actor]
    const nextLog = [...turnLog, { teamIdx: currentTeamIdx, movie: validatedMovie }]
    setPath(nextPath)
    setTurnLog(nextLog)
    setValidatedMovie(null)
    setCastChoices(null)

    if (actor.personId === target.targetId) {
      setStatus('won')
      return
    }
    const nextTeamIdx = (currentTeamIdx + 1) % teams.length
    setCurrentTeamIdx(nextTeamIdx)
    await loadInto(() => fetchMovies(actor.personId), setMovieChoices)
  }

  const nextRound = () => {
    setRoundIndex(r => r + 1)
    setStartActor(null)
    setTargetState('idle')
    setTarget(null)
    setPath([])
    setTurnLog([])
    setMovieChoices(null)
    setSelectedMovie(null)
    setValidatedMovie(null)
    setCastChoices(null)
    setStatus('setup')
  }

  if (status === 'checking') return <div className="sd-view sd-loading">{t('Connexion au service Six Degrees…')}</div>
  if (status === 'not-ready') return <div className="sd-view"><NotReady message={statusMessage} /></div>

  if (status === 'setup') {
    return (
      <div className="sd-view">
        <SetupScreen
          teams={teams} onAddTeam={addTeam} onRemoveTeam={removeTeam} onRenameTeam={renameTeam}
          duplicateMode={duplicateMode} onSetDuplicateMode={setDuplicateMode}
          targetState={targetState} targetError={targetError} targetName={target?.targetName}
          onPickStart={pickStart} onRedoTarget={rollTarget} onBegin={beginRound}
        />
      </div>
    )
  }

  const currentTeam = teams[currentTeamIdx]
  const currentActor = path[path.length - 1]
  const isWon = status === 'won'

  return (
    <div className="sd-view">
      <div className="sd-game">
        <div className="sd-endpoints">
          <div className="sd-endpoint sd-endpoint--start">
            <span className="lbl">{t('Départ')}</span>
            <span className="sd-endpoint-name">{startActor.name}</span>
          </div>
          <div className="sd-endpoint-arrow">→</div>
          <div className="sd-endpoint sd-endpoint--target">
            <span className="lbl">{t('Cible')}</span>
            <span className="sd-endpoint-name">{target.targetName}</span>
          </div>
        </div>

        <div className="sd-path">
          {path.map((a, i) => (
            <div key={`${a.personId}-${i}`} className={`sd-path-chip ${i === path.length - 1 ? 'current' : ''}`}>
              {a.name}
            </div>
          ))}
        </div>

        {isWon ? (
          <div className="sd-win">
            <div className="sd-win-title">🏆 {t('Chaîne complète !')}</div>
            <div className="sd-win-line">{t('{n} lien(s) utilisé(s)', { n: path.length - 1 })}</div>
            <div className="sd-win-links">
              {turnLog.map((step, i) => (
                <div key={i} className="sd-win-link" style={makeStyle(teams[step.teamIdx].color)}>
                  <span className="sd-win-link-team">{teams[step.teamIdx].name}</span>
                  {' '}{path[i].name} — <em>{step.movie.titleName}</em> — {path[i + 1].name}
                </div>
              ))}
            </div>
            <button className="sd-btn" onClick={nextRound}>↺ {t('Manche suivante')}</button>
          </div>
        ) : (
          <div className="sd-turn">
            <div className="sd-turn-banner" style={makeStyle(currentTeam.color)}>
              {t('Au tour de')} <strong>{currentTeam.name}</strong> — {currentActor.name}
            </div>
            {loadError && (
              <div className="sd-load-error" role="alert">
                {t(loadError.message)}{' '}
                <button type="button" className="sd-btn" onClick={loadError.retry}>↺ {t('Réessayer')}</button>
              </div>
            )}

            {!validatedMovie && (
              <div className="sd-choice-list">
                <span className="lbl">{t('1. Choisissez un film de {name}…', { name: currentActor.name })}</span>
                {movieChoices === null ? (
                  <div className="sd-choice-loading">{t('Chargement…')}</div>
                ) : (
                  <div className="sd-choice-grid">
                    {movieChoices.map(m => (
                      <button
                        key={m.titleId}
                        className={`sd-choice-btn ${selectedMovie?.titleId === m.titleId ? 'selected' : ''}`}
                        onClick={() => setSelectedMovie(m)}
                      >
                        {m.titleName}{m.releaseYear ? ` (${m.releaseYear})` : ''}
                      </button>
                    ))}
                  </div>
                )}
                {selectedMovie && (
                  <div className="sd-validate-row">
                    <span>{t('« {title} » — une fois validé, impossible de revenir en arrière.', { title: selectedMovie.titleName })}</span>
                    <button className="sd-btn sd-btn-sm" onClick={validateMovie}>{t('✓ Valider ce film')}</button>
                  </div>
                )}
              </div>
            )}

            {validatedMovie && (
              <div className="sd-choice-list">
                <span className="lbl">{t('2. « {title} » — choisissez le prochain acteur…', { title: validatedMovie.titleName })}</span>
                {castChoices === null ? (
                  <div className="sd-choice-loading">{t('Chargement…')}</div>
                ) : (
                  <div className="sd-choice-grid">
                    {castChoices.map(c => {
                      const alreadyUsed = path.some(p => p.personId === c.personId)
                      const blocked = alreadyUsed && duplicateMode === 'strict'
                      return (
                        <button
                          key={c.personId}
                          className={`sd-choice-btn ${alreadyUsed ? 'used' : ''}`}
                          disabled={blocked}
                          onClick={() => pickActor(c)}
                        >
                          {c.name}{alreadyUsed && !blocked ? ` ${t('(déjà utilisé)')}` : ''}
                        </button>
                      )
                    })}
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  )
}
