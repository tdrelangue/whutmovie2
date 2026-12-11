'use client'

import { useEffect, useState } from 'react'
import { makeStyle } from '../utils'

const LETTERS = ['A', 'B', 'C', 'D', 'E', 'F']
const OPTION_COLORS = ['#FFE600', '#00FFCC', '#FF0066', '#FF6B00', '#A855F7', '#00BFFF']

function vibrate() {
  try { navigator.vibrate?.(35) } catch { /* not supported */ }
}

function AnswerButtons({ question, onAnswer }) {
  if (question.kind === 'buzz') {
    return (
      <button className="ph-buzz" onClick={() => onAnswer('buzz')}>BUZZ !</button>
    )
  }
  const choices = question.kind === 'ab'
    ? [{ value: 'a', letter: 'A', text: question.labels.a }, { value: 'b', letter: 'B', text: question.labels.b }]
    : question.options.map((text, i) => ({ value: i, letter: LETTERS[i], text }))
  return (
    <>
    {question.prompt && <div className="ph-prompt">{question.prompt}</div>}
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

function answerText(question) {
  const { answer } = question.result
  if (question.kind === 'ab' && (answer === 'a' || answer === 'b')) return question.labels[answer]
  if (question.kind === 'mc' && Number.isInteger(answer)) {
    return `${LETTERS[answer]} — ${question.options[answer] || '…'}`
  }
  return null
}

function resultHeadline(question, myTeamId, buzzedTeam) {
  const { result } = question
  if (!buzzedTeam) return { tone: 'none', text: 'Personne n’a répondu' }
  if (buzzedTeam.id === myTeamId) {
    if (result.correct) return { tone: 'win', text: `Bonne réponse ! +${result.points}` }
    if (result.correct === false) return { tone: 'lose', text: 'Raté !' }
    return { tone: 'none', text: 'Réponse révélée' }
  }
  const verb = result.correct ? 'a trouvé' : 'a raté'
  return { tone: 'other', text: `${buzzedTeam.name} ${verb}` }
}

function Result({ question, myTeamId, buzzedTeam }) {
  const headline = resultHeadline(question, myTeamId, buzzedTeam)
  const answer = answerText(question)
  return (
    <div className={`ph-result ph-result--${headline.tone}`}>
      <div className="ph-result-title">{headline.text}</div>
      {answer && <div className="ph-result-answer">Réponse : <strong>{answer}</strong></div>}
      <div className="ph-hint">Regardez l’écran</div>
    </div>
  )
}

// One question as a phone sees it: waiting, answer buttons, who has the
// hand, then the result.
export default function PhoneQuestion({ question, teams, myTeamId, onAnswer }) {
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

  if (question.stage === 'idle') {
    return <div className="ph-wait"><div className="ph-big">Prochaine question…</div><div className="ph-hint">Regardez l’écran</div></div>
  }
  if (question.stage === 'playing') {
    if (sentKey === question.key) {
      return <div className="ph-wait"><div className="ph-big">Réponse envoyée…</div></div>
    }
    return <AnswerButtons question={question} onAnswer={handleAnswer} />
  }
  if (question.stage === 'buzzed') {
    const isMine = buzzedTeam?.id === myTeamId
    return (
      <div className="ph-wait" style={buzzedTeam ? makeStyle(buzzedTeam.color) : undefined}>
        <div className="ph-big ph-tinted">{isMine ? 'Vous avez la main !' : `${buzzedTeam?.name ?? 'Une équipe'} a la main`}</div>
        <div className="ph-hint">{isMine ? 'Donnez votre réponse au présentateur' : 'Regardez l’écran'}</div>
      </div>
    )
  }
  if (question.result) return <Result question={question} myTeamId={myTeamId} buzzedTeam={buzzedTeam} />
  return null
}
