import { useEffect, useRef, useState } from 'react'
import AnswerMedia from './AnswerMedia'
import SplitPane from './SplitPane'
import StageFrame from './StageFrame'
import VideoBox from './VideoBox'
import { BuzzPanel, ResultReveal } from './QuestionPanels'
import { GUESS_MAX, cleanGuess, isTypedRound, readHints } from '../open-question'
import { DEFAULT_LAYOUT, awardedPoints, makeStyle } from '../utils'
import { useLang } from '../i18n/lang'
import './OpenQ.css'

// Wrong tries on screen: the latest ones, newest first.
const MISSES_ON_SCREEN = 4
// Longer questions are written smaller, so the hints keep their place.
function textSize(text = '') {
  if (text.length > 120) return 'openq-text--long openq-text--longest'
  return text.length > 45 ? 'openq-text--long' : ''
}

function QuestionCard({ question, hints, hasMedia }) {
  const { t } = useLang()
  const hasWords = Boolean(question.text || question.prompt || hints.length > 0)
  if (hasMedia && !hasWords) return null
  return (
    <div className={`openq-card ${hasMedia ? 'openq-card--beside' : ''}`}>
      {question.prompt && <div className="openq-prompt">{question.prompt}</div>}
      {question.text && <div className={`openq-text ${textSize(question.text)}`}>{question.text}</div>}
      {!hasWords && <div className="openq-text openq-text--long">{t('— Aucun texte —')}</div>}
      <ul className="openq-hints" aria-live="polite">
        {hints.map((hint, i) => (
          <li key={i} className="openq-hint">
            {hint.word && <><strong>{hint.word}</strong><span aria-hidden="true">=</span></>}
            <span>{hint.meaning}</span>
          </li>
        ))}
      </ul>
    </div>
  )
}

function HintButton({ total, shown, onShowHint }) {
  const { t } = useLang()
  if (total === 0) return null
  if (shown >= total) return <span className="openq-hints-done">{t('Tous les indices sont affichés')}</span>
  return (
    <button type="button" className="openq-hint-btn" onClick={() => onShowHint(shown + 1)}>
      💡 {t('Donner l\'indice {n}/{total}', { n: shown + 1, total })}
    </button>
  )
}

function TypedPanel({ team, onTypedAnswer, onGiveUp }) {
  const { t } = useLang()
  const [guess, setGuess] = useState('')
  const inputRef = useRef(null)
  useEffect(() => { inputRef.current?.focus() }, [])
  const handleSubmit = (e) => {
    e.preventDefault()
    if (cleanGuess(guess)) onTypedAnswer(guess)
  }
  return (
    <form className="judge-area" style={makeStyle(team.color)} onSubmit={handleSubmit}>
      <label className="judge-who" htmlFor="openq-guess">
        <span className="judge-who-name">{team.name}</span> {t('a buzzé — quelle réponse ?')}
      </label>
      <div className="openq-guess-row">
        <input id="openq-guess" ref={inputRef} type="text" maxLength={GUESS_MAX} autoComplete="off" spellCheck={false}
          placeholder={t('Votre réponse…')} value={guess} onChange={e => setGuess(e.target.value)} />
        <button type="submit" className="openq-submit" disabled={!cleanGuess(guess)}>{t('Valider')}</button>
      </div>
      <button type="button" className="reveal-link" onClick={onGiveUp}>{t('Rendre la main')}</button>
    </form>
  )
}

function HostPanel({ team, onRight, onWrong }) {
  const { t } = useLang()
  return (
    <div className="judge-area" style={makeStyle(team.color)}>
      <div className="judge-who"><span className="judge-who-name">{team.name}</span> {t('a buzzé — bonne réponse ?')}</div>
      <div className="judge-buttons">
        <button type="button" className="judge-btn correct" onClick={onRight}>{t('✓ C\'est bon')}</button>
        <button type="button" className="judge-btn wrong" onClick={onWrong}>{t('✗ Raté, on continue')}</button>
      </div>
    </div>
  )
}

