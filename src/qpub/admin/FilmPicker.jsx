import { useEffect, useRef, useState } from 'react'
import { FilmCard } from '../game/AnswerMedia'
import { pickFilmPatch, readFilm, removeFilmPatch } from '../film'
import { useLang } from '../i18n/lang'
import './FilmPicker.css'

async function fetchJson(url, signal) {
  const res = await fetch(url, { signal })
  const body = await res.json().catch(() => ({}))
  if (!res.ok) throw new Error(body.error || 'TMDB est indisponible, réessayez.')
  return body
}

function FilmResults({ results, pickingId, onPick }) {
  const { t } = useLang()
  if (results.length === 0) return <p className="film-search-note" role="status">{t('Aucun film trouvé. Essayez le titre original.')}</p>
  return (
    <ul className="film-results">
      {results.map(film => (
        <li key={film.tmdbId}>
          <button type="button" className="film-result" disabled={pickingId !== null} onClick={() => onPick(film.tmdbId)}>
            {film.thumbUrl ? <img src={film.thumbUrl} alt="" loading="lazy" /> : <span className="film-result-blank" aria-hidden="true">🎬</span>}
            <span className="film-result-text">
              <strong>{film.title}</strong> {film.year && `(${film.year})`}
              {film.originalTitle !== film.title && <em>{film.originalTitle}</em>}
            </span>
            {pickingId === film.tmdbId && <span className="film-result-busy" role="status">{t('Ajout…')}</span>}
          </button>
        </li>
      ))}
    </ul>
  )
}

function FilmSearch({ initialQuery, onPicked, onClose }) {
  const { t, lang } = useLang()
  const [query, setQuery] = useState(initialQuery)
  const [results, setResults] = useState(null)
  const [isSearching, setIsSearching] = useState(false)
  const [pickingId, setPickingId] = useState(null)
  const [error, setError] = useState(null)
  const requestRef = useRef(null)

  useEffect(() => () => requestRef.current?.abort(), [])

  // Only the latest request counts: a new one cancels the one before.
  const load = async (url, onLoaded, setIdle) => {
    requestRef.current?.abort()
    const request = new AbortController()
    requestRef.current = request
    setError(null)
    try {
      onLoaded(await fetchJson(url, request.signal))
    } catch (e) {
      if (!request.signal.aborted) setError(e.message)
    } finally {
      if (requestRef.current === request) setIdle()
    }
  }

  const search = () => {
    if (!query.trim() || isSearching || pickingId !== null) return
    setIsSearching(true)
    load(`/api/qpub/films?${new URLSearchParams({ q: query.trim(), lang })}`, body => setResults(body.results), () => setIsSearching(false))
  }

  const pick = (tmdbId) => {
    setPickingId(tmdbId)
    load(`/api/qpub/films/${tmdbId}?lang=${lang}`, body => onPicked(body.film), () => setPickingId(null))
  }

  const handleKeyDown = (e) => {
    if (e.key === 'Enter') { e.preventDefault(); search() }
    if (e.key === 'Escape') onClose()
  }

  return (
    <div className="film-search">
      <div className="video-field-row">
        <input type="text" className="qi-input link-input" autoFocus maxLength={100}
          placeholder={t('Titre du film…')} aria-label={t('Titre du film')}
          value={query} onChange={e => setQuery(e.target.value)} onKeyDown={handleKeyDown} />
        <button type="button" className="add-btn" disabled={!query.trim() || isSearching || pickingId !== null} onClick={search}>
          {isSearching ? t('Recherche…') : t('Chercher')}
        </button>
        <button type="button" className="icon-btn sm" onClick={onClose} aria-label={t('Fermer la recherche')}>✕</button>
      </div>
      {error && <span className="url-warn" role="alert">⚠ {t(error)}</span>}
      {results && <FilmResults results={results} pickingId={pickingId} onPick={pick} />}
    </div>
  )
}

function FilmOptions({ question, film, hasTrailer, onPatch }) {
  const { t } = useLang()
  const trailerLink = question.trailerLink || ''
  const isHandTyped = trailerLink && !film.trailers.some(trailer => trailer.link === trailerLink)
  const handleImage = (e) => onPatch({ film: { ...film, image: e.target.value } })
  const handleTrailer = (e) => onPatch({ trailerLink: e.target.value })

  return (
    <div className="film-options">
      <label className="film-option">
        <span className="lbl">{t('Image montrée')}</span>
        <select value={film.image} onChange={handleImage}>
          {film.posterUrl && <option value="poster">{t('Affiche')}</option>}
          {film.sceneUrl && <option value="scene">{t('Image du film')}</option>}
          <option value="none">{t('Aucune image')}</option>
        </select>
      </label>
      {hasTrailer && (
        <label className="film-option">
          <span className="lbl">{t('Bande-annonce montrée')}</span>
          <select value={trailerLink} onChange={handleTrailer}>
            <option value="">{t('Aucune bande-annonce')}</option>
            {film.trailers.map(trailer => (
              <option key={trailer.link} value={trailer.link}>
                {trailer.language ? `${trailer.language.toUpperCase()} · ` : ''}{trailer.name}
              </option>
            ))}
            {isHandTyped && <option value={trailerLink}>{t('Lien saisi à la main')}</option>}
          </select>
        </label>
      )}
      {hasTrailer && film.trailers.length === 0 && <span className="url-warn">{t('TMDB n\'a pas de bande-annonce pour ce film : collez un lien YouTube ci-dessous.')}</span>}
      {question.posterUrl && <span className="link-priority-hint">{t('Votre propre image est montrée à la place de celle du film.')}</span>}
    </div>
  )
}

// What the question already says about its film, to save typing.
function guessTitle(question) {
  return (question.options?.[question.correctIdx] || question.hint || question.expected || '').slice(0, 100)
}

/**
 * Optional film of a question's answer, found on TMDB: its card (image,
 * title, year) and its trailer are shown once the answer is revealed.
 */
export default function FilmPicker({ question, onPatch, hasTrailer = true }) {
  const { t } = useLang()
  const [isOpen, setIsOpen] = useState(false)
  const film = readFilm(question)

  const handlePicked = (picked) => {
    onPatch(pickFilmPatch(question, picked, hasTrailer))
    setIsOpen(false)
  }

  return (
    <div className="qi-row film-picker">
      <span className="lbl">{t('Fiche du film, montrée avec la réponse (optionnel)')}</span>
      {film && (
        <>
          <FilmCard film={film} />
          <FilmOptions question={question} film={film} hasTrailer={hasTrailer} onPatch={onPatch} />
        </>
      )}
      {isOpen
        ? <FilmSearch initialQuery={film?.title ?? guessTitle(question)} onPicked={handlePicked} onClose={() => setIsOpen(false)} />
        : (
          <div className="video-field-row">
            <button type="button" className="file-btn" onClick={() => setIsOpen(true)}>
              🔎 {film ? t('Changer de film') : t('Trouver le film sur TMDB…')}
            </button>
            {film && <button type="button" className="icon-btn sm" onClick={() => onPatch(removeFilmPatch(question, hasTrailer))}>✕ {t('Retirer la fiche')}</button>}
          </div>
        )}
    </div>
  )
}
