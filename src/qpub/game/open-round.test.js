import { describe, expect, test } from 'vitest'
import { gameReducer, initialGame } from './game-flow'
import { buildPhoneState, parseInbound } from '../room/protocol'
import { buildPresenterState, parsePresenterCommand } from '../room/presenter-protocol'
import { runPresenterCommand } from '../room/run-presenter-command'

const teams = [{ id: 't1', name: 'Bières', color: '#ffff00' }, { id: 't2', name: 'Popcorns', color: '#00ffff' }]
const question = {
  text: 'Bellum Stellaris', expected: 'La Guerre des étoiles', alsoAccepted: 'Star Wars', points: 100,
  hints: [{ word: 'Bellum', meaning: 'guerre' }, { word: 'Stellaris', meaning: 'étoiles' }],
}
const host = { type: 'open', name: 'R1', intro: '', questions: [question, question] }
const typed = { ...host, answerMode: 'typed' }
const content = (round) => ({ rounds: [round], teams, drinkingMode: false })
const play = (round, actions) => [{ type: 'launch' }, { type: 'startQuestion' }, ...actions]
  .reduce((state, action) => gameReducer(state, { ...content(round), ...action }), initialGame)
const snapshot = (round, state) => ({ ...state, ...content(round), players: {} })

describe('open question', () => {
  test('a wrong answer gives the hand back and the question goes on', () => {
    const state = play(host, [{ type: 'buzz', teamId: 't1' }, { type: 'judge', correct: false, points: 0 }])
    expect(state).toMatchObject({ questionPhase: 'playing', buzzedTeamId: null, scores: { t1: 0, t2: 0 } })
    expect(state.misses).toEqual([{ id: 1, teamId: 't1', text: '' }])
  })

  test('the same team may try again and win', () => {
    const state = play(host, [
      { type: 'buzz', teamId: 't1' }, { type: 'judge', correct: false, points: 0 },
      { type: 'buzz', teamId: 't1' }, { type: 'judge', correct: true, points: 100 },
    ])
    expect(state).toMatchObject({ questionPhase: 'revealing', scores: { t1: 100 } })
  })

  test('hints come one at a time, and a doubled press gives only one', () => {
    expect(play(host, [{ type: 'showHint', n: 1 }, { type: 'showHint', n: 1 }]).hintsShown).toBe(1)
    expect(play(host, [{ type: 'showHint', n: 2 }]).hintsShown).toBe(0)
    expect(play(host, [1, 2, 3].map(n => ({ type: 'showHint', n }))).hintsShown).toBe(2)
  })

  test('hints and wrong tries are cleared for the next question', () => {
    const state = play(host, [
      { type: 'showHint', n: 1 }, { type: 'buzz', teamId: 't1' }, { type: 'judge', correct: false, points: 0 },
      { type: 'reveal' }, { type: 'advance' },
    ])
    expect(state).toMatchObject({ questionIdx: 1, hintsShown: 0, misses: [] })
  })
})

describe('typed answers', () => {
  const fromPhone = (teamId, text) => ({ type: 'phoneAnswer', teamId, key: '0:0', text })

  test('phones keep trying until one is right', () => {
    const state = play(typed, [fromPhone('t1', 'Star Trek'), fromPhone('t2', 'star wars'), fromPhone('t1', 'Star Wars')])
    expect(state).toMatchObject({ questionPhase: 'revealing', buzzedTeamId: 't2', scores: { t1: 0, t2: 100 } })
  })

  test('an answer for another question or a choice is ignored', () => {
    expect(play(typed, [{ ...fromPhone('t1', 'star wars'), key: '0:1' }]).questionPhase).toBe('playing')
    expect(play(typed, [{ type: 'phoneAnswer', teamId: 't1', key: '0:0', choice: 'buzz' }]).questionPhase).toBe('playing')
  })

  test('a typed text cannot win when the presenter judges', () => {
    expect(play(host, [fromPhone('t1', 'star wars')]).questionPhase).toBe('playing')
  })

  test('the team with the hand types on the laptop', () => {
    expect(play(typed, [{ type: 'typedAnswer', text: 'star wars' }]).questionPhase).toBe('playing')
    expect(play(typed, [{ type: 'buzz', teamId: 't1' }, { type: 'typedAnswer', text: 'star wars' }]).scores.t1).toBe(100)
  })

  test('a refused answer can be counted as right, once', () => {
    const state = play(typed, [fromPhone('t1', 'SW épisode 4'), { type: 'acceptMiss', id: 1 }, { type: 'acceptMiss', id: 1 }])
    expect(state.scores).toEqual({ t1: 100, t2: 0 })
  })
})

describe('what phones receive', () => {
  test('nothing before the start, then only the hints on screen, never the answer', () => {
    const idle = gameReducer(initialGame, { type: 'launch', ...content(typed) })
    expect(JSON.stringify(buildPhoneState(snapshot(typed, idle)))).not.toContain('Bellum')
    const open = JSON.stringify(buildPhoneState(snapshot(typed, play(typed, [{ type: 'showHint', n: 1 }]))))
    expect(open).toContain('guerre')
    expect(open).not.toContain('étoiles')
    const revealed = buildPhoneState(snapshot(typed, play(typed, [{ type: 'reveal' }])))
    expect(revealed.question.result.answer).toBe('La Guerre des étoiles')
  })

  test('typed messages are cleaned, empty ones dropped', () => {
    const message = { type: 'answer', playerId: 'abcdefgh1', key: '0:0' }
    expect(parseInbound({ ...message, text: ' star\nwars ' })).toEqual({ ...message, text: 'star wars' })
    expect(parseInbound({ ...message, text: '  ' })).toBeNull()
  })
})

describe('presenter phone', () => {
  const run = (command, state) => {
    const calls = []
    const note = (name) => (...args) => calls.push([name, ...args])
    runPresenterCommand(parsePresenterCommand(command), snapshot(host, state), { judgeAnswer: note('judge'), showHint: note('hint'), rejectBuzz: note('reject') })
    return calls
  }

  test('sees the answer and every hint', () => {
    const state = buildPresenterState(snapshot(host, play(host, [])))
    expect(state.question).toMatchObject({ kind: 'open', answer: 'La Guerre des étoiles', hints: question.hints })
  })

  test('judges right or wrong, and gives hints', () => {
    const buzzed = play(host, [{ type: 'buzz', teamId: 't1' }])
    expect(run({ type: 'judge', choice: 'correct' }, buzzed)).toEqual([['judge', true, 100]])
    expect(run({ type: 'reject' }, buzzed)).toEqual([['judge', false, 0]])
    expect(run({ type: 'hint', n: 1 }, buzzed)).toEqual([['hint', 1]])
    expect(parsePresenterCommand({ type: 'hint', n: 'x' })).toBeNull()
  })
})
