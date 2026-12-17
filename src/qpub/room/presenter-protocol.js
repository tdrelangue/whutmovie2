// The presenter's phone: what the laptop sends it (channel "pstate") and
// the commands it may send back (channel "cmd").
//
// Only a phone holding the presenter key can read "pstate", so unlike the
// players' state it carries the right answer: the presenter judges.

import { PROTOCOL_VERSION, answerKind, cleanTeamName, questionKey } from './protocol'
import { HINTS_MAX, expectedAnswer, isOpenRound, readHints } from '../open-question'

const ID = /^[\w-]{1,40}$/

function presenterQuestion(round, question, roundIdx, questionIdx) {
  if (!round || !question) return null
  // Both ways of answering an open question can be judged by the presenter.
  const isOpen = isOpenRound(round)
  const kind = isOpen ? 'open' : answerKind(round)
  return {
    key: questionKey(roundIdx, questionIdx),
    number: questionIdx + 1,
    total: round.questions.length,
    kind,
    isDuel: round.type === 'trailer-duel',
    text: String(question.text ?? '').slice(0, 600),
    hint: String(question.hint ?? '').slice(0, 200),
    options: kind === 'mc' ? (question.options ?? []).map(o => String(o ?? '').slice(0, 120)) : null,
    labels: kind === 'ab' ? { a: round.answerLabels?.a || 'A', b: round.answerLabels?.b || 'B' } : null,
    answer: kind === 'mc' ? question.correctIdx : kind === 'ab' ? question.answer : isOpen ? expectedAnswer(question) : null,
    hints: isOpen ? readHints(question) : null,
    hasVideo: Boolean(question.link || question.fileUrl || question.linkA || question.fileUrlA || question.linkB || question.fileUrlB),
    hasTrailer: Boolean(question.trailerLink || question.trailerUrl),
  }
}

function phoneCounts(players) {
  const counts = {}
  Object.values(players).forEach(teamId => { counts[teamId] = (counts[teamId] || 0) + 1 })
  return counts
}

// game: the laptop state, plus canLaunch, media status, duelShown and the
// countdown values (points rounded up, so this changes once per point).
export function buildPresenterState(game) {
  const round = game.rounds[game.roundIdx]
  const question = round?.questions[game.questionIdx]
  const counts = phoneCounts(game.players)
  const isCountdown = round?.type === 'countdown'
  return {
    v: PROTOCOL_VERSION,
    type: 'pstate',
    teams: game.teams.map(({ id, name, color }) => ({ id, name, color, phones: counts[id] || 0 })),
    scores: game.scores,
    roundsCount: game.rounds.length,
    canLaunch: game.canLaunch,
    drinkingMode: game.drinkingMode,
    gameActive: game.gameActive,
    gamePhase: game.gameActive ? game.gamePhase : 'lobby',
    round: game.gameActive && round ? { number: game.roundIdx + 1, name: round.name, type: round.type, intro: round.intro ?? '' } : null,
    question: game.gameActive && game.gamePhase === 'question' ? presenterQuestion(round, question, game.roundIdx, game.questionIdx) : null,
    questionPhase: game.questionPhase,
    buzzedTeamId: game.buzzedTeamId ?? null,
    result: game.questionResult
      ? { correct: game.questionResult.correct, points: game.questionResult.points }
      : null,
    isLastQuestion: game.isLastQuestion,
    isLastRound: game.isLastRound,
    countdown: isCountdown ? { running: game.cdRunning, frozen: game.cdFrozen, points: game.cdPoints } : null,
    media: game.mediaStatus,
    duelShown: game.duelShown,
    hintsShown: game.hintsShown ?? 0,
    lastMiss: game.misses?.at(-1) ?? null,
  }
}

const SIMPLE_COMMANDS = new Set([
  'launch', 'startDrinkIntro', 'startRound', 'startQuestion', 'reveal', 'reject', 'advance', 'reset',
  'mediaToggle', 'trailer', 'hello',
])

// Checks the shape of a presenter command. Whether it fits the current
// moment of the game is checked by the laptop when it runs it.
export function parsePresenterCommand(message) {
  if (!message || typeof message !== 'object' || typeof message.type !== 'string') return null
  const { type } = message
  if (SIMPLE_COMMANDS.has(type)) return { type }
  if (type === 'teamAdd' || type === 'teamRename') {
    const name = cleanTeamName(message.name)
    if (!name) return null
    if (type === 'teamAdd') return { type, name }
    return ID.test(message.teamId ?? '') ? { type, teamId: message.teamId, name } : null
  }
  if (type === 'teamRemove' || type === 'buzz') {
    return ID.test(message.teamId ?? '') ? { type, teamId: message.teamId } : null
  }
  if (type === 'judge') {
    const { choice } = message
    const isChoice = choice === 'a' || choice === 'b' || choice === 'correct' || Number.isInteger(choice)
    return isChoice ? { type, choice } : null
  }
  if (type === 'hint') {
    const { n } = message
    return Number.isInteger(n) && n >= 1 && n <= HINTS_MAX ? { type, n } : null
  }
  if (type === 'duelShow') {
    return message.which === 'a' || message.which === 'b' ? { type, which: message.which } : null
  }
  return null
}
