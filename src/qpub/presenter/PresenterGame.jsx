'use client'

import { makeStyle } from '../utils'

const LETTERS = ['A', 'B', 'C', 'D', 'E', 'F']

function BigButton({ children, onClick, tone = 'primary', disabled = false }) {
  return <button className={`pr-big pr-big--${tone}`} onClick={onClick} disabled={disabled}>{children}</button>
}

function answerText(question) {
  if (question.kind === 'mc' && Number.isInteger(question.answer)) return `${LETTERS[question.answer]} — ${question.options[question.answer] || '…'}`
  if (question.kind === 'ab') {
    if (question.isDuel) return question.answer === 'a' ? 'Bande-annonce #1' : 'Bande-annonce #2'
    return question.labels[question.answer] ?? null
  }
  return null
}

function mediaLabel(state) {
  const { countdown, media, questionPhase, question } = state
  if (countdown) {
    if (questionPhase !== 'playing' || countdown.frozen || countdown.points <= 0) return null
    return countdown.running ? '⏸ Pause (vidéo + points)' : '▶ Reprendre'
  }
  if (!question?.hasVideo && media === 'idle') return null
  if (media === 'playing') return '⏸ Pause vidéo'
  if (media === 'paused') return '▶ Reprendre la vidéo'
  return questionPhase === 'revealing' ? null : '▶ Lancer la vidéo'
}

