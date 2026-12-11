// Game files: what a save holds, how it's read back, and checks on files
// imported from elsewhere. Pure functions; the page keeps them in
// localStorage and offers them as .json downloads.

import { uid } from './utils'
import { questionForSave } from './media/local-media'

export const SAVES_KEY = 'qpub_saves'

const isObject = (value) => value !== null && typeof value === 'object' && !Array.isArray(value)
const lower = (name) => name.toLocaleLowerCase('fr')

// What goes in a save. Ids are dropped: they're made again on load.
// Browser-only video URLs are dropped too (the file key stays); posters are
// embedded data URLs and travel with the file.
export function serializeGame({ drinkingMode, pointSettings, drinkRatios, layouts, videoSettings, teams, rounds }) {
  return {
    drinkingMode,
    pointSettings,
    drinkRatios,
    layouts,
    videoSettings,
    teams: teams.map(({ id, ...rest }) => rest),
    rounds: rounds.map(({ id, ...round }) => ({
      ...round,
      questions: round.questions.map(({ id: questionId, ...question }) => questionForSave(question)),
    })),
  }
}

// A save's data must have the shapes the game reads, or loading it would
// break the page.
export function isValidSaveData(data) {
  if (!isObject(data) || !Array.isArray(data.teams) || !Array.isArray(data.rounds)) return false
  const teamsOk = data.teams.every(team => isObject(team) && typeof team.name === 'string')
  const roundsOk = data.rounds.every(round => isObject(round)
    && typeof round.type === 'string'
    && (round.questions === undefined || (Array.isArray(round.questions) && round.questions.every(isObject))))
  return teamsOk && roundsOk
}

// Reads an imported .json file. Throws when it isn't a game save.
export function parseSaveFile(text, fallbackName) {
  const parsed = JSON.parse(text)
  if (!isObject(parsed) || !isValidSaveData(parsed.data)) throw new Error('invalid')
  return {
    id: uid(),
    name: typeof parsed.name === 'string' && parsed.name.trim() ? parsed.name.slice(0, 120) : fallbackName,
    savedAt: typeof parsed.savedAt === 'string' ? parsed.savedAt : new Date().toISOString(),
    data: parsed.data,
  }
}

export function restoreTeams(data) {
  return data.teams.map(team => ({ ...team, id: uid() }))
}

// Old saves point to files on the old computer's disk: those paths are
// dropped (names stay, so the admin shows what to re-attach).
export function restoreRounds(data) {
  return data.rounds.map(round => ({
    ...round,
    id: uid(),
    questions: (round.questions ?? []).map(question => ({ ...questionForSave(question), id: uid() })),
  }))
}

// Phones already in the room stay on the team with the same name; phones
// whose team is gone go back to choosing one.
export function remapPlayers(players, oldTeams, newTeams) {
  const newIdByName = Object.fromEntries(newTeams.map(team => [lower(team.name), team.id]))
  const oldNameById = Object.fromEntries(oldTeams.map(team => [team.id, lower(team.name)]))
  return Object.fromEntries(Object.entries(players)
    .map(([playerId, teamId]) => [playerId, newIdByName[oldNameById[teamId]]])
    .filter(([, teamId]) => teamId))
}

// "Soirée du 12/12 !" → "soiree-du-12-12"
export function saveFileSlug(name) {
  return name.trim().toLowerCase()
    .normalize('NFD').replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '') || 'sauvegarde'
}

// ── Saves kept on the admin's account (see /api/qpub/saves) ───────
export const ACCOUNT_SAVE_NAME_MAX = 120
// Posters travel inside the save as data URLs: allow a few megabytes,
// under Vercel's 4.5 MB request limit.
export const ACCOUNT_SAVE_MAX_CHARS = 4_000_000

// Checks a save sent to the account: { name, data } or null.
export function checkAccountSave(body) {
  if (!isObject(body) || typeof body.name !== 'string' || !isValidSaveData(body.data)) return null
  const name = body.name.trim().slice(0, ACCOUNT_SAVE_NAME_MAX)
  if (!name) return null
  if (JSON.stringify(body.data).length > ACCOUNT_SAVE_MAX_CHARS) return null
  return { name, data: body.data }
}
