'use client'

import { createContext, useCallback, useContext, useMemo, useSyncExternalStore } from 'react'
import EN from './en'

// The game's interface language. French text is the key; en.js maps it to
// English. Each device keeps its own choice (laptop, presenter, players).
export const LANGS = ['fr', 'en']
const STORE_KEY = 'qpub_lang'
const listeners = new Set()

function readLang() {
  const saved = window.localStorage.getItem(STORE_KEY)
  if (LANGS.includes(saved)) return saved
  return (navigator.language || '').toLowerCase().startsWith('fr') ? 'fr' : 'en'
}

function subscribe(listener) {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

export function setLang(lang) {
  if (!LANGS.includes(lang)) return
  window.localStorage.setItem(STORE_KEY, lang)
  listeners.forEach(listener => listener())
}

// "{n} équipes" + { n: 3 } → "3 équipes"
function fill(template, vars) {
  if (!vars) return template
  return template.replace(/\{(\w+)\}/g, (match, name) => (name in vars ? String(vars[name]) : match))
}

export function translate(lang, text, vars) {
  return fill(lang === 'en' ? (EN[text] ?? text) : text, vars)
}

const LangContext = createContext({ lang: 'fr', t: (text, vars) => fill(text, vars) })

export function LangProvider({ children }) {
  const lang = useSyncExternalStore(subscribe, readLang, () => 'fr')
  const t = useCallback((text, vars) => translate(lang, text, vars), [lang])
  const value = useMemo(() => ({ lang, t }), [lang, t])
  return <LangContext.Provider value={value}>{children}</LangContext.Provider>
}

export function useLang() {
  return useContext(LangContext)
}

export function LangSwitch({ className = '' }) {
  const { lang } = useLang()
  return (
    <div className={`lang-switch ${className}`} role="group" aria-label="Language / Langue">
      {LANGS.map(code => (
        <button key={code} type="button" aria-pressed={lang === code}
          className={lang === code ? 'is-active' : ''} onClick={() => setLang(code)}>
          {code.toUpperCase()}
        </button>
      ))}
    </div>
  )
}
