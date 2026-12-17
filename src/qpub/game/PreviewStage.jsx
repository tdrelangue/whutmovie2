import { useReducer, useState } from 'react'
import { SynopsisQ, ClipQ, DuelQ, SynopsisMCQ, ClipMCQ } from './GameView'
import CountdownQ from './CountdownQ'
import OpenQ from './OpenQ'
import { gameReducer, initialGame } from './game-flow'
import { DEFAULT_LAYOUT } from '../utils'
import { translate } from '../i18n/lang'

export const PREVIEW_TEAMS = [
  { id: 'preview-a', name: 'A', color: '#FFE600' },
  { id: 'preview-b', name: 'B', color: '#FF0066' },
]

// Mirrors App.jsx's real question-phase state machine (start → buzz → judge
// → reveal), scoped locally so the admin can click through a question's
// actual live components — buzz buttons, judge buttons, next button, all
// real — without touching real game state, scores, or teams.
function usePreviewSim(question) {
  const [phase, setPhase] = useState('idle')
  const [buzzedTeamId, setBuzzedTeamId] = useState(null)
  const [questionResult, setQuestionResult] = useState(null)
  const [duelShown, setDuelShown] = useState(null)
  const [cdRunning, setCdRunning] = useState(false)
  const [cdFrozen, setCdFrozen] = useState(false)
  const [cdCurrentPoints, setCdCurrentPoints] = useState(question?.maxPoints ?? 5)

  const reset = () => {
    setPhase('idle'); setBuzzedTeamId(null); setQuestionResult(null); setDuelShown(null)
    setCdRunning(false); setCdFrozen(false)
    setCdCurrentPoints(question?.maxPoints ?? 5)
  }
  const start = () => {
    setPhase('playing'); setBuzzedTeamId(null); setQuestionResult(null)
    setCdCurrentPoints(question?.maxPoints ?? 5)
  }
  const startCountdown = () => setCdRunning(true)
  const buzz = (teamId) => {
    if (phase !== 'playing') return
    setBuzzedTeamId(teamId)
    setPhase('buzzed')
    setCdRunning(false)
    setCdFrozen(true)
  }
  const rejectBuzz = () => {
    setBuzzedTeamId(null); setPhase('playing')
    setCdFrozen(false); setCdRunning(true)
  }
  const judge = (correct, points, selectedOptionIdx) => {
    const drinkers = correct
      ? PREVIEW_TEAMS.filter(t => t.id !== buzzedTeamId).map(t => t.id)
      : buzzedTeamId ? [buzzedTeamId] : []
    setQuestionResult({ correct, points: points ?? 0, drinkers, selectedOptionIdx })
    setPhase('revealing')
    setCdRunning(false)
  }
  const skip = () => { setQuestionResult(null); setPhase('revealing'); setCdRunning(false) }

  return { phase, buzzedTeamId, questionResult, duelShown, setDuelShown, cdRunning, cdFrozen, cdCurrentPoints,
    setCdCurrentPoints, start, startCountdown, buzz, judge, skip, rejectBuzz, reset }
}

// Hints and wrong tries live in the real game rules: the preview plays a
// one-question game of its own with them.
function OpenPreview({ round, question, teams, ...props }) {
  const content = { rounds: [{ ...round, intro: '', questions: [question] }], teams, drinkingMode: false }
  const [game, dispatch] = useReducer(gameReducer, initialGame, (empty) => gameReducer(empty, { type: 'launch', ...content }))
  const run = (type, fields) => dispatch({ type, ...fields, ...content })
  return (
    <OpenQ
      {...props} round={round} question={question} teams={teams}
      questionPhase={game.questionPhase} questionResult={game.questionResult} buzzedTeamId={game.buzzedTeamId}
      hintsShown={game.hintsShown} misses={game.misses}
      onStart={() => run('startQuestion')} onBuzz={teamId => run('buzz', { teamId })}
      onJudge={(correct, points) => run('judge', { correct, points })} onSkip={() => run('reveal')}
      onShowHint={n => run('showHint', { n })} onTypedAnswer={text => run('typedAnswer', { text })}
      onAcceptMiss={id => run('acceptMiss', { id })} onAdvance={() => run('launch')}
    />
  )
}

/**
 * Renders the exact live component for one question type, driven by a
 * self-contained local simulation instead of real game state — used by both
 * the per-question "Aperçu" preview and the layout editor's live view.
 */
export default function PreviewStage({ type, round, question, layout = DEFAULT_LAYOUT, teams, drinkingMode }) {
  const sim = usePreviewSim(question)
  const activeTeams = teams?.length ? teams : PREVIEW_TEAMS

  const commonProps = {
    round, question, layout,
    questionPhase: sim.phase, questionResult: sim.questionResult, buzzedTeamId: sim.buzzedTeamId,
    teams: activeTeams, drinkingMode,
    isLastQuestion: true, isLastRound: true,
    onStart: sim.start, onBuzz: sim.buzz, onJudge: sim.judge, onSkip: sim.skip,
    onAdvance: sim.reset,
  }

  if (type === 'synopsis')     return <SynopsisQ {...commonProps} />
  if (type === 'clip')         return <ClipQ {...commonProps} />
  if (type === 'synopsis-mc')  return <SynopsisMCQ {...commonProps} />
  if (type === 'clip-mc')      return <ClipMCQ {...commonProps} />
  if (type === 'open') return <OpenPreview {...commonProps} />
  if (type === 'trailer-duel') return <DuelQ {...commonProps} duelShown={sim.duelShown} onShowDuel={sim.setDuelShown} />
  if (type === 'countdown') {
    return (
      <CountdownQ
        {...commonProps}
        cdRunning={sim.cdRunning} cdFrozen={sim.cdFrozen} cdCurrentPoints={sim.cdCurrentPoints}
        onSetCdCurrentPoints={sim.setCdCurrentPoints}
        onRejectBuzz={sim.rejectBuzz}
        onStartCountdown={sim.startCountdown}
      />
    )
  }
  return null
}

// Placeholder question/round used when previewing a type that has no real
// question yet (e.g. from the layout editor before any round of that type
// exists) — just enough shape for each component to render without crashing.
export function samplePlaceholder(type, lang) {
  const t = (text, vars) => translate(lang, text, vars)
  const round = {
    type,
    answerLabels: type === 'trailer-duel' ? { a: t('Bande-annonce #{n}', { n: 1 }), b: t('Bande-annonce #{n}', { n: 2 }) } : { a: t('Vrai film'), b: t('Parodie') },
  }
  const base = { id: 'preview', answer: 'a', points: 100, maxPoints: 5, duration: 30, hint: '' }
  if (type === 'synopsis' || type === 'synopsis-mc') {
    return { round, question: { ...base, text: t('Exemple de synopsis pour prévisualiser la mise en page…'), options: ['Option A', 'Option B', 'Option C', 'Option D'], correctIdx: 0 } }
  }
  if (type === 'open') {
    const hints = [{ word: 'Bellum', meaning: t('la guerre') }, { word: 'Stellaris', meaning: t('des étoiles') }]
    return { round, question: { ...base, text: 'Bellum Stellaris', prompt: t('Quel film, en latin ?'), hints, expected: 'Star Wars', alsoAccepted: '' } }
  }
  if (type === 'trailer-duel') {
    return { round, question: { ...base, linkA: '', linkB: '', fileUrlA: null, fileUrlB: null } }
  }
  return { round, question: { ...base, link: '', fileUrl: null, options: ['Option A', 'Option B', 'Option C', 'Option D'], correctIdx: 0 } }
}
