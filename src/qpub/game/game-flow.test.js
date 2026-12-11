import { describe, expect, test } from 'vitest'
import { gameReducer, initialGame } from './game-flow'

const teams = [
  { id: 't1', name: 'Bières', color: '#ff0' },
  { id: 't2', name: 'Popcorns', color: '#0ff' },
]

const synopsisRound = {
  name: 'Synopsis', type: 'synopsis', intro: '',
  questions: [
    { text: 'Q1', answer: 'a', points: 100 },
    { text: 'Q2', answer: 'b', points: 100 },
  ],
}
const mcRound = {
  name: 'QCM', type: 'synopsis-mc', intro: 'Les QCM !',
  questions: [{ text: 'Q', options: ['A', 'B', 'C', 'D'], correctIdx: 2, points: 50 }],
}
const countdownRound = {
  name: 'Chrono', type: 'countdown', intro: '',
  questions: [{ maxPoints: 7, duration: 30 }],
}

const content = (rounds, extra = {}) => ({ rounds, teams, drinkingMode: false, ...extra })

function play(rounds, actions, extra) {
  return actions.reduce((state, action) => gameReducer(state, { ...content(rounds, extra), ...action }), initialGame)
}

describe('launching the game', () => {
  test('starts every team at 0 and opens the first question when the round has no intro', () => {
    const state = play([synopsisRound], [{ type: 'launch' }])
    expect(state.gameActive).toBe(true)
    expect(state.scores).toEqual({ t1: 0, t2: 0 })
    expect(state.gamePhase).toBe('question')
    expect(state.questionPhase).toBe('idle')
  })

  test('shows the round intro when it has text', () => {
    expect(play([mcRound], [{ type: 'launch' }]).gamePhase).toBe('intro')
  })

  test('drinking mode explains the rules first, then always shows the round intro', () => {
    const state = play([synopsisRound], [{ type: 'launch' }], { drinkingMode: true })
    expect(state.gamePhase).toBe('drinkintro')
    const next = gameReducer(state, { type: 'startFromDrinkIntro', ...content([synopsisRound], { drinkingMode: true }) })
    expect(next.gamePhase).toBe('intro')
  })

  test('a new launch clears the previous game', () => {
    const finished = play([synopsisRound], [
      { type: 'launch' }, { type: 'startQuestion' }, { type: 'buzz', teamId: 't1' },
      { type: 'judge', correct: true, points: 100 },
    ])
    const again = gameReducer(finished, { type: 'launch', ...content([synopsisRound]) })
    expect(again.scores).toEqual({ t1: 0, t2: 0 })
    expect(again.questionResult).toBeNull()
  })
})

describe('buzz and judge', () => {
  const started = [{ type: 'launch' }, { type: 'startQuestion' }]

  test('a right answer scores for the team that buzzed and the others drink', () => {
    const state = play([synopsisRound], [...started, { type: 'buzz', teamId: 't1' }, { type: 'judge', correct: true, points: 100 }])
    expect(state.scores).toEqual({ t1: 100, t2: 0 })
    expect(state.questionResult).toMatchObject({ correct: true, points: 100, drinkers: ['t2'] })
    expect(state.questionPhase).toBe('revealing')
  })

  test('a wrong answer scores nothing and the team that buzzed drinks', () => {
    const state = play([synopsisRound], [...started, { type: 'buzz', teamId: 't2' }, { type: 'judge', correct: false, points: 0 }])
    expect(state.scores).toEqual({ t1: 0, t2: 0 })
    expect(state.questionResult.drinkers).toEqual(['t2'])
  })

  test('only the first buzz takes the hand', () => {
    const state = play([synopsisRound], [...started, { type: 'buzz', teamId: 't1' }, { type: 'buzz', teamId: 't2' }])
    expect(state.buzzedTeamId).toBe('t1')
  })

  test('a buzz before the question starts is ignored', () => {
    const state = play([synopsisRound], [{ type: 'launch' }, { type: 'buzz', teamId: 't1' }])
    expect(state.questionPhase).toBe('idle')
    expect(state.buzzedTeamId).toBeNull()
  })

  test('judging twice does not score twice', () => {
    const state = play([synopsisRound], [
      ...started, { type: 'buzz', teamId: 't1' },
      { type: 'judge', correct: true, points: 100 }, { type: 'judge', correct: true, points: 100 },
    ])
    expect(state.scores.t1).toBe(100)
  })

  test('revealing without a buzz gives no result', () => {
    const state = play([synopsisRound], [...started, { type: 'reveal' }])
    expect(state.questionPhase).toBe('revealing')
    expect(state.questionResult).toBeNull()
  })
})

