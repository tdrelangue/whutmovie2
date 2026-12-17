// The film behind a question's answer, picked on TMDB in the editor and
// shown once the answer is revealed. Kept in the question as `film`.

import { getYouTubeId } from './utils'

const TMDB_IMAGES = 'https://image.tmdb.org/'
const IMAGE_CHOICES = ['poster', 'scene', 'none']

const text = (value) => (typeof value === 'string' ? value : '')
const image = (value) => (text(value).startsWith(TMDB_IMAGES) ? value : null)

/** A question's film with clean values, or null. Game files can come from anywhere. */
export function readFilm(question) {
  const film = question?.film
  if (!film || typeof film !== 'object' || !text(film.title)) return null
  return {
    tmdbId: film.tmdbId,
    title: film.title,
    originalTitle: text(film.originalTitle),
    year: text(film.year),
    director: text(film.director),
    runtime: Number.isFinite(film.runtime) ? film.runtime : null,
    posterUrl: image(film.posterUrl),
    sceneUrl: image(film.sceneUrl),
    image: IMAGE_CHOICES.includes(film.image) ? film.image : 'poster',
    trailers: Array.isArray(film.trailers) ? film.trailers.filter(trailer => getYouTubeId(text(trailer?.link))) : [],
  }
}

/** The image to show on the card, or null. */
export function filmImage(film) {
  if (film.image === 'none') return null
  return film.image === 'scene' ? film.sceneUrl : film.posterUrl
}

// A trailer link typed by hand is never replaced; one that came with a film
// follows the film.
function cameWithFilm(question) {
  if (!question.trailerLink) return true
  return Boolean(readFilm(question)?.trailers.some(trailer => trailer.link === question.trailerLink))
}

/** Question fields to change when a film is picked. The duel has no trailer of its own. */
export function pickFilmPatch(question, film, hasTrailer) {
  const patch = { film: { ...film, image: film.posterUrl || !film.sceneUrl ? 'poster' : 'scene' } }
  if (!hasTrailer || !cameWithFilm(question)) return patch
  return { ...patch, trailerLink: film.trailers[0]?.link ?? '' }
}

/** Question fields to change when the film is taken off. */
export function removeFilmPatch(question, hasTrailer) {
  return hasTrailer && cameWithFilm(question) ? { film: null, trailerLink: '' } : { film: null }
}
