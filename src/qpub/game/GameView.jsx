import { useEffect, useRef, useState } from 'react'
import CountdownQ from './CountdownQ'
import VideoBox from './VideoBox'
import AnswerMedia from './AnswerMedia'
import { readFilm } from '../film'
import SplitPane from './SplitPane'
import StageFrame from './StageFrame'
import { makeStyle, DEFAULT_LAYOUT, DEFAULT_DRINK_RATIO, pointsToDrinks, awardedPoints } from '../utils'
import './GameView.css'
import { useLang } from '../i18n/lang'

const OPT_LETTERS = ['A', 'B', 'C', 'D', 'E', 'F']
const OPT_COLORS  = ['#FFE600', '#00FFCC', '#FF0066', '#FF6B00', '#A855F7', '#00BFFF']

// ── Options grid (display only) ──────────────────────────────────────
function OptionsGrid({ options, correctIdx = null, selectedIdx = null }) {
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

// ── MC judge panel ───────────────────────────────────────────────────
function MCJudgePanel({ question, buzzedTeam, teams, onJudge }) {
  const { t } = useLang()
  return (
    <div className="judge-area">
      <div className="judge-who">
        <span className="judge-who-name" style={{ color: buzzedTeam?.color }}>{buzzedTeam?.name}</span>
        {' '}{t('a buzzé — quelle réponse ?')}
      </div>
      <div className="mc-judge-grid">
        {question.options.map((opt, i) => {
          const isCorrect = i === question.correctIdx
          return (
            <button
              key={i}
              className={`mc-judge-btn ${isCorrect ? 'mc-judge-correct' : ''}`}
              style={makeStyle(OPT_COLORS[i % OPT_COLORS.length])}
              onClick={() => onJudge(isCorrect, isCorrect ? awardedPoints(question, teams) : 0, i)}
            >
              <span className="mc-judge-letter">{OPT_LETTERS[i]}</span>
              <span className="mc-judge-text">{opt || '…'}</span>
              {isCorrect && <span className="mc-judge-hint">✓ {t('correct')}</span>}
            </button>
          )
        })}
      </div>
    </div>
  )
}

// ── Scoreboard ───────────────────────────────────────────────────────
function Scoreboard({ teams, scores, roundIdx, totalRounds, gamePhase }) {
  const { t } = useLang()
  const sorted = [...teams].sort((a, b) => (scores[b.id] || 0) - (scores[a.id] || 0))
  return (
    <div className="scoreboard">
      <div className="sb-teams">
        {sorted.map((t, rank) => (
          <div key={t.id} className="sb-team" style={makeStyle(t.color)}>
            <span className="sb-rank">#{rank + 1}</span>
            <span className="sb-name">{t.name}</span>
            <span className="sb-pts">{scores[t.id] || 0}</span>
          </div>
        ))}
      </div>
      <div className="sb-meta">
        {gamePhase === 'end'
          ? <span className="sb-end-label">{t('FIN DU JEU')}</span>
          : <span className="sb-round-label">
              Round <strong>{Math.min(roundIdx + 1, totalRounds)}</strong> / {totalRounds}
            </span>
        }
      </div>
    </div>
  )
}

// One line summarizing how drinks work for this round, for the round-intro
// reminder. Questions can mix drink modes within a round, so this only
// gives a precise number when every question agrees — otherwise a generic
// "watch the screen" reminder, which is honest rather than misleading.
function describeDrinkRule(round, drinkRatios, t) {
  if (round.type === 'countdown') {
    return t('Les perdants boivent — le compteur de points affiché EST le nombre de gorgées.')
  }
  const qs = round.questions ?? []
  if (qs.length === 0) return null
  const modes = new Set(qs.map(q => q.drinkMode === 'distribute' ? (q.distributeToAll ? 'distribute-all' : `distribute-${q.points}`) : 'losers'))
  if (modes.size > 1) {
    return t('Le mode boisson change selon les questions — suivez les indications à l\'écran.')
  }
  const [mode] = modes
  if (mode === 'losers') {
    const ratio = drinkRatios?.[round.type] ?? DEFAULT_DRINK_RATIO
    return t('Les perdants boivent — 1 gorgée toutes les {ratio} points.', { ratio })
  }
  if (mode === 'distribute-all') {
    return t('L\'équipe qui trouve répartit 1 gorgée à chaque autre équipe.')
  }
  const n = qs[0].points ?? 0
  return t(n === 1 ? 'L\'équipe qui trouve répartit {n} gorgée entre les autres équipes.' : 'L\'équipe qui trouve répartit {n} gorgées entre les autres équipes.', { n })
}

function drinkTitle(n, t) {
  return t(n === 1 ? 'À boire ! — {n} gorgée chacun' : 'À boire ! — {n} gorgées chacun', { n })
}

const DRINK_INTRO = `Deux façons de boire pendant la partie, selon la question :

— Les perdants boivent : l'équipe qui rate (ou ne buzze pas) boit, et les autres équipes boivent aussi si elles n'ont pas trouvé.
— Répartition : l'équipe qui trouve distribue elle-même les gorgées aux autres équipes, comme elle l'entend — le site ne gère pas qui boit combien, seulement les points.

Avant chaque round, un rappel indiquera comment ça se passe pour ce round-là.`

// ── Round intro ──────────────────────────────────────────────────────
export function RoundIntro({ round, roundIdx, onStart, drinkingMode, drinkRatios }) {
  const { t } = useLang()
  const drinkRule = drinkingMode ? describeDrinkRule(round, drinkRatios, t) : null
  return (
    <div className="round-intro">
      <div className="ri-label">Round {roundIdx + 1}</div>
      <div className="ri-name">{round.name}</div>
      {round.intro && <div className="ri-text">{round.intro}</div>}
      {drinkRule && (
        <div className="ri-drink-rule">🍺 {drinkRule}</div>
      )}
      <button className="ri-start-btn" onClick={onStart}>{t('▶ Commencer le round')}</button>
    </div>
  )
}

// ── Global drink-mode explainer (shown once, at launch) ───────────────
function DrinkModeIntro({ onStart }) {
  const { t } = useLang()
  return (
    <div className="round-intro">
      <div className="ri-label">{t('Mode boisson activé')}</div>
      <div className="ri-name">🍺 {t('Santé !')}</div>
      <div className="ri-text">
        {t(DRINK_INTRO)}
      </div>
      <button className="ri-start-btn" onClick={onStart}>{t('▶ C\'est parti')}</button>
    </div>
  )
}

// ── Buzz panel ───────────────────────────────────────────────────────
function BuzzPanel({ teams, buzzedTeamId, questionPhase, onBuzz, onSkip }) {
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

// ── A/B judge panel ───────────────────────────────────────────────────
function ABJudgePanel({ question, round, buzzedTeam, teams, onJudge }) {
  const { t } = useLang()
  const labelA = round.answerLabels?.a || 'A'
  const labelB = round.answerLabels?.b || 'B'
  const isDuel = round.type === 'trailer-duel'
  const select = (choice) => {
    const correct = choice === question.answer
    onJudge(correct, correct ? awardedPoints(question, teams) : 0)
  }
  return (
    <div className="judge-area">
      <div className="judge-who" style={buzzedTeam?.color ? makeStyle(buzzedTeam.color) : {}}>
        <span className="judge-who-name">{buzzedTeam?.name}</span>
        {isDuel
          ? <> {t('a buzzé — laquelle ont-ils désignée comme la')} <strong className="judge-emphasis">{t('VRAIE')}</strong> {t('bande-annonce ?')}</>
          : <> {t('a buzzé — quelle réponse ?')}</>}
      </div>
      <div className="ab-judge-grid">
        <button className="ab-judge-btn ab-a" onClick={() => select('a')}>
          <span className="ab-judge-letter">A</span>
          <span className="ab-judge-text">{labelA}</span>
        </button>
        <button className="ab-judge-btn ab-b" onClick={() => select('b')}>
          <span className="ab-judge-letter">B</span>
          <span className="ab-judge-text">{labelB}</span>
        </button>
      </div>
    </div>
  )
}

// ── Result reveal ────────────────────────────────────────────────────
function ResultReveal({ teams, round, question, questionResult, buzzedTeamId, drinkingMode, drinkRatios, onAdvance, isLastQuestion, isLastRound }) {
  const { t } = useLang()
  const isMC        = round.type === 'synopsis-mc' || round.type === 'clip-mc'
  const buzzerTeam  = teams.find(t => t.id === buzzedTeamId)
  const drinkers    = questionResult?.drinkers ? teams.filter(t => questionResult.drinkers.includes(t.id)) : []
  const correctLabel = !isMC && question?.answer ? (question.answer === 'a' ? round.answerLabels.a : round.answerLabels.b) : null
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

// ── Synopsis card (shared) ───────────────────────────────────────────
function SynopsisCard({ question, showPoster }) {
  const { t } = useLang()
  const [landscape, setLandscape] = useState(false)
  return (
    <div className={`synopsis-card ${landscape ? 'synopsis-card--landscape' : ''}`}>
      {showPoster && question.posterUrl && (
        <img
          className="synopsis-poster"
          src={question.posterUrl}
          alt={t('affiche')}
          onLoad={e => setLandscape(e.target.naturalWidth > e.target.naturalHeight)}
        />
      )}
      <div className="synopsis-text">{question.text || <em style={{ color: 'var(--muted)' }}>{t('— Aucun texte —')}</em>}</div>
    </div>
  )
}

// ── Synopsis question ────────────────────────────────────────────────
export function SynopsisQ({ question, round, questionPhase, questionResult, buzzedTeamId, teams, drinkingMode, drinkRatios, isLastQuestion, isLastRound, onStart, onBuzz, onJudge, onSkip, onAdvance, layout = DEFAULT_LAYOUT }) {
  const { t } = useLang()
  const buzzedTeam = teams.find(t => t.id === buzzedTeamId)
  return (
    <StageFrame widthPct={layout.widthPct ?? 100} editable={layout.editable} onResize={layout.onResizeWidth} className="question-stage">
      <div className={`round-type-badge rtb-synopsis`}>📄 Synopsis</div>

      <SplitPane
        orientation={layout.orientation} splitPct={layout.splitPct}
        editable={layout.editable} onResize={layout.onResize}
        media={questionPhase !== 'idle' && (
          <AnswerMedia question={question} isRevealed={questionPhase === 'revealing'}>
            <SynopsisCard question={question} showPoster={questionPhase === 'revealing'} />
          </AnswerMedia>
        )}
        controls={<>
          {questionPhase === 'idle' && (
            <button className="q-start-btn synopsis" onClick={onStart}>{t('▶ Lancer la question')}</button>
          )}
          {questionPhase === 'playing' && (
            <BuzzPanel teams={teams} buzzedTeamId={buzzedTeamId} questionPhase={questionPhase} onBuzz={onBuzz} onSkip={onSkip} />
          )}
          {questionPhase === 'buzzed' && buzzedTeam && (
            <ABJudgePanel question={question} round={round} buzzedTeam={buzzedTeam} teams={teams} onJudge={onJudge} />
          )}
          {questionPhase === 'revealing' && (
            <ResultReveal teams={teams} round={round} question={question} questionResult={questionResult}
              buzzedTeamId={buzzedTeamId} drinkingMode={drinkingMode} drinkRatios={drinkRatios}
              onAdvance={onAdvance} isLastQuestion={isLastQuestion} isLastRound={isLastRound} />
          )}
        </>}
      />
    </StageFrame>
  )
}

// ── Clip question ────────────────────────────────────────────────────
export function ClipQ({ question, round, questionPhase, questionResult, buzzedTeamId, teams, drinkingMode, drinkRatios, isLastQuestion, isLastRound, onStart, onBuzz, onJudge, onSkip, onAdvance, layout = DEFAULT_LAYOUT }) {
  const { t } = useLang()
  const buzzedTeam = teams.find(t => t.id === buzzedTeamId)
  return (
    <StageFrame widthPct={layout.widthPct ?? 100} editable={layout.editable} onResize={layout.onResizeWidth} className="question-stage">
      <div className="round-type-badge rtb-clip">🎬 Clip</div>

      <SplitPane
        orientation={layout.orientation} splitPct={layout.splitPct}
        editable={layout.editable} onResize={layout.onResize}
        media={questionPhase !== 'idle' && (
          <AnswerMedia question={question} isRevealed={questionPhase === 'revealing'}>
            <VideoBox link={question.link} fileUrl={question.fileUrl} emptyText={t('Aucune vidéo chargée')} />
          </AnswerMedia>
        )}
        controls={<>
          {questionPhase === 'idle' && (
            <button className="q-start-btn clip" onClick={onStart}>{t('▶ Lancer la question')}</button>
          )}
          {questionPhase === 'playing' && (
            <BuzzPanel teams={teams} buzzedTeamId={buzzedTeamId} questionPhase={questionPhase} onBuzz={onBuzz} onSkip={onSkip} />
          )}
          {questionPhase === 'buzzed' && buzzedTeam && (
            <ABJudgePanel question={question} round={round} buzzedTeam={buzzedTeam} teams={teams} onJudge={onJudge} />
          )}
          {questionPhase === 'revealing' && (
            <ResultReveal teams={teams} round={round} question={question} questionResult={questionResult}
              buzzedTeamId={buzzedTeamId} drinkingMode={drinkingMode} drinkRatios={drinkRatios}
              onAdvance={onAdvance} isLastQuestion={isLastQuestion} isLastRound={isLastRound} />
          )}
        </>}
      />
    </StageFrame>
  )
}

// ── Trailer duel player (replayable, either trailer, any time) ────────
// shown ('a' | 'b' | null) lives in the game state so the presenter's
// phone can pick a trailer too.
function DuelPlayer({ a, b, shown, onShow }) {
  const { t } = useLang()
  const setShown = onShow
  const videoRef = useRef(null)
  // Picking a trailer plays it straight away (it is already loaded).
  useEffect(() => {
    if (shown) videoRef.current?.play()
  }, [shown])
  const hasA = !!(a.link || a.fileUrl)
  const hasB = !!(b.link || b.fileUrl)
  const active = shown === 'a' ? a : shown === 'b' ? b : null

  return (
    <div className="duel-player">
      <div className="duel-picker">
        <button className={`duel-pick-btn ${shown === 'a' ? 'active' : ''}`}
          disabled={!hasA} onClick={() => setShown('a')}>▶ {t('Bande-annonce #{n}', { n: 1 })}</button>
        <button className={`duel-pick-btn ${shown === 'b' ? 'active' : ''}`}
          disabled={!hasB} onClick={() => setShown('b')}>▶ {t('Bande-annonce #{n}', { n: 2 })}</button>
      </div>
      {active ? (
        <VideoBox key={shown} ref={videoRef} link={active.link} fileUrl={active.fileUrl} />
      ) : (
        <div className="video-box-empty">{t('Choisissez une bande-annonce à lancer')}</div>
      )}
    </div>
  )
}

// ── Trailer duel question ──────────────────────────────────────────────
export function DuelQ({ duelShown, onShowDuel, question, round, questionPhase, questionResult, buzzedTeamId, teams, drinkingMode, drinkRatios, isLastQuestion, isLastRound, onStart, onBuzz, onJudge, onSkip, onAdvance, layout = DEFAULT_LAYOUT }) {
  const { t } = useLang()
  const buzzedTeam = teams.find(t => t.id === buzzedTeamId)
  return (
    <StageFrame widthPct={layout.widthPct ?? 100} editable={layout.editable} onResize={layout.onResizeWidth} className="question-stage">
      <div className="round-type-badge rtb-trailer-duel">⚔ {t('Duel bandes-annonces')}</div>

      <SplitPane
        orientation={layout.orientation} splitPct={layout.splitPct}
        editable={layout.editable} onResize={layout.onResize}
        media={questionPhase !== 'idle' && (
          <AnswerMedia question={question} isRevealed={questionPhase === 'revealing'}>
            <DuelPlayer
              a={{ link: question.linkA, fileUrl: question.fileUrlA }}
              b={{ link: question.linkB, fileUrl: question.fileUrlB }}
              shown={duelShown} onShow={onShowDuel}
            />
          </AnswerMedia>
        )}
        controls={<>
          {questionPhase === 'idle' && (
            <button className="q-start-btn trailer-duel" onClick={onStart}>{t('▶ Lancer la question')}</button>
          )}
          {questionPhase === 'playing' && (
            <BuzzPanel teams={teams} buzzedTeamId={buzzedTeamId} questionPhase={questionPhase} onBuzz={onBuzz} onSkip={onSkip} />
          )}
          {questionPhase === 'buzzed' && buzzedTeam && (
            <ABJudgePanel question={question} round={round} buzzedTeam={buzzedTeam} teams={teams} onJudge={onJudge} />
          )}
          {questionPhase === 'revealing' && (
            <ResultReveal teams={teams} round={round} question={question} questionResult={questionResult}
              buzzedTeamId={buzzedTeamId} drinkingMode={drinkingMode} drinkRatios={drinkRatios}
              onAdvance={onAdvance} isLastQuestion={isLastQuestion} isLastRound={isLastRound} />
          )}
        </>}
      />
    </StageFrame>
  )
}

// ── Synopsis MC question ─────────────────────────────────────────────
export function SynopsisMCQ({ question, round, questionPhase, questionResult, buzzedTeamId, teams, drinkingMode, drinkRatios, isLastQuestion, isLastRound, onStart, onBuzz, onJudge, onSkip, onAdvance, layout = DEFAULT_LAYOUT }) {
  const { t } = useLang()
  const buzzedTeam = teams.find(t => t.id === buzzedTeamId)
  const revealing  = questionPhase === 'revealing'
  return (
    <StageFrame widthPct={layout.widthPct ?? 100} editable={layout.editable} onResize={layout.onResizeWidth} className="question-stage">
      <div className="round-type-badge rtb-synopsis-mc">📋 {t('QCM Synopsis')}</div>

      <SplitPane
        orientation={layout.orientation} splitPct={layout.splitPct}
        editable={layout.editable} onResize={layout.onResize}
        media={questionPhase !== 'idle' && <AnswerMedia question={question} isRevealed={revealing}>
          <SynopsisCard question={question} showPoster={revealing} />
          {/* The film's card takes the options' place: both don't fit. */}
          {!(revealing && readFilm(question)) && (
            <OptionsGrid
              options={question.options}
              correctIdx={revealing ? question.correctIdx : null}
              selectedIdx={revealing ? (questionResult?.selectedOptionIdx ?? null) : null}
            />
          )}
        </AnswerMedia>}
        controls={<>
          {questionPhase === 'idle' && (
            <button className="q-start-btn synopsis" onClick={onStart}>{t('▶ Lancer la question')}</button>
          )}
          {questionPhase === 'playing' && (
            <BuzzPanel teams={teams} buzzedTeamId={buzzedTeamId} questionPhase={questionPhase} onBuzz={onBuzz} onSkip={onSkip} />
          )}
          {questionPhase === 'buzzed' && buzzedTeam && (
            <MCJudgePanel question={question} buzzedTeam={buzzedTeam} teams={teams} onJudge={onJudge} />
          )}
          {revealing && (
            <ResultReveal teams={teams} round={round} question={question} questionResult={questionResult}
              buzzedTeamId={buzzedTeamId} drinkingMode={drinkingMode} drinkRatios={drinkRatios}
              onAdvance={onAdvance} isLastQuestion={isLastQuestion} isLastRound={isLastRound} />
          )}
        </>}
      />
    </StageFrame>
  )
}

// ── Clip MC question ─────────────────────────────────────────────────
export function ClipMCQ({ question, round, questionPhase, questionResult, buzzedTeamId, teams, drinkingMode, drinkRatios, isLastQuestion, isLastRound, onStart, onBuzz, onJudge, onSkip, onAdvance, layout = DEFAULT_LAYOUT }) {
  const { t } = useLang()
  const buzzedTeam = teams.find(t => t.id === buzzedTeamId)
  const revealing  = questionPhase === 'revealing'
  return (
    <StageFrame widthPct={layout.widthPct ?? 100} editable={layout.editable} onResize={layout.onResizeWidth} className="question-stage">
      <div className="round-type-badge rtb-clip-mc">🎬 {t('QCM Clip')}</div>

      <SplitPane
        orientation={layout.orientation} splitPct={layout.splitPct}
        editable={layout.editable} onResize={layout.onResize}
        media={questionPhase !== 'idle' && <AnswerMedia question={question} isRevealed={revealing}>
          <VideoBox link={question.link} fileUrl={question.fileUrl} emptyText={t('Aucune vidéo chargée')} />
          {/* The film's card takes the options' place: both don't fit. */}
          {!(revealing && readFilm(question)) && (
            <OptionsGrid
              options={question.options}
              correctIdx={revealing ? question.correctIdx : null}
              selectedIdx={revealing ? (questionResult?.selectedOptionIdx ?? null) : null}
            />
          )}
        </AnswerMedia>}
        controls={<>
          {questionPhase === 'idle' && (
            <button className="q-start-btn clip" onClick={onStart}>{t('▶ Lancer la question')}</button>
          )}
          {questionPhase === 'playing' && (
            <BuzzPanel teams={teams} buzzedTeamId={buzzedTeamId} questionPhase={questionPhase} onBuzz={onBuzz} onSkip={onSkip} />
          )}
          {questionPhase === 'buzzed' && buzzedTeam && (
            <MCJudgePanel question={question} buzzedTeam={buzzedTeam} teams={teams} onJudge={onJudge} />
          )}
          {revealing && (
            <ResultReveal teams={teams} round={round} question={question} questionResult={questionResult}
              buzzedTeamId={buzzedTeamId} drinkingMode={drinkingMode} drinkRatios={drinkRatios}
              onAdvance={onAdvance} isLastQuestion={isLastQuestion} isLastRound={isLastRound} />
          )}
        </>}
      />
    </StageFrame>
  )
}

// ── End screen ───────────────────────────────────────────────────────
export function EndScreen({ teams, scores, onReset }) {
  const { t } = useLang()
  const sorted = [...teams].sort((a, b) => (scores[b.id] || 0) - (scores[a.id] || 0))
  const podium = sorted.slice(0, 3)
  const rest   = sorted.slice(3)
  const medals = ['🥇', '🥈', '🥉']
  const barH   = [130, 90, 56]

  return (
    <div className="end-screen">
      <div className="end-title">
        <span className="end-title-main">{t('FIN DU JEU')}</span>
        <span className="end-title-sub">Question pour une Boisson</span>
      </div>

      <div className="podium-wrap">
        {[1, 0, 2].map(rank => {
          const team = podium[rank]
          if (!team) return <div key={rank} className="podium-slot empty" />
          return (
            <div key={team.id} className={`podium-slot rank-${rank}`} style={makeStyle(team.color)}>
              <div className="podium-medal">{medals[rank]}</div>
              <div className="podium-name">{team.name}</div>
              <div className="podium-score">{scores[team.id] || 0}</div>
              <div className="podium-bar" style={{ height: barH[rank] }} />
            </div>
          )
        })}
      </div>

      {rest.length > 0 && (
        <div className="rest-list">
          <div className="rest-title">{t('Classement complet')}</div>
          {rest.map((t, i) => (
            <div key={t.id} className="rest-row" style={makeStyle(t.color)}>
              <span className="rest-rank">{i + 4}</span>
              <span className="rest-name">{t.name}</span>
              <span className="rest-score">{scores[t.id] || 0} pts</span>
            </div>
          ))}
        </div>
      )}

      <button className="reset-btn" onClick={onReset}>{t('🔁 Nouvelle partie')}</button>
    </div>
  )
}

// ── GameView ─────────────────────────────────────────────────────────
export default function GameView({
  teams, rounds, scores, drinkingMode, drinkRatios, layouts,
  roundIdx, questionIdx, gamePhase, questionPhase,
  buzzedTeamId, questionResult,
  cdRunning, cdFrozen, cdCurrentPoints, onSetCdCurrentPoints,
  duelShown, onShowDuel,
  onStartFromDrinkIntro, onStartRoundFromIntro, onStartQuestion,
  onBuzz, onJudge, onSkipToReveal, onRejectBuzz, onStartCountdown,
  onAdvance, onReset,
}) {
  const currentRound    = rounds[roundIdx]
  const currentQuestion = currentRound?.questions[questionIdx]
  const isLastQuestion  = questionIdx >= (currentRound?.questions.length ?? 1) - 1
  const isLastRound     = roundIdx >= rounds.length - 1
  const layout = (currentRound && layouts?.[currentRound.type]) || DEFAULT_LAYOUT

  const commonQProps = {
    round: currentRound,
    question: currentQuestion,
    questionPhase, questionResult, buzzedTeamId,
    teams, drinkingMode, drinkRatios, layout,
    isLastQuestion, isLastRound,
    onStart: onStartQuestion,
    onBuzz, onJudge,
    onSkip: onSkipToReveal,
    onAdvance,
  }

  return (
    <div className="game-view">
      <Scoreboard
        teams={teams} scores={scores}
        roundIdx={roundIdx} totalRounds={rounds.length}
        gamePhase={gamePhase}
      />

      {gamePhase !== 'end' && (
        <div className="round-pips">
          {rounds.map((r, i) => (
            <div key={r.id}
              className={`pip ${i < roundIdx ? 'done' : i === roundIdx ? 'active' : ''}`}
              title={r.name}
            />
          ))}
        </div>
      )}

      <div className="game-content">
        {gamePhase === 'drinkintro' && (
          <DrinkModeIntro onStart={onStartFromDrinkIntro} />
        )}

        {gamePhase === 'intro' && currentRound && (
          <RoundIntro
            round={currentRound} roundIdx={roundIdx} onStart={onStartRoundFromIntro}
            drinkingMode={drinkingMode} drinkRatios={drinkRatios}
          />
        )}

        {gamePhase === 'question' && currentRound?.type === 'synopsis' && (
          <SynopsisQ {...commonQProps} />
        )}

        {gamePhase === 'question' && currentRound?.type === 'clip' && (
          <ClipQ {...commonQProps} />
        )}

        {gamePhase === 'question' && currentRound?.type === 'synopsis-mc' && (
          <SynopsisMCQ {...commonQProps} />
        )}

        {gamePhase === 'question' && currentRound?.type === 'clip-mc' && (
          <ClipMCQ {...commonQProps} />
        )}

        {gamePhase === 'question' && currentRound?.type === 'trailer-duel' && (
          <DuelQ {...commonQProps} duelShown={duelShown} onShowDuel={onShowDuel} />
        )}

        {gamePhase === 'question' && currentRound?.type === 'countdown' && (
          <CountdownQ
            {...commonQProps}
            cdRunning={cdRunning} cdFrozen={cdFrozen} cdCurrentPoints={cdCurrentPoints}
            onSetCdCurrentPoints={onSetCdCurrentPoints}
            onRejectBuzz={onRejectBuzz}
            onStartCountdown={onStartCountdown}
          />
        )}

        {gamePhase === 'end' && (
          <EndScreen teams={teams} scores={scores} onReset={onReset} />
        )}
      </div>
    </div>
  )
}
