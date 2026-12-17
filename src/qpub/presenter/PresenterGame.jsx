'use client'

import { makeStyle } from '../utils'
import { useLang } from '../i18n/lang'

const LETTERS = ['A', 'B', 'C', 'D', 'E', 'F']

function BigButton({ children, onClick, tone = 'primary', disabled = false }) {
  return <button className={`pr-big pr-big--${tone}`} onClick={onClick} disabled={disabled}>{children}</button>
}

function answerText(question, t) {
  if (question.kind === 'mc' && Number.isInteger(question.answer)) return `${LETTERS[question.answer]} — ${question.options[question.answer] || '…'}`
  if (question.kind === 'ab') {
    if (question.isDuel) return t('Bande-annonce #{n}', { n: question.answer === 'a' ? 1 : 2 })
    return question.labels[question.answer] ?? null
  }
  if (question.kind === 'open') return question.answer || null
  return null
}

function mediaLabel(state, t) {
  const { countdown, media, questionPhase, question } = state
  if (countdown) {
    if (questionPhase !== 'playing' || countdown.frozen || countdown.points <= 0) return null
    return countdown.running ? t('⏸ Pause (vidéo + points)') : t('▶ Reprendre')
  }
  if (!question?.hasVideo && media === 'idle') return null
  if (media === 'playing') return t('⏸ Pause vidéo')
  if (media === 'paused') return t('▶ Reprendre la vidéo')
  return questionPhase === 'revealing' ? null : t('▶ Lancer la vidéo')
}

function MediaControls({ state, send }) {
  const { t } = useLang()
  const label = mediaLabel(state, t)
  const { question, questionPhase, duelShown } = state
  return (
    <div className="pr-media">
      {question?.isDuel && questionPhase !== 'idle' && (
        <div className="pr-duel">
          {['a', 'b'].map((which, i) => (
            <button key={which} type="button" aria-pressed={duelShown === which} className={`pr-btn ${duelShown === which ? 'is-active' : ''}`}
              onClick={() => send({ type: 'duelShow', which })}>▶ {t('Bande-annonce #{n}', { n: i + 1 })}</button>
          ))}
        </div>
      )}
      {label && !(question?.isDuel && state.media === 'idle') && (
        <BigButton tone="media" onClick={() => send({ type: 'mediaToggle' })}>{label}</BigButton>
      )}
    </div>
  )
}

function QuestionCard({ state }) {
  const { t } = useLang()
  const { question, round } = state
  const answer = answerText(question, t)
  return (
    <div className="pr-card">
      <div className="pr-kicker">{roundTitle(round, t)} · {t('Question {n}/{total}', { n: question.number, total: question.total })}</div>
      {question.text && <p className="pr-text">{question.text}</p>}
      {answer && <div className="pr-answer">{t('Réponse :')} <strong>{answer}</strong></div>}
      {question.kind === 'buzz' && question.hint && <div className="pr-answer">💡 {question.hint}</div>}
    </div>
  )
}

// Every hint, so the presenter can also give one out loud; the button puts
// the next one on the big screen.
function HintControls({ state, send }) {
  const { t } = useLang()
  const { hints } = state.question
  const { hintsShown } = state
  if (!hints?.length) return null
  return (
    <div className="pr-section">
      <ol className="pr-hints">
        {hints.map((hint, i) => (
          <li key={i} className={i < hintsShown ? 'is-shown' : ''}>
            <span>{hint.word && <><strong>{hint.word}</strong> = </>}{hint.meaning}</span>
            {i < hintsShown && <em>{t('✓ affiché')}</em>}
          </li>
        ))}
      </ol>
      {hintsShown < hints.length && state.questionPhase !== 'idle' && (
        <button className="pr-btn" onClick={() => send({ type: 'hint', n: hintsShown + 1 })}>
          💡 {t('Donner l\'indice {n}/{total}', { n: hintsShown + 1, total: hints.length })}
        </button>
      )}
    </div>
  )
}

function LastMiss({ state }) {
  const { t } = useLang()
  const team = state.teams.find(entry => entry.id === state.lastMiss?.teamId)
  if (!team) return null
  return (
    <p className="pr-muted" role="status">✗ {team.name} : {state.lastMiss.text ? `« ${state.lastMiss.text} »` : t('Raté !')}</p>
  )
}

