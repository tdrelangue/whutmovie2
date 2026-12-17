'use client'

import { useEffect, useState } from 'react'
import { GUESS_MAX, cleanGuess } from '../open-question'
import { useLang } from '../i18n/lang'
import { Announce } from '../ui/announce'

const NO_REPLY_MS = 6000

/**
 * An answer typed on a phone. A right one ends the question, so the only
 * reply that comes back here is the team's own wrong try: the field then
 * opens again. misses: this team's wrong tries, oldest first.
 */
export default function TypedAnswer({ misses, onSend }) {
  const { t } = useLang()
  const [text, setText] = useState('')
  const [sent, setSent] = useState(null) // { afterId } while waiting for the screen
  const [isLate, setIsLate] = useState(false)
  const lastMiss = misses.at(-1) ?? null
  const isWaiting = sent !== null && !isLate && (lastMiss?.id ?? 0) <= sent.afterId

  useEffect(() => {
    if (!isWaiting) return undefined
    const timer = setTimeout(() => setIsLate(true), NO_REPLY_MS)
    return () => clearTimeout(timer)
  }, [isWaiting])

  const handleSubmit = (event) => {
    event.preventDefault()
    const guess = cleanGuess(text)
    if (!guess || isWaiting) return
    setIsLate(false)
    setSent({ afterId: lastMiss?.id ?? 0 })
    setText('')
    onSend(guess)
  }

  const missText = lastMiss && (lastMiss.text ? t('« {text} » : raté. Essayez encore !', { text: lastMiss.text }) : t('Raté ! Essayez encore !'))
  return (
    <form className="ph-form ph-form--answer" onSubmit={handleSubmit}>
      <label className="ph-label" htmlFor="ph-answer">{t('Votre réponse')}</label>
      <input id="ph-answer" className="ph-input" value={text} maxLength={GUESS_MAX} autoComplete="off" spellCheck={false}
        enterKeyHint="send" onChange={e => setText(e.target.value)} />
      <button className="ph-primary" type="submit" disabled={isWaiting || !cleanGuess(text)}>
        {isWaiting ? t('Réponse envoyée…') : t('Envoyer')}
      </button>
      {isLate && <p className="ph-error" role="alert">{t('Pas de réponse de l’écran. Réessayez.')}</p>}
      {!isLate && !isWaiting && missText && <p key={lastMiss.id} className="ph-miss"><Announce text={missText} />{missText}</p>}
    </form>
  )
}
