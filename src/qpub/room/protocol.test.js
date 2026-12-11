import { describe, expect, test } from 'vitest'
import { buildPhoneState, checkAnswer, cleanTeamName, isFromSender, parseInbound, phoneTag, TEAM_NAME_MAX } from './protocol'

const PLAYER = 'abcd1234efgh'

describe('messages from players\' phones', () => {
  test('accepts a well-formed join and cleans the team name', () => {
    expect(parseInbound({ type: 'join', playerId: PLAYER, teamName: '  Les\n  Bières ' }))
      .toEqual({ type: 'join', playerId: PLAYER, teamName: 'Les Bières' })
  })

  test('rejects a bad player id, an unknown type or a non-object', () => {
    expect(parseInbound({ type: 'join', playerId: 'x', teamName: 'A' })).toBeNull()
    expect(parseInbound({ type: 'join', playerId: '<script>alert(1)</script>', teamName: 'A' })).toBeNull()
    expect(parseInbound({ type: 'score', playerId: PLAYER, points: 1000 })).toBeNull()
    expect(parseInbound('join')).toBeNull()
    expect(parseInbound(null)).toBeNull()
  })

  test('rejects a join with an empty name', () => {
    expect(parseInbound({ type: 'join', playerId: PLAYER, teamName: ' \u0000 ' })).toBeNull()
  })

  test('accepts only the answer choices a phone can send', () => {
    for (const choice of ['a', 'b', 'buzz', 0, 3]) {
      expect(parseInbound({ type: 'answer', playerId: PLAYER, key: '0:0', choice })).not.toBeNull()
    }
    for (const choice of ['c', 1.5, null, { $gt: 0 }, '0']) {
      expect(parseInbound({ type: 'answer', playerId: PLAYER, key: '0:0', choice })).toBeNull()
    }
  })

  test('caps the question key length', () => {
    const parsed = parseInbound({ type: 'answer', playerId: PLAYER, key: 'x'.repeat(500), choice: 'a' })
    expect(parsed.key).toHaveLength(16)
  })
})

describe('team names', () => {
  test('strips control characters and collapses spaces', () => {
    expect(cleanTeamName('A\u0007\tB   C')).toBe('A B C')
  })

  test('is cut to the maximum length', () => {
    expect(cleanTeamName('x'.repeat(100))).toHaveLength(TEAM_NAME_MAX)
  })

  test('handles missing values', () => {
    expect(cleanTeamName(undefined)).toBe('')
  })
})

describe('checking an answer', () => {
  const ab = { type: 'synopsis' }
  const mc = { type: 'clip-mc' }
  const countdown = { type: 'countdown' }

  test('A/B questions', () => {
    expect(checkAnswer(ab, { answer: 'b' }, 'b')).toEqual({ correct: true, selectedOptionIdx: undefined })
    expect(checkAnswer(ab, { answer: 'b' }, 'a')).toEqual({ correct: false, selectedOptionIdx: undefined })
    expect(checkAnswer(ab, { answer: 'b' }, 2)).toBeNull()
  })

  test('multiple choice: only an existing option counts', () => {
    const question = { options: ['a', 'b', 'c'], correctIdx: 1 }
    expect(checkAnswer(mc, question, 1)).toEqual({ correct: true, selectedOptionIdx: 1 })
    expect(checkAnswer(mc, question, 3)).toBeNull()
    expect(checkAnswer(mc, question, -1)).toBeNull()
  })

  test('countdown: a phone can only buzz', () => {
    expect(checkAnswer(countdown, {}, 'buzz')).toEqual({ buzz: true })
    expect(checkAnswer(countdown, {}, 'a')).toBeNull()
  })
})

describe('state sent to players\' phones', () => {
  const teams = [{ id: 't1', name: 'A', color: '#fff', secret: 'nope' }]
  const rounds = [{ name: 'R1', type: 'synopsis-mc', questions: [{ text: 'Q', options: ['x', 'y'], correctIdx: 1, points: 100 }] }]
  const base = {
    teams, scores: { t1: 0 }, players: {}, rounds, gameActive: true, gamePhase: 'question',
    roundIdx: 0, questionIdx: 0, buzzedTeamId: null, questionResult: null,
  }

  test('never carries the right answer while the question is open', () => {
    for (const questionPhase of ['idle', 'playing', 'buzzed']) {
      const state = buildPhoneState({ ...base, questionPhase })
      expect(JSON.stringify(state)).not.toContain('correctIdx')
      expect(state.question.result).toBeNull()
    }
  })

  test('shows the right answer once it is revealed', () => {
    const state = buildPhoneState({
      ...base, questionPhase: 'revealing', buzzedTeamId: 't1',
      questionResult: { correct: false, points: 0, selectedOptionIdx: 0 },
    })
    expect(state.question.result).toMatchObject({ answer: 1, selected: 0, correct: false })
  })

  test('only sends the team fields phones need', () => {
    expect(buildPhoneState({ ...base, questionPhase: 'idle' }).teams).toEqual([{ id: 't1', name: 'A', color: '#fff' }])
  })

  test('the duel lets each phone write its own labels', () => {
    const duel = [{ name: 'D', type: 'trailer-duel', questions: [{ answer: 'a' }] }]
    const state = buildPhoneState({ ...base, rounds: duel, questionPhase: 'playing' })
    expect(state.question).toMatchObject({ kind: 'ab', isDuel: true })
  })

  test('before the game starts phones are in the lobby', () => {
    expect(buildPhoneState({ ...base, gameActive: false, questionPhase: 'idle' }).phase).toBe('lobby')
  })
})

describe('who a phone speaks for', () => {
  test('over Ably, only the client the token names may speak for a player', () => {
    expect(isFromSender('abc12345', 'p-abc12345', 'ably')).toBe(true)
    expect(isFromSender('abc12345', 'p-zzz99999', 'ably')).toBe(false)
    expect(isFromSender('abc12345', null, 'ably')).toBe(false)
  })

  test('tabs of one browser carry no sender and are trusted (test mode)', () => {
    expect(isFromSender('abc12345', null, 'local')).toBe(true)
  })

  test('the state lists phones by tag, never by player id', () => {
    const state = buildPhoneState({
      teams: [], scores: {}, players: { secretid1234: 't1' }, rounds: [], gameActive: false,
      gamePhase: 'intro', questionPhase: 'idle', roundIdx: 0, questionIdx: 0,
    })
    expect(JSON.stringify(state)).not.toContain('secretid1234')
    expect(state.players[phoneTag('secretid1234')]).toBe('t1')
  })
})
