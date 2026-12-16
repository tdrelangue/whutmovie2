// TMDB wrapper for the Six Degrees mini-game (hidden qpub page). Random
// targets are deliberately not biased toward famous people: obscure
// actors are part of the fun.

const BASE_URL = 'https://api.themoviedb.org/3'

function apiKey() {
  const key = process.env.TMDB_API_KEY
  if (!key) throw new Error('TMDB_API_KEY non configurée.')
  return key
}

export function isConfigured() {
  return Boolean(process.env.TMDB_API_KEY)
}

export async function tmdbGet(path, params = {}) {
  const url = new URL(BASE_URL + path)
  url.searchParams.set('api_key', apiKey())
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== null) url.searchParams.set(key, String(value))
  }
  const res = await fetch(url)
  if (!res.ok) throw new Error(`TMDB a répondu ${res.status} pour ${path}`)
  return res.json()
}

export async function searchPerson(query, limit = 10) {
  const data = await tmdbGet('/search/person', { query, include_adult: 'false' })
  return (data.results ?? []).slice(0, limit).map(p => ({
    personId: p.id,
    name: p.name,
    knownFor: (p.known_for ?? []).slice(0, 2).map(kf => kf.title ?? kf.name).filter(Boolean).join(', '),
  }))
}

export async function personMovies(personId) {
  const data = await tmdbGet(`/person/${personId}/movie_credits`)
  const movies = (data.cast ?? [])
    .filter(m => m.title)
    .map(m => ({ titleId: m.id, titleName: m.title, releaseYear: (m.release_date ?? '').slice(0, 4) }))
  movies.sort((a, b) => (a.releaseYear || '0000').localeCompare(b.releaseYear || '0000'))
  return movies
}

export async function movieCast(titleId, limit = 25) {
  const data = await tmdbGet(`/movie/${titleId}/credits`)
  return (data.cast ?? []).slice(0, limit).map(c => ({ personId: c.id, name: c.name }))
}

const LANGUAGE_POOL = [null, null, null, 'en', 'fr', 'hi', 'ja', 'es', 'it', 'ko', 'de']

function randInt(min, max) {
  return Math.floor(Math.random() * (max - min + 1)) + min
}

export async function randomTarget() {
  const decadeStart = randInt(1930, 2015)
  const params = {
    'primary_release_date.gte': `${decadeStart}-01-01`,
    'primary_release_date.lte': `${decadeStart + 9}-12-31`,
    'vote_count.gte': 10,
    sort_by: 'popularity.desc',
  }
  const language = LANGUAGE_POOL[randInt(0, LANGUAGE_POOL.length - 1)]
  if (language) params.with_original_language = language

  const firstPage = await tmdbGet('/discover/movie', { ...params, page: 1 })
  const totalPages = Math.max(1, Math.min(firstPage.total_pages ?? 1, 500))
  const page = randInt(1, totalPages)
  const data = page === 1 ? firstPage : await tmdbGet('/discover/movie', { ...params, page })
  const movies = data.results ?? []
  if (movies.length === 0) throw new Error('Aucun film trouvé pour ces critères — réessayez.')

  const movie = movies[randInt(0, movies.length - 1)]
  const cast = await movieCast(movie.id, 15)
  if (cast.length === 0) throw new Error("Le film choisi n'a pas de casting exploitable — réessayez.")
  const actor = cast[randInt(0, cast.length - 1)]
  return { targetId: actor.personId, targetName: actor.name, sourceMovie: movie.title }
}
