import { describe, expect, test } from 'vitest'
import { ACCOUNT_SAVE_MAX_CHARS, checkAccountSave, isValidSaveData, parseSaveFile, remapPlayers, restoreRounds, saveFileSlug, serializeGame } from './saves'
import { awardedPoints } from './utils'

const settings = { drinkingMode: true, pointSettings: {}, drinkRatios: {}, layouts: {}, videoSettings: { zoom: 1.35, hasBadge: false } }

describe('saving a game', () => {
  test('drops ids and browser-only video URLs, keeps posters and links', () => {
    const data = serializeGame({
      ...settings,
      teams: [{ id: 't1', name: 'A', color: '#fff' }],
      rounds: [{
        id: 'r1', name: 'R', type: 'clip',
        questions: [{ id: 'q1', fileUrl: 'blob:http://x/1', fileName: 'clip.mp4', link: 'https://youtu.be/abcdefghijk', posterUrl: 'data:image/jpeg;base64,xx' }],
      }],
    })
    expect(data.teams).toEqual([{ name: 'A', color: '#fff' }])
    expect(data.rounds[0].id).toBeUndefined()
    const [question] = data.rounds[0].questions
    expect(question.id).toBeUndefined()
    expect(question.fileUrl).toBeNull()
    expect(question).toMatchObject({ fileName: 'clip.mp4', link: 'https://youtu.be/abcdefghijk', posterUrl: 'data:image/jpeg;base64,xx' })
  })
})

describe('importing a save file', () => {
  const valid = JSON.stringify({ name: 'Soirée', savedAt: '2026-12-11T00:00:00Z', data: { teams: [{ name: 'A' }], rounds: [{ type: 'clip', questions: [] }] } })

  test('reads a good file', () => {
    expect(parseSaveFile(valid, 'Imported')).toMatchObject({ name: 'Soirée', data: { teams: [{ name: 'A' }] } })
  })

  test('uses the fallback name when the file has none', () => {
    const file = JSON.stringify({ data: { teams: [], rounds: [] } })
    expect(parseSaveFile(file, 'Imported').name).toBe('Imported')
  })

  test('refuses files that are not game saves', () => {
    expect(() => parseSaveFile('not json', 'x')).toThrow()
    expect(() => parseSaveFile('[]', 'x')).toThrow()
    expect(() => parseSaveFile(JSON.stringify({ data: { teams: 'A', rounds: [] } }), 'x')).toThrow()
    expect(() => parseSaveFile(JSON.stringify({ data: { teams: [{ name: 5 }], rounds: [] } }), 'x')).toThrow()
    expect(() => parseSaveFile(JSON.stringify({ data: { teams: [], rounds: [{ type: 'clip', questions: 'x' }] } }), 'x')).toThrow()
  })

  test('checks the shape of every team and round', () => {
    expect(isValidSaveData({ teams: [null], rounds: [] })).toBe(false)
    expect(isValidSaveData({ teams: [], rounds: [{ questions: [] }] })).toBe(false)
  })
})

describe('loading a game', () => {
  test('gives new ids and drops paths to the old computer\'s disk', () => {
    const [round] = restoreRounds({ rounds: [{ type: 'clip', questions: [{ fileUrl: '/videos/old.mp4', fileName: 'old.mp4' }] }] })
    expect(round.id).toBeTruthy()
    expect(round.questions[0]).toMatchObject({ fileUrl: null, fileName: 'old.mp4' })
    expect(round.questions[0].id).toBeTruthy()
  })

  test('phones stay on the team with the same name, others are released', () => {
    const players = { p1: 'old1', p2: 'old2' }
    const oldTeams = [{ id: 'old1', name: 'Bières' }, { id: 'old2', name: 'Gone' }]
    const newTeams = [{ id: 'new1', name: 'BIÈRES' }]
    expect(remapPlayers(players, oldTeams, newTeams)).toEqual({ p1: 'new1' })
  })
})

describe('file names', () => {
  test('are plain and readable', () => {
    expect(saveFileSlug('Soirée du 12/12 !')).toBe('soiree-du-12-12')
    expect(saveFileSlug('???')).toBe('sauvegarde')
  })
})

describe('points won', () => {
  const teams = [{ id: 'a' }, { id: 'b' }, { id: 'c' }]

  test('a normal question wins its points', () => {
    expect(awardedPoints({ points: 150 }, teams)).toBe(150)
    expect(awardedPoints({}, teams)).toBe(100)
  })

  test('handing out drinks: the number of sips is the score', () => {
    expect(awardedPoints({ drinkMode: 'distribute', points: 3 }, teams)).toBe(3)
  })

  test('one sip to the whole table: one point per other team', () => {
    expect(awardedPoints({ drinkMode: 'distribute', distributeToAll: true }, teams)).toBe(2)
    expect(awardedPoints({ drinkMode: 'distribute', distributeToAll: true }, [])).toBe(0)
  })
})

describe('saves sent to the account', () => {
  const data = { teams: [{ name: 'Bières' }], rounds: [{ type: 'synopsis', questions: [] }] }

  test('keeps a trimmed name and the game', () => {
    expect(checkAccountSave({ name: '  Soirée  ', data })).toEqual({ name: 'Soirée', data })
  })

  test('refuses an empty name, a broken game or a huge one', () => {
    expect(checkAccountSave({ name: '   ', data })).toBeNull()
    expect(checkAccountSave({ name: 'x', data: { teams: 'no' } })).toBeNull()
    expect(checkAccountSave(null)).toBeNull()
    const huge = { ...data, rounds: [{ type: 'synopsis', questions: [{ text: 'x'.repeat(ACCOUNT_SAVE_MAX_CHARS) }] }] }
    expect(checkAccountSave({ name: 'x', data: huge })).toBeNull()
  })
})
