import { describe, expect, test, vi } from 'vitest'
import { buildPresenterState, parsePresenterCommand } from './presenter-protocol'
import { runPresenterCommand } from './run-presenter-command'

describe('presenter commands: shape', () => {
  test('accepts the simple commands', () => {
    expect(parsePresenterCommand({ type: 'advance' })).toEqual({ type: 'advance' })
  })

  test('rejects unknown commands and extra fields are dropped', () => {
    expect(parsePresenterCommand({ type: 'setScore', teamId: 't1', points: 999 })).toBeNull()
    expect(parsePresenterCommand({ type: 'advance', evil: true })).toEqual({ type: 'advance' })
    expect(parsePresenterCommand({ type: 42 })).toBeNull()
  })

  test('team commands need a clean name and a valid team id', () => {
    expect(parsePresenterCommand({ type: 'teamAdd', name: '  Bières ' })).toEqual({ type: 'teamAdd', name: 'Bières' })
    expect(parsePresenterCommand({ type: 'teamAdd', name: '   ' })).toBeNull()
    expect(parsePresenterCommand({ type: 'teamRemove', teamId: '../../etc' })).toBeNull()
  })

  test('judge and duel accept only valid choices', () => {
    expect(parsePresenterCommand({ type: 'judge', choice: 'correct' })).toEqual({ type: 'judge', choice: 'correct' })
    expect(parsePresenterCommand({ type: 'judge', choice: 'maybe' })).toBeNull()
    expect(parsePresenterCommand({ type: 'duelShow', which: 'c' })).toBeNull()
  })
})

function makeActions() {
  return {
    addTeam: vi.fn(), updateTeam: vi.fn(), removeTeam: vi.fn(), launchGame: vi.fn(),
    startFromDrinkIntro: vi.fn(), startRoundFromIntro: vi.fn(), startQuestion: vi.fn(),
    startCountdown: vi.fn(), buzz: vi.fn(), judgeAnswer: vi.fn(), rejectBuzz: vi.fn(),
    skipToReveal: vi.fn(), advanceGame: vi.fn(), resetGame: vi.fn(), setCdRunning: vi.fn(),
    setDuelShown: vi.fn(), media: { start: vi.fn(), pauseAll: vi.fn(), resume: vi.fn() },
  }
}

const teams = [{ id: 't1', name: 'Bières' }, { id: 't2', name: 'Popcorns' }]
const mcRound = { type: 'synopsis-mc', questions: [{ options: ['a', 'b', 'c'], correctIdx: 2, points: 100 }] }
const game = (extra = {}) => ({
  teams, rounds: [mcRound], gameActive: true, gamePhase: 'question', roundIdx: 0, questionIdx: 0,
  questionPhase: 'playing', canLaunch: true, cdRunning: false, cdFrozen: false, cdPoints: 0, mediaStatus: 'idle', ...extra,
})

describe('presenter commands: run on the laptop', () => {
  test('a team cannot be added twice with the same name, whatever the case', () => {
    const actions = makeActions()
    runPresenterCommand({ type: 'teamAdd', name: 'BIÈRES' }, game(), actions)
    expect(actions.addTeam).not.toHaveBeenCalled()
  })

  test('teams cannot be removed during a game', () => {
    const actions = makeActions()
    runPresenterCommand({ type: 'teamRemove', teamId: 't1' }, game(), actions)
    expect(actions.removeTeam).not.toHaveBeenCalled()
    runPresenterCommand({ type: 'teamRemove', teamId: 't1' }, game({ gameActive: false }), actions)
    expect(actions.removeTeam).toHaveBeenCalledWith('t1')
  })

  test('judge only runs when a team has the hand, with the right points', () => {
    const actions = makeActions()
    runPresenterCommand({ type: 'judge', choice: 2 }, game(), actions)
    expect(actions.judgeAnswer).not.toHaveBeenCalled()
    runPresenterCommand({ type: 'judge', choice: 2 }, game({ questionPhase: 'buzzed' }), actions)
    expect(actions.judgeAnswer).toHaveBeenCalledWith(true, 100, 2)
  })

  test('judge refuses an option that does not exist', () => {
    const actions = makeActions()
    runPresenterCommand({ type: 'judge', choice: 7 }, game({ questionPhase: 'buzzed' }), actions)
    expect(actions.judgeAnswer).not.toHaveBeenCalled()
  })

  test('a buzz for an unknown team is ignored', () => {
    const actions = makeActions()
    runPresenterCommand({ type: 'buzz', teamId: 'ghost' }, game(), actions)
    expect(actions.buzz).not.toHaveBeenCalled()
  })

  test('commands sent a step late do nothing', () => {
    const actions = makeActions()
    runPresenterCommand({ type: 'advance' }, game({ questionPhase: 'playing' }), actions)
    runPresenterCommand({ type: 'launch' }, game(), actions)
    runPresenterCommand({ type: 'reset' }, game(), actions)
    expect(actions.advanceGame).not.toHaveBeenCalled()
    expect(actions.launchGame).not.toHaveBeenCalled()
    expect(actions.resetGame).not.toHaveBeenCalled()
  })

  test('starting a countdown question also starts its timer', () => {
    const actions = makeActions()
    const countdown = { type: 'countdown', questions: [{ maxPoints: 5 }] }
    runPresenterCommand({ type: 'startQuestion' }, game({ rounds: [countdown], questionPhase: 'idle' }), actions)
    expect(actions.startQuestion).toHaveBeenCalled()
    expect(actions.startCountdown).toHaveBeenCalled()
  })

  test('the video button pauses, resumes or starts', () => {
    const actions = makeActions()
    runPresenterCommand({ type: 'mediaToggle' }, game({ mediaStatus: 'playing' }), actions)
    runPresenterCommand({ type: 'mediaToggle' }, game({ mediaStatus: 'paused' }), actions)
    runPresenterCommand({ type: 'mediaToggle' }, game({ mediaStatus: 'idle' }), actions)
    expect(actions.media.pauseAll).toHaveBeenCalledTimes(1)
    expect(actions.media.resume).toHaveBeenCalledTimes(1)
    expect(actions.media.start).toHaveBeenCalledWith('main')
  })
})

describe('state sent to the presenter', () => {
  test('carries the right answer, unlike the players\' state', () => {
    const state = buildPresenterState({
      teams, scores: {}, players: { p1: 't1', p2: 't1' }, rounds: [mcRound], gameActive: true, gamePhase: 'question',
      drinkingMode: false, roundIdx: 0, questionIdx: 0, questionPhase: 'playing', buzzedTeamId: null, questionResult: null,
      canLaunch: true, isLastQuestion: true, isLastRound: true, cdRunning: false, cdFrozen: false, cdPoints: 0, mediaStatus: 'idle', duelShown: null,
    })
    expect(state.question.answer).toBe(2)
    expect(state.teams[0].phones).toBe(2)
  })
})
