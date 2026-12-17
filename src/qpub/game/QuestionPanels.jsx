// Panels shared by every kind of question: options, buzzers, result.

import { makeStyle, pointsToDrinks } from '../utils'
import { expectedAnswer, isOpenRound } from '../open-question'
import { useLang } from '../i18n/lang'

export const OPT_LETTERS = ['A', 'B', 'C', 'D', 'E', 'F']
export const OPT_COLORS  = ['#FFE600', '#00FFCC', '#FF0066', '#FF6B00', '#A855F7', '#00BFFF']

// ── Options grid (display only) ──────────────────────────────────────
export function OptionsGrid({ options, correctIdx = null, selectedIdx = null }) {
  return (
    <div className="options-grid">
      {options.map((opt, i) => {
        const isCorrect  = correctIdx !== null && i === correctIdx
        const isSelected = selectedIdx !== null && i === selectedIdx
        const isWrong    = isSelected && !isCorrect
        const isDimmed   = correctIdx !== null && !isCorrect && !isSelected
        return (
          <div
            key={i}
            className={`opt-card ${isCorrect ? 'opt-correct' : ''} ${isWrong ? 'opt-wrong' : ''} ${isDimmed ? 'opt-dimmed' : ''}`}
            style={makeStyle(OPT_COLORS[i % OPT_COLORS.length])}
          >
            <span className="opt-letter">{isCorrect ? '✓' : isWrong ? '✗' : OPT_LETTERS[i]}</span>
            <span className="opt-text">{opt || '…'}</span>
          </div>
        )
      })}
    </div>
  )
}

function drinkTitle(n, t) {
  return t(n === 1 ? 'À boire ! — {n} gorgée chacun' : 'À boire ! — {n} gorgées chacun', { n })
}

// ── Buzz panel ───────────────────────────────────────────────────────
export function BuzzPanel({ teams, buzzedTeamId, questionPhase, onBuzz, onSkip }) {
  const { t } = useLang()
  return (
    <div className="buzz-area">
      <div className="buzz-label">{t('BUZZER !')}</div>
      <div className="buzz-buttons">
        {teams.map(team => {
          const isBuzzed  = buzzedTeamId === team.id
          const disabled  = questionPhase !== 'playing'
          return (
            <button
              key={team.id}
              className={`buzz-btn ${isBuzzed ? 'buzzed' : ''}`}
              style={makeStyle(team.color)}
              disabled={disabled}
              onClick={() => onBuzz(team.id)}
            >
              <span className="buzz-name">{team.name}</span>
              {isBuzzed && <span className="buzz-indicator">{t('BUZZÉ !')}</span>}
            </button>
          )
        })}
      </div>
      <button className="reveal-link" onClick={onSkip}>{t('Révéler sans buzz')}</button>
    </div>
  )
}

// ── Result reveal ────────────────────────────────────────────────────
export function ResultReveal({ teams, round, question, questionResult, buzzedTeamId, drinkingMode, drinkRatios, onAdvance, isLastQuestion, isLastRound }) {
  const { t } = useLang()
  const isMC        = round.type === 'synopsis-mc' || round.type === 'clip-mc'
  const buzzerTeam  = teams.find(t => t.id === buzzedTeamId)
  const drinkers    = questionResult?.drinkers ? teams.filter(t => questionResult.drinkers.includes(t.id)) : []
  const titleAnswer = isOpenRound(round) ? expectedAnswer(question) : ''
  const correctLabel = !isMC && !isOpenRound(round) && question?.answer ? (question.answer === 'a' ? round.answerLabels.a : round.answerLabels.b) : null
  // "Distribute" only actually applies when the winner is the one handing
  // drinks out — a wrong/no-buzz answer falls back to the normal "these
  // team(s) drink" treatment, same as the default "losers" mode.
  const isDistributing = questionResult?.correct && question?.drinkMode === 'distribute'

  const nextLabel = isLastQuestion && isLastRound ? t('🏆 Voir les résultats')
                  : isLastQuestion ? t('→ Round suivant')
                  : t('→ Question suivante')

  return (
    <div className="result-area">
      {questionResult !== null ? (
        <div className={`verdict ${questionResult.correct ? 'correct' : 'wrong'}`}>
          {questionResult.correct ? t('✓ CORRECT !') : t('✗ RATÉ !')}
        </div>
      ) : (
        <div className="verdict nobuzz">{t('Personne n\'a répondu')}</div>
      )}

      {buzzerTeam && questionResult?.correct && (
        <div className="pts-line" style={makeStyle(buzzerTeam.color)}>
          <strong>{buzzerTeam.name}</strong> +{questionResult.points} pt{questionResult.points !== 1 ? 's' : ''}
        </div>
      )}

      {correctLabel && (
        <div className="answer-reveal">
          {t('Réponse :')} <span className={`answer-badge ${question.answer}`}>{correctLabel}</span>
        </div>
      )}

      {titleAnswer && (
        <div className="answer-reveal">
          {t('Réponse :')} <span className="answer-badge a">{titleAnswer}</span>
        </div>
      )}

      {isMC && (
        <div className="answer-reveal">
          {t('Réponse :')} <span className="answer-badge a">{OPT_LETTERS[question.correctIdx]} · {question.options[question.correctIdx] || '…'}</span>
        </div>
      )}

      {drinkingMode && isDistributing && (
        <div className="drink-block">
          <div className="drink-title">🍺 {t('À répartir !')}</div>
          <div className="distribute-line">
            <strong style={buzzerTeam?.color ? { color: buzzerTeam.color } : undefined}>{buzzerTeam?.name}</strong>
            {' '}{t(questionResult.points === 1 ? 'répartit {n} gorgée entre les autres équipes !' : 'répartit {n} gorgées entre les autres équipes !', { n: questionResult.points })}
          </div>
        </div>
      )}

      {drinkingMode && !isDistributing && drinkers.length > 0 && questionResult && (
        <div className="drink-block">
          <div className="drink-title">
            🍺 {drinkTitle(pointsToDrinks(questionResult.points, drinkRatios?.[round.type]), t)}
          </div>
          <div className="drink-chips">
            {drinkers.map(t => (
              <div key={t.id} className="drink-chip" style={makeStyle(t.color)}>{t.name}</div>
            ))}
          </div>
        </div>
      )}

      <button className="next-btn" onClick={onAdvance}>{nextLabel}</button>
    </div>
  )
}
