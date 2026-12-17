// The running game as one pure reducer: scores, where we are, who has the
// hand, the countdown and the duel. The laptop's buttons, the presenter's
// phone and the players' phones all go through it.
//
// Actions that need the game's content carry it (rounds, teams,
// drinkingMode): the reducer never reads anything else. Each action only
// applies at the moment it fits; otherwise the state is returned unchanged,
// so a late or doubled message can't score twice.

import { checkAnswer, questionKey } from '../room/protocol'
import { awardedPoints } from '../utils'
import { cleanGuess, isOpenRound, isRightAnswer, isTypedRound, readHints } from '../open-question'

export const DEFAULT_COUNTDOWN_POINTS = 5
const MISSES_KEPT = 50

export const initialGame = {
  gameActive: false,
  scores: {},
  roundIdx: 0,
  questionIdx: 0,
  gamePhase: 'intro',      // 'drinkintro' | 'intro' | 'question' | 'end'
  questionPhase: 'idle',   // 'idle' | 'playing' | 'buzzed' | 'revealing'
  buzzedTeamId: null,
  questionResult: null,    // { correct, points, drinkers, selectedOptionIdx } | null
  cdRunning: false,
  cdFrozen: false,
  cdCurrentPoints: 0,
  duelShown: null,         // 'a' | 'b' | null
  hintsShown: 0,           // open questions: hints on screen
  misses: [],              // open questions: [{ id, teamId, text }], wrong tries so far
}

const CLEAR_QUESTION = {
  duelShown: null,
  hintsShown: 0,
  misses: [],
  buzzedTeamId: null,
  questionResult: null,
  cdRunning: false,
  cdFrozen: false,
}

const isCountdown = (round) => round?.type === 'countdown'

// A countdown question starts from its own maximum.
function countdownStart(round, questionIdx) {
  if (!isCountdown(round)) return {}
  return { cdCurrentPoints: round.questions[questionIdx]?.maxPoints ?? DEFAULT_COUNTDOWN_POINTS }
}

// Drinking mode always shows the round's intro: it's the only place the
// round's drink reminder appears.
function enterRound(state, { rounds, drinkingMode }, roundIdx) {
  const round = rounds[roundIdx]
  if (!round) return state
  const base = { ...state, ...CLEAR_QUESTION, roundIdx, questionIdx: 0, questionPhase: 'idle' }
  if (round.intro?.trim() || drinkingMode) return { ...base, gamePhase: 'intro' }
  return { ...base, gamePhase: 'question', ...countdownStart(round, 0) }
}

function launch(action) {
  const scores = Object.fromEntries(action.teams.map(team => [team.id, 0]))
  const fresh = { ...initialGame, gameActive: true, scores }
  // The drinking rules are explained once, before the first round.
  if (action.drinkingMode) return { ...fresh, gamePhase: 'drinkintro' }
  return enterRound(fresh, action, 0)
}

function buzz(state, { teamId, rounds }) {
  if (state.questionPhase !== 'playing') return state
  const next = { ...state, buzzedTeamId: teamId, questionPhase: 'buzzed' }
  if (isCountdown(rounds[state.roundIdx])) return { ...next, cdRunning: false, cdFrozen: true }
  return next
}

const questionNow = (state, rounds) => rounds?.[state.roundIdx]?.questions[state.questionIdx]

// Open questions: a wrong try gives the hand back and the question goes
// on, so every team can keep guessing.
function miss(state, teamId, text = '') {
  const id = (state.misses.at(-1)?.id ?? 0) + 1
  return {
    ...state,
    misses: [...state.misses, { id, teamId, text }].slice(-MISSES_KEPT),
    buzzedTeamId: null,
    questionPhase: 'playing',
  }
}

// n is the hint asked for: a doubled press asks for the same one twice.
function showHint(state, { n, rounds }) {
  if (state.questionPhase !== 'playing' && state.questionPhase !== 'buzzed') return state
  if (!isOpenRound(rounds[state.roundIdx]) || n !== state.hintsShown + 1) return state
  return n <= readHints(questionNow(state, rounds)).length ? { ...state, hintsShown: n } : state
}

// An answer typed on a phone, or on the laptop by the team that has the hand.
function typedAnswer(state, { text, teamId = state.buzzedTeamId, rounds, teams }) {
  const question = questionNow(state, rounds)
  const guess = cleanGuess(text)
  if (!isTypedRound(rounds[state.roundIdx]) || !question || !guess || !teamId) return state
  if (state.questionPhase !== 'playing' && state.questionPhase !== 'buzzed') return state
  if (!isRightAnswer(question, guess)) return miss(state, teamId, guess)
  return judge(state, { correct: true, points: awardedPoints(question, teams), teamId, teams })
}

