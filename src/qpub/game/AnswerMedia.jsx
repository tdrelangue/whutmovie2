import { useEffect, useRef, useState } from 'react'
import VideoBox from './VideoBox'
import { useMediaRemoteEntry } from '../media/media-remote'
import { filmImage, readFilm } from '../film'
import { useLang } from '../i18n/lang'
import './AnswerMedia.css'

/** A film's image, title, year, director and length. */
export function FilmCard({ film, imageUrl = filmImage(film) }) {
  const { t } = useLang()
  const facts = [film.year, film.director, film.runtime && t('{n} min', { n: film.runtime })].filter(Boolean)
  return (
    <div className={`film-card ${film.image === 'scene' ? 'film-card--scene' : ''}`}>
      {imageUrl && <img className="film-card-image" src={imageUrl} alt="" />}
      <div className="film-card-text">
        <div className="film-card-title">{film.title}</div>
        {film.originalTitle && film.originalTitle !== film.title && <div className="film-card-original">{film.originalTitle}</div>}
        {facts.length > 0 && <div className="film-card-facts">{facts.join(' · ')}</div>}
      </div>
    </div>
  )
}

// Starts by itself: it's on screen because someone just asked for it.
function Trailer({ question, isAutoplayed }) {
  const videoRef = useRef(null)
  useEffect(() => {
    if (isAutoplayed) videoRef.current?.play()
  }, [isAutoplayed])
  return (
    <div className="answer-trailer">
      <VideoBox ref={videoRef} className="answer-trailer-video" link={question.trailerLink} fileUrl={question.trailerUrl} remoteRole="trailer" />
    </div>
  )
}

// The poster as large as it fits, with the trailer behind a button under it.
// Without a film or a poster there is only the trailer, so it shows directly.
function AnswerStage({ question, film }) {
  const { t } = useLang()
  const imageUrl = question.posterUrl || (film && filmImage(film))
  const hasCard = Boolean(film || imageUrl)
  const [isTrailerOpen, setIsTrailerOpen] = useState(false)
  // While the trailer is closed, the presenter's phone opens it from here.
  const openerRef = useRef({ play: () => setIsTrailerOpen(true) })
  useMediaRemoteEntry(hasCard && !isTrailerOpen ? 'trailer' : null, openerRef)

  if (!hasCard) return <div className="answer-stage"><Trailer question={question} /></div>
  const classes = ['answer-stage-inner', isTrailerOpen ? 'has-trailer' : 'is-poster', !imageUrl && 'has-no-image'].filter(Boolean).join(' ')
  return (
    <div className="answer-stage">
      <div className={classes}>
        {film
          ? <FilmCard film={film} imageUrl={imageUrl} />
          : <img className="answer-poster" src={imageUrl} alt={t('affiche')} />}
        <button type="button" className="trailer-btn" aria-expanded={isTrailerOpen} onClick={() => setIsTrailerOpen(isOpen => !isOpen)}>
          {isTrailerOpen ? t('✕ Fermer la bande-annonce') : t('▶ Bande-annonce')}
        </button>
        {isTrailerOpen && <Trailer question={question} isAutoplayed />}
      </div>
    </div>
  )
}

/**
 * The large zone of a question. Until the answer is revealed it shows the
 * question (children). Then, when there is a trailer, the film's poster takes
 * the whole zone; a card alone goes under the question. An image chosen by
 * hand wins over the film's one.
 */
export default function AnswerMedia({ question, isRevealed, children }) {
  const film = isRevealed ? readFilm(question) : null
  const hasTrailer = isRevealed && Boolean(question.trailerUrl || question.trailerLink)
  if (hasTrailer) return <AnswerStage question={question} film={film} />
  // The synopsis already shows the image chosen by hand.
  return <>{children}{film && <FilmCard film={film} imageUrl={question.posterUrl ? null : undefined} />}</>
}
