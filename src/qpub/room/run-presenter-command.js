// Runs one presenter command on the laptop, only when it fits the current
// moment of the game (the presenter's screen may be a step behind).
//
// game: the laptop's current state (teams, rounds, indexes, phases,
//   countdown values, media status, canLaunch).
// actions: the laptop's own handlers, the same ones its buttons call.

import { answerKind, MAX_TEAMS } from './protocol'
import { awardedPoints } from '../utils'
import { isOpenRound } from '../open-question'

const sameName = (a, b) => a.toLocaleLowerCase('fr') === b.toLocaleLowerCase('fr')

function runTeamCommand(cmd, game, actions) {
  const { teams } = game
  if (cmd.type === 'teamAdd') {
    if (teams.length < MAX_TEAMS && !teams.some(t => sameName(t.name, cmd.name))) actions.addTeam(cmd.name)
    return
  }
  const team = teams.find(t => t.id === cmd.teamId)
  if (!team) return
  if (cmd.type === 'teamRename' && !teams.some(t => t.id !== team.id && sameName(t.name, cmd.name))) {
    actions.updateTeam(team.id, { name: cmd.name })
  }
  if (cmd.type === 'teamRemove' && !game.gameActive) actions.removeTeam(team.id)
}

function judge(cmd, game, actions) {
  const round = game.rounds[game.roundIdx]
  const question = round?.questions[game.questionIdx]
  if (!question || game.questionPhase !== 'buzzed') return
  if (isOpenRound(round)) {
    if (cmd.choice === 'correct') actions.judgeAnswer(true, awardedPoints(question, game.teams))
    return
  }
  const kind = answerKind(round)
  if (kind === 'buzz') {
    if (cmd.choice === 'correct') actions.judgeAnswer(true, game.cdPoints)
    return
  }
  const isValid = kind === 'ab'
    ? cmd.choice === 'a' || cmd.choice === 'b'
    : Number.isInteger(cmd.choice) && cmd.choice >= 0 && cmd.choice < (question.options?.length ?? 0)
  if (!isValid) return
  const correct = kind === 'ab' ? cmd.choice === question.answer : cmd.choice === question.correctIdx
  const points = correct ? awardedPoints(question, game.teams) : 0
  actions.judgeAnswer(correct, points, kind === 'mc' ? cmd.choice : undefined)
}

// One button for the video: pause what plays, resume what was paused,
// otherwise start the question's video. On a countdown the video and the
// timer pause and resume together.
function toggleMedia(game, actions) {
  const isCountdown = game.rounds[game.roundIdx]?.type === 'countdown'
  if (isCountdown) {
    if (game.questionPhase === 'playing' && !game.cdFrozen && game.cdPoints > 0) actions.setCdRunning(!game.cdRunning)
    return
  }
  if (game.mediaStatus === 'playing') actions.media.pauseAll()
  else if (game.mediaStatus === 'paused') actions.media.resume()
  else actions.media.start('main')
}

const FLOW = {
  launch: (game, actions) => { if (!game.gameActive && game.canLaunch) actions.launchGame() },
  startDrinkIntro: (game, actions) => { if (game.gamePhase === 'drinkintro') actions.startFromDrinkIntro() },
  startRound: (game, actions) => { if (game.gamePhase === 'intro') actions.startRoundFromIntro() },
  startQuestion: (game, actions) => {
    if (game.gamePhase !== 'question' || game.questionPhase !== 'idle') return
    actions.startQuestion()
    if (game.rounds[game.roundIdx]?.type === 'countdown') actions.startCountdown()
  },
  reject: (game, actions) => {
    if (game.questionPhase !== 'buzzed') return
    const round = game.rounds[game.roundIdx]
    if (round?.type === 'countdown') actions.rejectBuzz()
    if (isOpenRound(round)) actions.judgeAnswer(false, 0)
  },
  reveal: (game, actions) => { if (game.questionPhase === 'playing') actions.skipToReveal() },
  advance: (game, actions) => { if (game.questionPhase === 'revealing') actions.advanceGame() },
  reset: (game, actions) => { if (game.gamePhase === 'end') actions.resetGame() },
  mediaToggle: toggleMedia,
  trailer: (game, actions) => { if (game.questionPhase === 'revealing') actions.media.start('trailer') },
}

export function runPresenterCommand(cmd, game, actions) {
  if (cmd.type === 'teamAdd' || cmd.type === 'teamRename' || cmd.type === 'teamRemove') {
    runTeamCommand(cmd, game, actions)
    return
  }
  if (cmd.type === 'judge') { judge(cmd, game, actions); return }
  if (cmd.type === 'buzz') {
    const canBuzz = game.questionPhase === 'playing' && game.teams.some(t => t.id === cmd.teamId)
    const isTimedOut = game.rounds[game.roundIdx]?.type === 'countdown' && game.cdPoints <= 0
    if (canBuzz && !isTimedOut) actions.buzz(cmd.teamId)
    return
  }
  if (cmd.type === 'hint') { actions.showHint(cmd.n); return }
  if (cmd.type === 'duelShow') {
    const isDuel = game.rounds[game.roundIdx]?.type === 'trailer-duel'
    if (isDuel && game.gamePhase === 'question' && game.questionPhase !== 'idle') actions.setDuelShown(cmd.which)
    return
  }
  FLOW[cmd.type]?.(game, actions)
}
