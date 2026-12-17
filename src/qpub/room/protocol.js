// Messages between the laptop (the only source of truth) and the phones.
//
// Laptop → phones, channel "state": one full snapshot of what phones need,
// sent on every change. It never carries the right answer while a question
// is open: the answer only appears once the laptop reveals it.
//
// Phones → laptop, channel "in":
//   { type: 'hello',  playerId }                  ask for the current state
//   { type: 'join',   playerId, teamName }        join or create a team
//   { type: 'answer', playerId, key, choice }     answer the open question
//   { type: 'answer', playerId, key, text }       the same, typed (open questions)
// The laptop checks every field before acting on it.

import { cleanGuess, expectedAnswer, isOpenRound, isTypedRound, readHints } from '../open-question'

export const PROTOCOL_VERSION = 1
export const MAX_TEAMS = 12
export const TEAM_NAME_MAX = 24
// Phones remembered by the laptop: far above a real table, low enough that
// fake joins can't swell the state sent to every phone.
export const MAX_PLAYERS = 100
// Wrong answers sent to phones: enough for each to find its own last one.
const MISSES_SENT = 12

const MC_TYPES = new Set(['synopsis-mc', 'clip-mc'])
const AB_TYPES = new Set(['synopsis', 'clip', 'trailer-duel'])
const PLAYER_ID = /^[a-z0-9]{8,32}$/

export function questionKey(roundIdx, questionIdx) {
  return `${roundIdx}:${questionIdx}`
}

// How a phone answers this kind of question.
export function answerKind(round) {
  if (MC_TYPES.has(round.type)) return 'mc'
  if (AB_TYPES.has(round.type)) return 'ab'
  if (isTypedRound(round)) return 'typed'
  if (round.type === 'countdown' || isOpenRound(round)) return 'buzz'
  return null
}

function questionChoices(round, question) {
  const kind = answerKind(round)
  if (kind === 'mc') return { kind, options: (question.options ?? []).map(o => String(o ?? '').slice(0, 120)) }
  if (kind === 'ab' && round.type === 'trailer-duel') {
    // The duel asks which of the two trailers is the real one.
    // Each phone writes the prompt and labels in its own language.
    return { kind, isDuel: true, labels: { a: 'Bande-annonce #1', b: 'Bande-annonce #2' } }
  }
  if (kind === 'ab') {
    return { kind, labels: { a: round.answerLabels?.a || 'A', b: round.answerLabels?.b || 'B' } }
  }
  return { kind }
}

function revealedAnswer(round, question) {
  if (isOpenRound(round)) return expectedAnswer(question)
  const kind = answerKind(round)
  if (kind === 'mc') return question.correctIdx
  if (kind === 'ab') return question.answer
  return null
}

// Open questions: the text once the question is open, and only the hints
// already on the laptop's screen.
function openView(round, question, game) {
  if (!isOpenRound(round) || game.questionPhase === 'idle') return {}
  return {
    open: {
      text: String(question.text ?? '').slice(0, 300),
      hints: readHints(question).slice(0, game.hintsShown ?? 0),
      misses: (game.misses ?? []).slice(-MISSES_SENT),
    },
  }
}

function phonePhase(game) {
  if (!game.gameActive) return 'lobby'
  if (game.gamePhase === 'end') return 'end'
  if (game.gamePhase === 'question') return 'question'
  return 'wait'
}

function questionView(game) {
  const round = game.rounds[game.roundIdx]
  const question = round?.questions[game.questionIdx]
  if (!round || !question || game.gamePhase !== 'question') return null
  const isRevealing = game.questionPhase === 'revealing'
  return {
    key: questionKey(game.roundIdx, game.questionIdx),
    ...questionChoices(round, question),
    ...openView(round, question, game),
    stage: game.questionPhase,            // idle | playing | buzzed | revealing
    buzzedTeamId: game.buzzedTeamId ?? null,
    result: isRevealing ? {
      correct: game.questionResult?.correct ?? null,
      points: game.questionResult?.correct ? game.questionResult.points : 0,
      selected: game.questionResult?.selectedOptionIdx ?? null,
      answer: revealedAnswer(round, question),
    } : null,
  }
}

// Every phone receives the same state, so it must not learn the other
// phones' player ids (the token route would let it speak as them). Each
// phone is listed by a short tag of its id: enough for a phone to find its
// own team, useless for finding anyone else's id.
export function phoneTag(playerId) {
  let hash = 0x811c9dc5
  for (const char of String(playerId)) {
    hash ^= char.charCodeAt(0)
    hash = Math.imul(hash, 0x01000193)
  }
  return (hash >>> 0).toString(36)
}

function taggedPlayers(players = {}) {
  return Object.fromEntries(Object.entries(players).map(([id, teamId]) => [phoneTag(id), teamId]))
}

// game: the laptop's state (teams, scores, rounds, indexes, phases, players).
export function buildPhoneState(game) {
  const round = game.rounds[game.roundIdx]
  return {
    v: PROTOCOL_VERSION,
    type: 'state',
    phase: phonePhase(game),
    teams: game.teams.map(({ id, name, color }) => ({ id, name, color })),
    scores: game.scores,
    players: taggedPlayers(game.players),
    roundName: game.gameActive && round ? round.name : null,
    question: questionView(game),
  }
}

// Team names typed on phones: printable, single line, short.
export function cleanTeamName(raw) {
  return String(raw ?? '')
    .replace(/[\u0000-\u001f\u007f]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, TEAM_NAME_MAX)
}

export function parseInbound(message) {
  if (!message || typeof message !== 'object') return null
  if (!PLAYER_ID.test(message.playerId ?? '')) return null
  const { type, playerId } = message
  if (type === 'hello') return { type, playerId }
  if (type === 'join') {
    const teamName = cleanTeamName(message.teamName)
    return teamName ? { type, playerId, teamName } : null
  }
  if (type === 'answer' && typeof message.key === 'string') {
    if (typeof message.text === 'string') {
      const text = cleanGuess(message.text)
      return text ? { type, playerId, key: message.key.slice(0, 16), text } : null
    }
    const { choice } = message
    const isChoice = choice === 'a' || choice === 'b' || choice === 'buzz' || Number.isInteger(choice)
    return isChoice ? { type, playerId, key: message.key.slice(0, 16), choice } : null
  }
  return null
}

// Over Ably, a message must come from the client its playerId names: the
// token route gives each phone the client ID "p-<playerId>" and Ably stamps
// it on every message, so a phone can't speak for another. Tabs of one
// browser (test mode) carry no sender.
export function isFromSender(playerId, senderId, mode) {
  if (mode === 'local') return true
  return typeof senderId === 'string' && senderId === `p-${playerId}`
}

// Checks a phone's answer against the question. Returns null when the
// choice doesn't fit this question, { buzz: true } for an open question
// (the presenter judges it), otherwise { correct, selectedOptionIdx }.
export function checkAnswer(round, question, choice) {
  const kind = answerKind(round)
  if (kind === 'buzz') return choice === 'buzz' ? { buzz: true } : null
  if (kind === 'ab') {
    if (choice !== 'a' && choice !== 'b') return null
    return { correct: choice === question.answer, selectedOptionIdx: undefined }
  }
  if (kind === 'mc') {
    const count = question.options?.length ?? 0
    if (!Number.isInteger(choice) || choice < 0 || choice >= count) return null
    return { correct: choice === question.correctIdx, selectedOptionIdx: choice }
  }
  return null
}
