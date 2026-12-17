import { describe, expect, test } from 'vitest'
import { hasDefaultName, planJoin } from './join-team'
import { MAX_TEAMS } from './protocol'

const auto = { id: 't1', name: 'Équipe 1' }
const named = { id: 't2', name: 'Bières' }
const plan = (fields) => planJoin({ teams: [auto], players: {}, scores: {}, teamName: 'Popcorns', ...fields })

describe('a phone types a team name', () => {
  test('takes over the team made automatically', () => {
    expect(plan({})).toEqual({ type: 'replace', team: auto })
    expect(plan({ teams: [named, auto], scores: { t1: 0 } })).toEqual({ type: 'replace', team: auto })
  })

  test('joins a team that already has that name, whatever the case', () => {
    expect(plan({ teams: [auto, named], teamName: 'BIÈRES' })).toEqual({ type: 'join', team: named })
    expect(plan({ teamName: 'équipe 1' })).toEqual({ type: 'join', team: auto })
  })

  test('leaves alone a team that was named, joined or has points', () => {
    expect(plan({ teams: [named] })).toEqual({ type: 'create' })
    expect(plan({ players: { phone: 't1' } })).toEqual({ type: 'create' })
    expect(plan({ scores: { t1: 100 } })).toEqual({ type: 'create' })
  })

  test('a full room still lets a phone take an unused team', () => {
    const full = Array.from({ length: MAX_TEAMS }, (_, i) => ({ id: `n${i}`, name: `Nom${i}x` }))
    expect(plan({ teams: full })).toBeNull()
    expect(plan({ teams: [...full.slice(1), auto] })).toEqual({ type: 'replace', team: auto })
  })
})

test('knows automatic names in both languages', () => {
  expect(['Équipe 1', 'Team 12'].map(name => hasDefaultName({ name }))).toEqual([true, true])
  expect(['Équipe', 'Les 3', 'Équipe de 12', '7'].map(name => hasDefaultName({ name }))).toEqual([false, false, false, false])
})