function BuzzGrid({ state, send }) {
  const { t } = useLang()
  return (
    <div className="pr-section">
      <div className="pr-label">{t('Qui a buzzé ?')}</div>
      <div className="pr-buzz-grid">
        {state.teams.map(team => (
          <button key={team.id} className="pr-buzz" style={makeStyle(team.color)}
            onClick={() => send({ type: 'buzz', teamId: team.id })}>{team.name}</button>
        ))}
      </div>
      <button className="pr-link" onClick={() => send({ type: 'reveal' })}>{t('Révéler sans buzz')}</button>
    </div>
  )
}

function JudgeChoices({ question, send }) {
  const { t } = useLang()
  if (question.kind === 'buzz') return null
  const choices = question.kind === 'mc'
    ? question.options.map((text, i) => ({ value: i, label: `${LETTERS[i]} — ${text || '…'}` }))
    : ['a', 'b'].map((value, i) => ({ value, label: question.isDuel ? t('Bande-annonce #{n}', { n: i + 1 }) : question.labels[value] }))
  return (
    <div className="pr-judge-grid">
      {choices.map(choice => {
        const isRight = choice.value === question.answer
        return (
          <button key={choice.value} className={`pr-judge ${isRight ? 'is-right' : ''}`}
            onClick={() => send({ type: 'judge', choice: choice.value })}>
            {choice.label}{isRight && <span className="pr-right-mark"> ✓</span>}
          </button>
        )
      })}
    </div>
  )
}

function JudgePanel({ state, send }) {
  const { t } = useLang()
  const team = state.teams.find(t => t.id === state.buzzedTeamId)
  const isCountdown = state.question.kind === 'buzz'
  const isOpen = state.question.kind === 'open'
  return (
    <div className="pr-section" style={team ? makeStyle(team.color) : undefined}>
      <div className="pr-hand" role="status">{t('{team} a la main', { team: team?.name ?? t('Une équipe') })}</div>
      {isCountdown || isOpen ? (
        <div className="pr-row">
          <BigButton tone="good" onClick={() => send({ type: 'judge', choice: 'correct' })}>{isOpen ? t('✓ C\'est bon') : t('✓ Correct ({n} pts)', { n: state.countdown.points })}</BigButton>
          <BigButton tone="bad" onClick={() => send({ type: 'reject' })}>{t('✗ Faux, reprendre')}</BigButton>
        </div>
      ) : (
        <>
          <div className="pr-label">{t('Quelle réponse donnent-ils ?')}</div>
          <JudgeChoices question={state.question} send={send} />
        </>
      )}
    </div>
  )
}

// "Round 1 · Round 1" when the round kept its default name: say it once.
function roundTitle(round, t) {
  const number = t('Round {n}', { n: round.number })
  return !round.name || round.name === number || round.name === `Round ${round.number}` ? number : `${number} · ${round.name}`
}

function nextLabel(state, t) {
  if (state.isLastQuestion && state.isLastRound) return t('🏆 Voir les résultats')
  return state.isLastQuestion ? t('→ Round suivant') : t('→ Question suivante')
}

function RevealPanel({ state, send }) {
  const { t } = useLang()
  const team = state.teams.find(t => t.id === state.buzzedTeamId)
  const verdict = !state.result ? t('Personne n’a répondu')
    : state.result.correct ? `✓ ${team?.name ?? ''} +${state.result.points}` : `✗ ${t('{team} a raté', { team: team?.name ?? '' })}`
  return (
    <div className="pr-section">
      <div role="status" className={`pr-verdict ${state.result?.correct ? 'is-good' : 'is-bad'}`}>{verdict}</div>
      {state.question.hasTrailer && <button className="pr-btn" onClick={() => send({ type: 'trailer' })}>{t('🎞 Lancer la bande-annonce')}</button>}
      <BigButton onClick={() => send({ type: 'advance' })}>{nextLabel(state, t)}</BigButton>
    </div>
  )
}

