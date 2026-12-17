// "Question ouverte" rounds: any question without choices (a film title in
// Latin, a quote, a date…), with optional hints shown one at a time. The
// presenter judges the answer, or the teams type it and the game checks it.

import { readFilm } from './film'

export const OPEN_TYPE = 'open'
export const GUESS_MAX = 80
export const HINTS_MAX = 12

// Short answers must be exact (Alien is not Aliens); longer ones forgive typos.
const TYPO_LIMITS = [{ minLength: 14, typos: 2 }, { minLength: 8, typos: 1 }]
const ROMAN_NUMBERS = { ii: '2', iii: '3', iv: '4', vi: '6', vii: '7', viii: '8', ix: '9' }
const FIRST_ARTICLES = new Set(['le', 'la', 'les', 'l', 'un', 'une', 'the', 'a', 'an'])

const text = (value) => (typeof value === 'string' ? value.trim() : '')

export const isOpenRound = (round) => round?.type === OPEN_TYPE
export const isTypedRound = (round) => isOpenRound(round) && round.answerMode === 'typed'

/** The hints that say something, in the order they are shown. */
export function readHints(question) {
  if (!Array.isArray(question?.hints)) return []
  return question.hints
    .map(hint => ({ word: text(hint?.word).slice(0, 60), meaning: text(hint?.meaning).slice(0, 200) }))
    .filter(hint => hint.meaning)
    .slice(0, HINTS_MAX)
}

/** The answer to show: the one typed in the editor, or the film's title. */
export function expectedAnswer(question) {
  return text(question?.expected) || readFilm(question)?.title || ''
}

/** Every answer that counts as right. */
export function acceptedAnswers(question) {
  const film = readFilm(question)
  return [text(question?.expected), ...text(question?.alsoAccepted).split(/[;\n]/), film?.title, film?.originalTitle]
    .map(text)
    .filter(Boolean)
}

/** One empty hint per word of the question, ready to fill in. */
export function hintsFromWords(question) {
  return text(question).split(/\s+/)
    .map(word => word.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, ''))
    .filter(Boolean)
    .slice(0, HINTS_MAX)
    .map(word => ({ word, meaning: '' }))
}

/** A typed answer on one short line, without control characters. */
export function cleanGuess(raw) {
  return String(raw ?? '').replace(/\p{Cc}/gu, ' ').replace(/\s+/g, ' ').trim().slice(0, GUESS_MAX)
}

function answerWords(answer) {
  const words = answer.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()
    .replace(/œ/g, 'oe').replace(/æ/g, 'ae').replace(/&/g, ' et ')
    .split(/[^\p{L}\p{N}]+/u)
    .filter(Boolean)
    .map(word => ROMAN_NUMBERS[word] ?? (word === 'and' ? 'et' : word))
  return words.length > 1 && FIRST_ARTICLES.has(words[0]) ? words.slice(1) : words
}

function editDistance(a, b) {
  let previous = Array.from({ length: b.length + 1 }, (_, i) => i)
  for (let i = 1; i <= a.length; i += 1) {
    const row = [i]
    for (let j = 1; j <= b.length; j += 1) {
      const swap = previous[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)
      row.push(Math.min(swap, previous[j] + 1, row[j - 1] + 1))
    }
    previous = row
  }
  return previous[b.length]
}

const numbersOf = (joined) => (joined.match(/\p{N}+/gu) ?? []).join(',')

function isSameAnswer(guess, answer) {
  const a = answerWords(guess).join('')
  const b = answerWords(answer).join('')
  if (!a || !b) return false
  if (a === b) return true
  // "Toy Story 2" is never a typo of "Toy Story 3".
  if (numbersOf(a) !== numbersOf(b)) return false
  const typos = TYPO_LIMITS.find(limit => b.length >= limit.minLength)?.typos ?? 0
  return Math.abs(a.length - b.length) <= typos && editDistance(a, b) <= typos
}

/** Is this typed answer right? Case, accents, punctuation and small typos are forgiven. */
export function isRightAnswer(question, guess) {
  const clean = cleanGuess(guess)
  return acceptedAnswers(question).some(answer => isSameAnswer(clean, answer))
}