describe('phone answers', () => {
  const started = [{ type: 'launch' }, { type: 'startQuestion' }]

  test('a right A/B answer from a phone scores the question points', () => {
    const state = play([synopsisRound], [...started, { type: 'phoneAnswer', teamId: 't2', key: '0:0', choice: 'a' }])
    expect(state.scores).toEqual({ t1: 0, t2: 100 })
    expect(state.buzzedTeamId).toBe('t2')
  })

  test('the first answer wins: a second answer at the same moment is ignored', () => {
    const state = play([synopsisRound], [
      ...started,
      { type: 'phoneAnswer', teamId: 't1', key: '0:0', choice: 'b' },
      { type: 'phoneAnswer', teamId: 't2', key: '0:0', choice: 'a' },
    ])
    expect(state.buzzedTeamId).toBe('t1')
    expect(state.scores).toEqual({ t1: 0, t2: 0 })
  })

  test('an answer for another question is ignored', () => {
    const state = play([synopsisRound], [...started, { type: 'phoneAnswer', teamId: 't1', key: '0:1', choice: 'a' }])
    expect(state.questionPhase).toBe('playing')
  })

  test('an answer from a team that is not in the game is ignored', () => {
    const state = play([synopsisRound], [...started, { type: 'phoneAnswer', teamId: 'ghost', key: '0:0', choice: 'a' }])
    expect(state.questionPhase).toBe('playing')
  })

  test('an answer that does not fit the question is ignored', () => {
    const state = play([mcRound], [
      { type: 'launch' }, { type: 'startRound' }, { type: 'startQuestion' },
      { type: 'phoneAnswer', teamId: 't1', key: '0:0', choice: 9 },
    ])
    expect(state.questionPhase).toBe('playing')
  })

  test('a multiple-choice answer keeps the option picked', () => {
    const state = play([mcRound], [
      { type: 'launch' }, { type: 'startRound' }, { type: 'startQuestion' },
      { type: 'phoneAnswer', teamId: 't1', key: '0:0', choice: 2 },
    ])
    expect(state.scores.t1).toBe(50)
    expect(state.questionResult.selectedOptionIdx).toBe(2)
  })

  test('on a countdown a phone only buzzes: the presenter judges', () => {
    const state = play([countdownRound], [...started, { type: 'phoneAnswer', teamId: 't1', key: '0:0', choice: 'buzz' }])
    expect(state.questionPhase).toBe('buzzed')
    expect(state.cdFrozen).toBe(true)
    expect(state.scores.t1).toBe(0)
  })
})

describe('countdown', () => {
  test('a countdown question starts from its own maximum', () => {
    const state = play([countdownRound], [{ type: 'launch' }])
    expect(state.cdCurrentPoints).toBe(7)
  })

  test('a buzz stops and freezes the timer; a wrong answer starts it again', () => {
    const buzzed = play([countdownRound], [
      { type: 'launch' }, { type: 'startQuestion' }, { type: 'setCdRunning', running: true }, { type: 'buzz', teamId: 't1' },
    ])
    expect(buzzed).toMatchObject({ cdRunning: false, cdFrozen: true })
    const rejected = gameReducer(buzzed, { type: 'rejectBuzz' })
    expect(rejected).toMatchObject({ questionPhase: 'playing', buzzedTeamId: null, cdRunning: true, cdFrozen: false })
  })

  test('the points left are what the team wins', () => {
    const state = play([countdownRound], [
      { type: 'launch' }, { type: 'startQuestion' }, { type: 'setCdPoints', points: 3.4 },
      { type: 'buzz', teamId: 't2' }, { type: 'judge', correct: true, points: 4 },
    ])
    expect(state.scores.t2).toBe(4)
  })
})

describe('moving through the game', () => {
  const answered = [{ type: 'launch' }, { type: 'startQuestion' }, { type: 'reveal' }]

  test('advance goes to the next question', () => {
    const state = play([synopsisRound], [...answered, { type: 'advance' }])
    expect(state).toMatchObject({ questionIdx: 1, questionPhase: 'idle', questionResult: null })
  })

  test('after the last question of a round comes the next round', () => {
    const state = play([mcRound, countdownRound], [
      { type: 'launch' }, { type: 'startRound' }, { type: 'startQuestion' }, { type: 'reveal' }, { type: 'advance' },
    ])
    expect(state).toMatchObject({ roundIdx: 1, questionIdx: 0, gamePhase: 'question', cdCurrentPoints: 7 })
  })

  test('after the last question of the last round the game ends', () => {
    const state = play([mcRound], [
      { type: 'launch' }, { type: 'startRound' }, { type: 'startQuestion' }, { type: 'reveal' }, { type: 'advance' },
    ])
    expect(state.gamePhase).toBe('end')
  })

  test('advance does nothing before the answer is revealed', () => {
    const state = play([synopsisRound], [{ type: 'launch' }, { type: 'startQuestion' }, { type: 'advance' }])
    expect(state.questionIdx).toBe(0)
  })

  test('the duel remembers which trailer is shown and forgets it on the next question', () => {
    const duel = { ...synopsisRound, type: 'trailer-duel' }
    const shown = play([duel], [{ type: 'launch' }, { type: 'startQuestion' }, { type: 'showDuel', which: 'b' }])
    expect(shown.duelShown).toBe('b')
    const next = play([duel], [{ type: 'launch' }, { type: 'startQuestion' }, { type: 'showDuel', which: 'b' }, { type: 'reveal' }, { type: 'advance' }])
    expect(next.duelShown).toBeNull()
  })

  test('reset goes back to the start', () => {
    expect(play([synopsisRound], [...answered, { type: 'reset' }])).toEqual(initialGame)
  })

  test('an unknown action changes nothing', () => {
    const state = play([synopsisRound], [{ type: 'launch' }])
    expect(gameReducer(state, { type: 'nope' })).toBe(state)
  })
})

describe('judging with nobody answering', () => {
  test('is ignored: no team scores and nobody drinks', () => {
    const playing = { ...initialGame, gameActive: true, gamePhase: 'question', questionPhase: 'playing', buzzedTeamId: null }
    expect(gameReducer(playing, { type: 'judge', correct: true, points: 100, teams })).toBe(playing)
  })
})