function QuestionScreen({ state, send }) {
  const { t } = useLang()
  const { questionPhase } = state
  return (
    <>
      <QuestionCard state={state} />
      {questionPhase === 'idle' && <BigButton onClick={() => send({ type: 'startQuestion' })}>{t('▶ Lancer la question')}</BigButton>}
      {questionPhase !== 'idle' && <MediaControls state={state} send={send} />}
      {questionPhase === 'playing' && state.countdown?.points > 0 && (
        <div className="pr-points">{state.countdown.points} pts</div>
      )}
      {questionPhase === 'playing' && state.countdown?.points <= 0 && (
        <BigButton onClick={() => send({ type: 'reveal' })}>{t('Temps écoulé : révéler')}</BigButton>
      )}
      {questionPhase !== 'revealing' && <HintControls state={state} send={send} />}
      {questionPhase === 'playing' && <LastMiss state={state} />}
      {questionPhase === 'playing' && !(state.countdown?.points <= 0) && <BuzzGrid state={state} send={send} />}
      {questionPhase === 'buzzed' && <JudgePanel state={state} send={send} />}
      {questionPhase === 'revealing' && <RevealPanel state={state} send={send} />}
    </>
  )
}

function Ranking({ state }) {
  const sorted = [...state.teams].sort((a, b) => (state.scores[b.id] || 0) - (state.scores[a.id] || 0))
  return (
    <ol className="pr-ranking">
      {sorted.map((team, i) => (
        <li key={team.id} style={makeStyle(team.color)}>
          <span>{i + 1}. {team.name}</span><strong>{state.scores[team.id] || 0}</strong>
        </li>
      ))}
    </ol>
  )
}

function LobbyScreen({ state, send }) {
  const { t } = useLang()
  if (state.roundsCount === 0) {
    return <p className="pr-muted">{t('Aucune partie chargée. Ouvrez ou chargez une partie sur l’ordinateur.')}</p>
  }
  return (
    <div className="pr-section">
      <p className="pr-muted">{t(state.roundsCount > 1 ? '{n} rounds prêts.' : '{n} round prêt.', { n: state.roundsCount })} {t(state.teams.length > 1 ? '{n} équipes' : '{n} équipe', { n: state.teams.length })}.</p>
      {!state.canLaunch && <p className="pr-muted">{t('Il faut au moins une équipe, et une question dans chaque round.')}</p>}
      <BigButton onClick={() => send({ type: 'launch' })} disabled={!state.canLaunch}>🚀 {t('Lancer le jeu')}</BigButton>
    </div>
  )
}

// What the presenter can do right now, following the laptop's game.
export default function PresenterGame({ state, send }) {
  const { t } = useLang()
  if (state.gamePhase === 'lobby') return <LobbyScreen state={state} send={send} />
  if (state.gamePhase === 'drinkintro') {
    return (
      <div className="pr-section">
        <div className="pr-title">🍺 {t('Mode boisson')}</div>
        <p className="pr-muted">{t('L’explication des règles est à l’écran.')}</p>
        <BigButton onClick={() => send({ type: 'startDrinkIntro' })}>{t('▶ C’est parti')}</BigButton>
      </div>
    )
  }
  if (state.gamePhase === 'intro' && state.round) {
    return (
      <div className="pr-section">
        <div className="pr-kicker">{t('Round {n}', { n: state.round.number })}</div>
        <div className="pr-title">{state.round.name}</div>
        {state.round.intro && <p className="pr-text">{state.round.intro}</p>}
        <BigButton onClick={() => send({ type: 'startRound' })}>{t('▶ Commencer le round')}</BigButton>
      </div>
    )
  }
  if (state.gamePhase === 'question' && state.question) return <QuestionScreen state={state} send={send} />
  if (state.gamePhase === 'end') {
    return (
      <div className="pr-section">
        <div className="pr-title">{t('Fin du jeu')}</div>
        <Ranking state={state} />
        <BigButton tone="ghost" onClick={() => { if (window.confirm(t('Recommencer une nouvelle partie ?'))) send({ type: 'reset' }) }}>🔁 {t('Nouvelle partie')}</BigButton>
      </div>
    )
  }
  return <p className="pr-muted">…</p>
}