// The game refused an answer the table finds right: the team gets its points.
function acceptMiss(state, { id, rounds, teams }) {
  const refused = state.misses.find(entry => entry.id === id)
  const question = questionNow(state, rounds)
  if (!refused || !question || !teams.some(team => team.id === refused.teamId)) return state
  return judge(state, { correct: true, points: awardedPoints(question, teams), teamId: refused.teamId, teams })
}

// teamId defaults to the team that buzzed; a phone passes its own team,
// since it buzzes and answers in one message.
function judge(state, { correct, points, selectedOptionIdx, teamId = state.buzzedTeamId, teams, rounds }) {
  if (state.questionPhase !== 'buzzed' && state.questionPhase !== 'playing') return state
  // Judging needs a team: with nobody answering, use "reveal".
  if (!teamId) return state
  if (!correct && isOpenRound(rounds?.[state.roundIdx])) return miss(state, teamId)
  const pts = points ?? 100
  const drinkers = correct
    ? teams.filter(team => team.id !== teamId).map(team => team.id)
    : teamId ? [teamId] : []
  const scores = correct && teamId
    ? { ...state.scores, [teamId]: (state.scores[teamId] || 0) + pts }
    : state.scores
  return {
    ...state,
    scores,
    buzzedTeamId: teamId,
    questionResult: { correct, points: pts, drinkers, selectedOptionIdx },
    questionPhase: 'revealing',
    cdRunning: false,
  }
}

function phoneAnswer(state, action) {
  const { teamId, key, choice, text, rounds, teams } = action
  const round = rounds[state.roundIdx]
  const question = round?.questions[state.questionIdx]
  if (!question || !teams.some(team => team.id === teamId)) return state
  if (state.gamePhase !== 'question' || state.questionPhase !== 'playing') return state
  if (key !== questionKey(state.roundIdx, state.questionIdx)) return state
  if (isTypedRound(round)) return typedAnswer(state, { text, teamId, rounds, teams })
  const checked = checkAnswer(round, question, choice)
  if (!checked) return state
  if (checked.buzz) return buzz(state, action)
  const points = checked.correct ? awardedPoints(question, teams) : 0
  return judge(state, { correct: checked.correct, points, selectedOptionIdx: checked.selectedOptionIdx, teamId, teams })
}

function advance(state, action) {
  if (state.questionPhase !== 'revealing') return state
  const round = action.rounds[state.roundIdx]
  const questionIdx = state.questionIdx + 1
  if (round && questionIdx < round.questions.length) {
    return { ...state, ...CLEAR_QUESTION, questionIdx, questionPhase: 'idle', ...countdownStart(round, questionIdx) }
  }
  if (state.roundIdx + 1 < action.rounds.length) return enterRound(state, action, state.roundIdx + 1)
  return { ...state, ...CLEAR_QUESTION, gamePhase: 'end' }
}

const HANDLERS = {
  launch: (state, action) => launch(action),
  startFromDrinkIntro: (state, action) => (state.gamePhase === 'drinkintro' ? enterRound(state, action, 0) : state),
  startRound: (state, { rounds }) => {
    if (state.gamePhase !== 'intro') return state
    const round = rounds[state.roundIdx]
    return { ...state, ...CLEAR_QUESTION, gamePhase: 'question', questionPhase: 'idle', questionIdx: 0, ...countdownStart(round, 0) }
  },
  startQuestion: (state, { rounds }) => {
    if (state.gamePhase !== 'question' || state.questionPhase !== 'idle') return state
    return { ...state, ...CLEAR_QUESTION, questionPhase: 'playing', ...countdownStart(rounds[state.roundIdx], state.questionIdx) }
  },
  buzz,
  judge,
  phoneAnswer,
  showHint,
  typedAnswer,
  acceptMiss,
  reveal: (state) => (state.questionPhase === 'playing' || state.questionPhase === 'buzzed'
    ? { ...state, questionResult: null, questionPhase: 'revealing', cdRunning: false }
    : state),
  rejectBuzz: (state) => (state.questionPhase === 'buzzed'
    ? { ...state, buzzedTeamId: null, questionPhase: 'playing', cdFrozen: false, cdRunning: true }
    : state),
  setCdRunning: (state, { running }) => ({ ...state, cdRunning: running }),
  setCdPoints: (state, { points }) => ({ ...state, cdCurrentPoints: points }),
  showDuel: (state, { which }) => ({ ...state, duelShown: which === 'a' || which === 'b' ? which : null }),
  advance,
  reset: () => initialGame,
}

export function gameReducer(state, action) {
  const handler = HANDLERS[action.type]
  return handler ? handler(state, action) : state
}
