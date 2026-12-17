import { describe, expect, test } from 'vitest'
import { acceptedAnswers, cleanGuess, expectedAnswer, hintsFromWords, isRightAnswer, readHints } from './open-question'

const starWars = { expected: 'La Guerre des étoiles', alsoAccepted: 'Star Wars ; Un nouvel espoir' }

describe('checking a typed title', () => {
  test.each(['La Guerre des étoiles', 'guerre des etoiles', 'LA GUERRE DES ÉTOILES !', 'star wars', 'StarWars', 'un nouvel espoir'])(
    'accepts "%s"', (guess) => expect(isRightAnswer(starWars, guess)).toBe(true))

  test('forgives a small typo in a long title only', () => {
    expect(isRightAnswer(starWars, 'la gerre des etoilles')).toBe(true)
    expect(isRightAnswer({ expected: 'Alien' }, 'Aliens')).toBe(false)
  })

  test('never mixes up two films of a series', () => {
    expect(isRightAnswer({ expected: 'Toy Story 3' }, 'Toy Story 2')).toBe(false)
    expect(isRightAnswer({ expected: 'Toy Story 3' }, 'Toy Story')).toBe(false)
    expect(isRightAnswer({ expected: 'Rocky II' }, 'rocky 2')).toBe(true)
  })

  test('refuses other films, empty text, and questions with no answer', () => {
    expect(isRightAnswer(starWars, 'Star Trek')).toBe(false)
    expect(isRightAnswer(starWars, ' !! ')).toBe(false)
    expect(isRightAnswer({ expected: '' }, 'anything')).toBe(false)
  })

  test('the film picked on TMDB counts too, in both languages', () => {
    const question = { expected: '', film: { title: 'Là-haut', originalTitle: 'Up' } }
    expect(expectedAnswer(question)).toBe('Là-haut')
    expect(acceptedAnswers(question)).toEqual(['Là-haut', 'Up'])
    expect(isRightAnswer(question, 'up')).toBe(true)
  })
})

describe('hints', () => {
  test('skips hints without a meaning and survives a broken game file', () => {
    expect(readHints({ hints: [{ word: 'Bellum', meaning: 'guerre' }, { word: 'Stellaris', meaning: ' ' }, null, 4] }))
      .toEqual([{ word: 'Bellum', meaning: 'guerre' }])
    expect(readHints({ hints: 'oops' })).toEqual([])
    expect(readHints(undefined)).toEqual([])
  })

  test('makes one row per word of the title', () => {
    expect(hintsFromWords('Bellum Stellaris !')).toEqual([{ word: 'Bellum', meaning: '' }, { word: 'Stellaris', meaning: '' }])
  })
})

test('a typed title is kept short and on one line', () => {
  expect(cleanGuess('  star\n wars ')).toBe('star wars')
  expect(cleanGuess('x'.repeat(500))).toHaveLength(80)
  expect(cleanGuess(null)).toBe('')
})
