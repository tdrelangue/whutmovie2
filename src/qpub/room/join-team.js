// Which team a phone gets when it types a team name.

import { LANGS, translate } from '../i18n/lang'
import { MAX_TEAMS } from './protocol'

const sameName = (a, b) => a.toLocaleLowerCase('fr') === b.toLocaleLowerCase('fr')

// "Équipe 3", the name "+ Équipe" gives, in any language. Read from the name
// rather than a flag, so teams in saved games count too.
export function hasDefaultName(team) {
  const number = /\d+$/.exec(team.name)?.[0]
  return Boolean(number) && LANGS.some(lang => translate(lang, 'Équipe {n}', { n: number }) === team.name)
}

/**
 * What to do with a phone's team name:
 *   { type: 'join', team }     the team exists
 *   { type: 'replace', team }  take over a team nobody named, joined or scored with
 *   { type: 'create' }         a new team
 *   null                       the room is full
 * players: { playerId: teamId }.
 */
export function planJoin({ teams, players, scores, teamName }) {
  const existing = teams.find(team => sameName(team.name, teamName))
  if (existing) return { type: 'join', team: existing }
  const taken = new Set(Object.values(players))
  const unused = teams.find(team => hasDefaultName(team) && !taken.has(team.id) && !scores[team.id])
  if (unused) return { type: 'replace', team: unused }
  return teams.length < MAX_TEAMS ? { type: 'create' } : null
}