function Misses({ misses, teams, canAccept, onAcceptMiss }) {
  const { t } = useLang()
  const latest = misses.slice(-MISSES_ON_SCREEN).reverse()
  return (
    <ul className="openq-misses" aria-live="polite">
      {latest.map(({ id, teamId, text }) => {
        const team = teams.find(entry => entry.id === teamId)
        if (!team) return null
        return (
          <li key={id} className="openq-miss" style={makeStyle(team.color)}>
            <span aria-hidden="true">✗</span>
            <strong>{team.name}</strong>
            <span className="openq-miss-text">{text ? `« ${text} »` : t('Raté !')}</span>
            {canAccept && text && (
              <button type="button" className="openq-accept" onClick={() => onAcceptMiss(id)}>{t('Si, c\'est bon')}</button>
            )}
          </li>
        )
      })}
    </ul>
  )
}

/**
 * A question without choices. A wrong try doesn't end it: the hand goes back,
 * and hints come one at a time, when the presenter wants.
 */
export default function OpenQ({
  question, round, questionPhase, questionResult, buzzedTeamId, teams, drinkingMode, drinkRatios, isLastQuestion, isLastRound,
  hintsShown, misses, onShowHint, onTypedAnswer, onAcceptMiss,
  onStart, onBuzz, onJudge, onSkip, onAdvance, layout = DEFAULT_LAYOUT,
}) {
  const { t } = useLang()
  const team = teams.find(entry => entry.id === buzzedTeamId)
  const hints = readHints(question)
  const isTyped = isTypedRound(round)
  const isRevealing = questionPhase === 'revealing'
  const hasVideo = Boolean(question.link || question.fileUrl)
  const isOpen = questionPhase === 'playing' || questionPhase === 'buzzed'
  const handleRight = () => onJudge(true, awardedPoints(question, teams))
  const handleWrong = () => onJudge(false, 0)

  return (
    <StageFrame widthPct={layout.widthPct ?? 100} editable={layout.editable} onResize={layout.onResizeWidth} className="question-stage">
      <div className="round-type-badge rtb-open">💬 {t('Question ouverte')}</div>
      <SplitPane
        orientation={layout.orientation} splitPct={layout.splitPct}
        editable={layout.editable} onResize={layout.onResize}
        media={questionPhase !== 'idle' && (
          <AnswerMedia question={question} isRevealed={isRevealing}>
            <div className="openq-stage">
              {hasVideo && <div className="openq-media"><VideoBox link={question.link} fileUrl={question.fileUrl} /></div>}
              {question.posterUrl && <div className="openq-media"><img className="openq-image" src={question.posterUrl} alt="" /></div>}
              <QuestionCard question={question} hasMedia={hasVideo || Boolean(question.posterUrl)}
                hints={isRevealing ? hints : hints.slice(0, hintsShown)} />
            </div>
          </AnswerMedia>
        )}
        controls={<>
          {questionPhase === 'idle' && <button className="q-start-btn open" onClick={onStart}>{t('▶ Lancer la question')}</button>}
          {isOpen && <HintButton total={hints.length} shown={hintsShown} onShowHint={onShowHint} />}
          {questionPhase === 'playing' && (
            <BuzzPanel teams={teams} buzzedTeamId={buzzedTeamId} questionPhase={questionPhase} onBuzz={onBuzz} onSkip={onSkip} />
          )}
          {questionPhase === 'buzzed' && team && (isTyped
            ? <TypedPanel team={team} onTypedAnswer={onTypedAnswer} onGiveUp={handleWrong} />
            : <HostPanel team={team} onRight={handleRight} onWrong={handleWrong} />)}
          {isOpen && <Misses misses={misses} teams={teams} canAccept={isTyped} onAcceptMiss={onAcceptMiss} />}
          {isRevealing && (
            <ResultReveal teams={teams} round={round} question={question} questionResult={questionResult}
              buzzedTeamId={buzzedTeamId} drinkingMode={drinkingMode} drinkRatios={drinkRatios}
              onAdvance={onAdvance} isLastQuestion={isLastQuestion} isLastRound={isLastRound} />
          )}
        </>}
      />
    </StageFrame>
  )
}
