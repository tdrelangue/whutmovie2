'use client'

import { useEffect, useState } from 'react'
import { makeStyle } from '../utils'
import { useLang } from '../i18n/lang'
import { Announce } from '../ui/announce'
import TypedAnswer from './TypedAnswer'

const LETTERS = ['A', 'B', 'C', 'D', 'E', 'F']
const OPTION_COLORS = ['#FFE600', '#00FFCC', '#FF0066', '#FF6B00', '#A855F7', '#00BFFF']

// Duel labels are the same for every game: written in the phone's language.
function choiceLabels(question, t) {
  if (!question.isDuel) return question.labels
  return { a: t('Bande-annonce #{n}', { n: 1 }), b: t('Bande-annonce #{n}', { n: 2 }) }
}

function vibrate() {
  try { navigator.vibrate?.(35) } catch { /* not supported */ }
}

function AnswerButtons({ question, onAnswer }) {
  const { t } = useLang()
  if (question.kind === 'buzz') {
    return (
      <button className="ph-buzz" onClick={() => onAnswer('buzz')}>{t('BUZZ !')}</button>
    )
  }
  const labels = choiceLabels(question, t)
  const choices = question.kind === 'ab'
    ? [{ value: 'a', letter: 'A', text: labels.a }, { value: 'b', letter: 'B', text: labels.b }]
    : question.options.map((text, i) => ({ value: i, letter: LETTERS[i], text }))
  return (
    <>
    {question.isDuel && <div className="ph-prompt">{t('Quelle est la vraie bande-annonce ?')}</div>}
    <div className={`ph-choices ph-choices--${choices.length}`}>
      {choices.map((choice, i) => (
        <button
          key={choice.letter}
          className="ph-choice"
          style={makeStyle(OPTION_COLORS[i % OPTION_COLORS.length])}
          onClick={() => onAnswer(choice.value)}
        >
          <span className="ph-choice-letter">{choice.letter}</span>
          <span className="ph-choice-text">{choice.text || '…'}</span>
        </button>
      ))}
    </div>
    </>
  )
}

// An open question's text and the hints already on the big screen.
function OpenText({ open }) {
  return (
    <div className="ph-open">
      {open.text && <div className="ph-open-text">{open.text}</div>}
      {open.hints.map((hint, i) => (
        <div key={i} className="ph-open-hint">💡 {hint.word && <><strong>{hint.word}</strong> = </>}{hint.meaning}</div>
      ))}
    </div>
  )
}

function answerText(question, t) {
  const { answer } = question.result
  if (question.open) return answer || null
  if (question.kind === 'ab' && (answer === 'a' || answer === 'b')) return choiceLabels(question, t)[answer]
  if (question.kind === 'mc' && Number.isInteger(answer)) {
    return `${LETTERS[answer]} — ${question.options[answer] || '…'}`
  }
  return null
}

function resultHeadline(question, myTeamId, buzzedTeam, t) {
  const { result } = question
  if (!buzzedTeam) return { tone: 'none', text: t('Personne n’a répondu') }
  if (buzzedTeam.id === myTeamId) {
    if (result.correct) return { tone: 'win', text: t('Bonne réponse ! +{n}', { n: result.points }) }
    if (result.correct === false) return { tone: 'lose', text: t('Raté !') }
    return { tone: 'none', text: t('Réponse révélée') }
  }
  const text = result.correct ? t('{team} a trouvé', { team: buzzedTeam.name }) : t('{team} a raté', { team: buzzedTeam.name })
  return { tone: 'other', text }
}

function Result({ question, myTeamId, buzzedTeam }) {
  const { t } = useLang()
  const headline = resultHeadline(question, myTeamId, buzzedTeam, t)
  const answer = answerText(question, t)
  return (
    <div className={`ph-result ph-result--${headline.tone}`}>
      <Announce text={answer ? `${headline.text}. ${t('Réponse :')} ${answer}` : headline.text} />
      <div className="ph-result-title">{headline.text}</div>
      {answer && <div className="ph-result-answer">{t('Réponse :')} <strong>{answer}</strong></div>}
      <div className="ph-hint">{t('Regardez l’écran')}</div>
    </div>
  )
}

// One question as a phone sees it: waiting, answer buttons, who has the
// hand, then the result.
export default function PhoneQuestion({ question, teams, myTeamId, onAnswer }) {
  const { t } = useLang()
  const [sentKey, setSentKey] = useState(null)
  // A buzz the presenter turns down reopens the question: buttons come back.
  useEffect(() => {
    if (question.stage !== 'playing') setSentKey(null)
  }, [question.stage])
  const buzzedTeam = teams.find(t => t.id === question.buzzedTeamId) ?? null

  const handleAnswer = (choice) => {
    vibrate()
    setSentKey(question.key)
    onAnswer(question.key, choice)
  }
  const openText = question.open && <OpenText open={question.open} />

  if (question.stage === 'idle') {
    return <div className="ph-wait"><Announce text={t('Prochaine question…')} /><div className="ph-big">{t('Prochaine question…')}</div><div className="ph-hint">{t('Regardez l’écran')}</div></div>
  }
  if (question.stage === 'playing' && question.kind === 'typed') {
    return (
      <>
        <Announce text={t('La question est ouverte : répondez !')} />
        {openText}
        <TypedAnswer misses={question.open.misses.filter(miss => miss.teamId === myTeamId)} onSend={text => onAnswer(question.key, null, text)} />
      </>
    )
  }
  if (question.stage === 'playing') {
    if (sentKey === question.key) {
      return <div className="ph-wait"><Announce text={t('Réponse envoyée…')} /><div className="ph-big">{t('Réponse envoyée…')}</div></div>
    }
    return <><Announce text={t('La question est ouverte : répondez !')} />{openText}<AnswerButtons question={question} onAnswer={handleAnswer} /></>
  }
  if (question.stage === 'buzzed') {
    const isMine = buzzedTeam?.id === myTeamId
    const handText = isMine ? t('Vous avez la main !') : t('{team} a la main', { team: buzzedTeam?.name ?? t('Une équipe') })
    return (
      <div className="ph-wait" style={buzzedTeam ? makeStyle(buzzedTeam.color) : undefined}>
        <Announce text={handText} />
        <div className="ph-big ph-tinted">{handText}</div>
        <div className="ph-hint">{isMine ? t(question.kind === 'typed' ? 'Tapez votre réponse sur l’écran' : 'Donnez votre réponse au présentateur') : t('Regardez l’écran')}</div>
      </div>
    )
  }
  if (question.result) return <Result question={question} myTeamId={myTeamId} buzzedTeam={buzzedTeam} />
  return null
}
