import VideoBox from './VideoBox'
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

/**
 * The large zone of a question. Until the answer is revealed it shows the
 * question (children). Then a trailer takes the whole zone, beside the
 * film's card; a card alone goes under the question. An image chosen by hand
 * wins over the film's one.
 */
export default function AnswerMedia({ question, isRevealed, children }) {
  const { t } = useLang()
  const film = isRevealed ? readFilm(question) : null
  const hasTrailer = isRevealed && Boolean(question.trailerUrl || question.trailerLink)

  if (!hasTrailer) {
    // The synopsis already shows the image chosen by hand.
    return <>{children}{film && <FilmCard film={film} imageUrl={question.posterUrl ? null : undefined} />}</>
  }
  return (
    <div className="answer-stage">
      <div className="answer-stage-inner">
        {film && <FilmCard film={film} imageUrl={question.posterUrl || undefined} />}
        {!film && question.posterUrl && <img className="answer-poster" src={question.posterUrl} alt={t('affiche')} />}
        <div className="answer-trailer">
          <VideoBox className="answer-trailer-video" link={question.trailerLink} fileUrl={question.trailerUrl} remoteRole="trailer" />
        </div>
      </div>
    </div>
  )
}