function MediaControls({ state, send }) {
  const label = mediaLabel(state)
  const { question, questionPhase, duelShown } = state
  return (
    <div className="pr-media">
      {question?.isDuel && questionPhase !== 'idle' && (
        <div className="pr-duel">
          {['a', 'b'].map((which, i) => (
            <button key={which} className={`pr-btn ${duelShown === which ? 'is-active' : ''}`}
              onClick={() => send({ type: 'duelShow', which })}>▶ Bande-annonce #{i + 1}</button>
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
  const { question, round } = state
  const answer = answerText(question)
  return (
    <div className="pr-card">
      <div className="pr-kicker">Round {round.number} · {round.name} · Question {question.number}/{question.total}</div>
      {question.text && <p className="pr-text">{question.text}</p>}
      {answer && <div className="pr-answer">Réponse : <strong>{answer}</strong></div>}
      {question.kind === 'buzz' && question.hint && <div className="pr-answer">💡 {question.hint}</div>}
    </div>
  )
}

function BuzzGrid({ state, send }) {
  return (
    <div className="pr-section">
      <div className="pr-label">Qui a buzzé ?</div>
      <div className="pr-buzz-grid">
        {state.teams.map(team => (
          <button key={team.id} className="pr-buzz" style={makeStyle(team.color)}
            onClick={() => send({ type: 'buzz', teamId: team.id })}>{team.name}</button>
        ))}
      </div>
      <button className="pr-link" onClick={() => send({ type: 'reveal' })}>Révéler sans buzz</button>
    </div>
  )
}

function JudgeChoices({ question, send }) {
  if (question.kind === 'buzz') return null
  const choices = question.kind === 'mc'
    ? question.options.map((text, i) => ({ value: i, label: `${LETTERS[i]} — ${text || '…'}` }))
    : ['a', 'b'].map((value, i) => ({ value, label: question.isDuel ? `Bande-annonce #${i + 1}` : question.labels[value] }))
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
  const team = state.teams.find(t => t.id === state.buzzedTeamId)
  const isCountdown = state.question.kind === 'buzz'
  return (
    <div className="pr-section" style={team ? makeStyle(team.color) : undefined}>
      <div className="pr-hand">{team?.name ?? 'Une équipe'} a la main</div>
      {isCountdown ? (
        <div className="pr-row">
          <BigButton tone="good" onClick={() => send({ type: 'judge', choice: 'correct' })}>✓ Correct ({state.countdown.points} pts)</BigButton>
          <BigButton tone="bad" onClick={() => send({ type: 'reject' })}>✗ Faux, reprendre</BigButton>
        </div>
      ) : (
        <>
          <div className="pr-label">Quelle réponse donnent-ils ?</div>
          <JudgeChoices question={state.question} send={send} />
        </>
      )}
    </div>
  )
}

function nextLabel(state) {
  if (state.isLastQuestion && state.isLastRound) return '🏆 Voir les résultats'
  return state.isLastQuestion ? '→ Round suivant' : '→ Question suivante'
}

function RevealPanel({ state, send }) {
  const team = state.teams.find(t => t.id === state.buzzedTeamId)
  const verdict = !state.result ? 'Personne n’a répondu'
    : state.result.correct ? `✓ ${team?.name ?? ''} +${state.result.points}` : `✗ ${team?.name ?? ''} a raté`
  return (
    <div className="pr-section">
      <div className={`pr-verdict ${state.result?.correct ? 'is-good' : 'is-bad'}`}>{verdict}</div>
      {state.question.hasTrailer && <button className="pr-btn" onClick={() => send({ type: 'trailer' })}>🎞 Lancer la bande-annonce</button>}
      <BigButton onClick={() => send({ type: 'advance' })}>{nextLabel(state)}</BigButton>
    </div>
  )
}

function QuestionScreen({ state, send }) {
  const { questionPhase } = state
  return (
    <>
      <QuestionCard state={state} />
      {questionPhase === 'idle' && <BigButton onClick={() => send({ type: 'startQuestion' })}>▶ Lancer la question</BigButton>}
      {questionPhase !== 'idle' && <MediaControls state={state} send={send} />}
      {questionPhase === 'playing' && state.countdown?.points > 0 && (
        <div className="pr-points">{state.countdown.points} pts</div>
      )}
      {questionPhase === 'playing' && state.countdown?.points <= 0 && (
        <BigButton onClick={() => send({ type: 'reveal' })}>Temps écoulé : révéler</BigButton>
      )}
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
  if (state.roundsCount === 0) {
    return <p className="pr-muted">Aucune partie chargée. Ouvrez ou chargez une partie sur l’ordinateur.</p>
  }
  return (
    <div className="pr-section">
      <p className="pr-muted">{state.roundsCount} round{state.roundsCount > 1 ? 's' : ''} prêt{state.roundsCount > 1 ? 's' : ''}. {state.teams.length} équipe{state.teams.length > 1 ? 's' : ''}.</p>
      {!state.canLaunch && <p className="pr-muted">Il faut au moins une équipe, et une question dans chaque round.</p>}
      <BigButton onClick={() => send({ type: 'launch' })} disabled={!state.canLaunch}>🚀 Lancer le jeu</BigButton>
    </div>
  )
}

// What the presenter can do right now, following the laptop's game.
export default function PresenterGame({ state, send }) {
  if (state.gamePhase === 'lobby') return <LobbyScreen state={state} send={send} />
  if (state.gamePhase === 'drinkintro') {
    return (
      <div className="pr-section">
        <div className="pr-title">🍺 Mode boisson</div>
        <p className="pr-muted">L’explication des règles est à l’écran.</p>
        <BigButton onClick={() => send({ type: 'startDrinkIntro' })}>▶ C’est parti</BigButton>
      </div>
    )
  }
  if (state.gamePhase === 'intro' && state.round) {
    return (
      <div className="pr-section">
        <div className="pr-kicker">Round {state.round.number}</div>
        <div className="pr-title">{state.round.name}</div>
        {state.round.intro && <p className="pr-text">{state.round.intro}</p>}
        <BigButton onClick={() => send({ type: 'startRound' })}>▶ Commencer le round</BigButton>
      </div>
    )
  }
  if (state.gamePhase === 'question' && state.question) return <QuestionScreen state={state} send={send} />
  if (state.gamePhase === 'end') {
    return (
      <div className="pr-section">
        <div className="pr-title">Fin du jeu</div>
        <Ranking state={state} />
        <BigButton tone="ghost" onClick={() => { if (window.confirm('Recommencer une nouvelle partie ?')) send({ type: 'reset' }) }}>🔁 Nouvelle partie</BigButton>
      </div>
    )
  }
  return <p className="pr-muted">…</p>
}
