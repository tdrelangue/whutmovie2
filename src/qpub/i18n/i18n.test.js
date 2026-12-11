import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, test } from 'vitest'
import EN from './en'
import { translate } from './lang'

const QPUB_DIR = join(process.cwd(), 'src', 'qpub')

function sourceFiles(dir) {
  return readdirSync(dir, { withFileTypes: true }).flatMap(entry => {
    const path = join(dir, entry.name)
    if (entry.isDirectory()) return sourceFiles(path)
    return /\.jsx?$/.test(entry.name) && !entry.name.includes('.test.') ? [path] : []
  })
}

const unescape = (text) => text.replace(/\\'/g, "'")

// Every literal text passed to t('…'), including both sides of t(x ? '…' : '…').
function translatedTexts(source) {
  const texts = []
  for (const match of source.matchAll(/\bt\(\s*'((?:[^'\\]|\\.)*)'/g)) texts.push(unescape(match[1]))
  for (const match of source.matchAll(/\bt\([^()]*\?\s*'((?:[^'\\]|\\.)*)'\s*:\s*'((?:[^'\\]|\\.)*)'/g)) {
    texts.push(unescape(match[1]), unescape(match[2]))
  }
  return texts
}

describe('translations', () => {
  test('every text shown with t() has an English version', () => {
    const missing = sourceFiles(QPUB_DIR).flatMap(file =>
      translatedTexts(readFileSync(file, 'utf8'))
        .filter(text => !(text in EN))
        .map(text => `${file.slice(QPUB_DIR.length + 1)}: ${text}`))
    expect(missing).toEqual([])
  })

  test('English keeps every {placeholder} of the French text', () => {
    const broken = Object.entries(EN).filter(([fr, en]) => {
      const names = (text) => [...text.matchAll(/\{(\w+)\}/g)].map(m => m[1]).sort().join(',')
      return names(fr) !== names(en)
    })
    expect(broken).toEqual([])
  })

  test('fills placeholders and falls back to French', () => {
    expect(translate('en', '{n} équipes', { n: 3 })).toBe('3 teams')
    expect(translate('fr', '{n} équipes', { n: 3 })).toBe('3 équipes')
    expect(translate('en', 'Texte sans traduction')).toBe('Texte sans traduction')
    expect(translate('en', 'Salut {name}', {})).toBe('Salut {name}')
  })
})
