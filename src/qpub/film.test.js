import { describe, expect, test } from 'vitest'
import { filmImage, pickFilmPatch, readFilm, removeFilmPatch } from './film'

const link = (id) => `https://www.youtube.com/watch?v=${id}`
const UP = { tmdbId: 1, title: 'Là-haut', posterUrl: 'https://image.tmdb.org/t/p/w500/up.jpg', sceneUrl: null, trailers: [{ link: link('aaaaaaaaaaa'), name: 'VF' }] }
const JAWS = { tmdbId: 2, title: 'Les Dents de la mer', posterUrl: null, sceneUrl: 'https://image.tmdb.org/t/p/w780/jaws.jpg', trailers: [] }

describe('picking the film of an answer', () => {
  test('fills the trailer when there is none', () => {
    expect(pickFilmPatch({ trailerLink: '' }, UP, true)).toEqual({ film: { ...UP, image: 'poster' }, trailerLink: link('aaaaaaaaaaa') })
  })

  test('keeps a trailer typed by hand', () => {
    expect(pickFilmPatch({ trailerLink: link('handtyped00') }, UP, true)).not.toHaveProperty('trailerLink')
  })

  test('another film replaces the first one and its trailer', () => {
    const question = { film: UP, trailerLink: link('aaaaaaaaaaa') }
    expect(pickFilmPatch(question, JAWS, true)).toEqual({ film: { ...JAWS, image: 'scene' }, trailerLink: '' })
  })

  test('never adds a trailer to a duel', () => {
    expect(pickFilmPatch({}, UP, false)).not.toHaveProperty('trailerLink')
  })

  test('taking the film off takes its trailer too, but not a hand-typed one', () => {
    expect(removeFilmPatch({ film: UP, trailerLink: link('aaaaaaaaaaa') }, true)).toEqual({ film: null, trailerLink: '' })
    expect(removeFilmPatch({ film: UP, trailerLink: link('handtyped00') }, true)).toEqual({ film: null })
  })
})

describe('reading a film from a game file', () => {
  test('a question without film, or with a broken one, shows no card', () => {
    expect(readFilm({})).toBeNull()
    expect(readFilm({ film: 'Up' })).toBeNull()
    expect(readFilm({ film: { title: { en: 'Up' } } })).toBeNull()
  })

  test('drops images from elsewhere and broken values', () => {
    const film = readFilm({ film: { title: 'Up', posterUrl: 'https://evil.example/x.png', director: ['x'], runtime: '96', trailers: [null, { link: 'nope' }] } })
    expect(film).toMatchObject({ title: 'Up', posterUrl: null, director: '', runtime: null, trailers: [] })
  })

  test('shows the chosen image', () => {
    const film = { posterUrl: 'p', sceneUrl: 's' }
    expect([filmImage({ ...film, image: 'poster' }), filmImage({ ...film, image: 'scene' }), filmImage({ ...film, image: 'none' })]).toEqual(['p', 's', null])
  })
})
