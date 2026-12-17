let _seq = 0
export const uid = () => `${Date.now()}-${++_seq}`

/**
 * Extract the video ID from any common YouTube URL shape
 * (watch?v=, youtu.be/, embed/, shorts/). Returns null if not recognized.
 */
export function getYouTubeId(url) {
  if (!url) return null
  const match = url.match(
    /(?:youtube\.com\/(?:watch\?v=|embed\/|shorts\/)|youtu\.be\/)([\w-]{11})/
  )
  return match ? match[1] : null
}

// Default split between a question's persistent "media" block (video/
// synopsis/duel-player) and its "controls" block (start button / buzz
// panel / judge panel / result — only one showing at a time): a single
// shared boundary (splitPct = media's share), draggable in the admin
// layout editor, stacked (column) or side-by-side (row). widthPct is a
// second, independent axis — how much of the screen's width the whole
// stage uses, centered (drag either edge to resize symmetrically) — some
// types read better narrow and centered, others want the full width.
export const DEFAULT_LAYOUT = { orientation: 'column', splitPct: 70, widthPct: 65 }

// Countdown defaults to a left/right split (video left, buzzer/ring right)
// at full width per Thomas's explicit request — every other type defaults
// to stacked and centered.
export function defaultLayoutForType(type) {
  if (type === 'countdown') return { orientation: 'row', splitPct: 62, widthPct: 100 }
  // Hints, buzzers and wrong tries stack up under an open question.
  if (type === 'open') return { ...DEFAULT_LAYOUT, splitPct: 52 }
  return { ...DEFAULT_LAYOUT }
}

export const QUESTION_TYPES = ['synopsis', 'clip', 'countdown', 'synopsis-mc', 'clip-mc', 'trailer-duel', 'open']

// Drinking mode, non-countdown types only — countdown already ties its own
// points/duration ring to drinks directly, no ratio needed. These types
// don't have a real "how many drinks" quantity on their own, so one is
// derived from the score points already being awarded: every DEFAULT_DRINK_RATIO
// points = 1 gorgée, rounded, minimum 1. Configurable per type in admin.
export const DRINK_TYPES = ['synopsis', 'clip', 'synopsis-mc', 'clip-mc', 'trailer-duel', 'open']
export const DEFAULT_DRINK_RATIO = 25

export function pointsToDrinks(points, ratio) {
  return Math.max(1, Math.round((points ?? 0) / (ratio || DEFAULT_DRINK_RATIO)))
}

export const TEAM_COLORS = [
  '#FFE600', '#FF0066', '#00FFCC', '#FF6B00',
  '#A855F7', '#00BFFF', '#FF4500', '#39FF14',
]

/**
 * Convert a hex color to a style object with pre-computed alpha CSS vars.
 * Replaces color-mix(in srgb, var(--c) X%, transparent) with var(--c-XX).
 */
export function makeStyle(hex, extra = {}) {
  const r = parseInt(hex.slice(1, 3), 16)
  const g = parseInt(hex.slice(3, 5), 16)
  const b = parseInt(hex.slice(5, 7), 16)
  const a = (p) => `rgba(${r},${g},${b},${p})`
  return {
    '--c':    hex,
    '--c-08': a(.08),
    '--c-10': a(.10),
    '--c-12': a(.12),
    '--c-15': a(.15),
    '--c-16': a(.16),
    '--c-18': a(.18),
    '--c-20': a(.20),
    '--c-22': a(.22),
    '--c-25': a(.25),
    '--c-28': a(.28),
    '--c-30': a(.30),
    '--c-35': a(.35),
    '--c-40': a(.40),
    '--c-45': a(.45),
    '--c-50': a(.50),
    '--c-55': a(.55),
    '--c-60': a(.60),
    ...extra,
  }
}

// ── Videos ─────────────────────────────────────────────────────────────
// Every video slot a question can have: the YouTube link, the file picked
// from this computer (stored in the browser, see media/local-media.js), and
// the runtime URL of that file (never saved).
export const VIDEO_FIELDS = [
  { link: 'link', url: 'fileUrl', name: 'fileName', key: 'fileKey' },
  { link: 'trailerLink', url: 'trailerUrl', name: 'trailerFileName', key: 'trailerKey' },
  { link: 'linkA', url: 'fileUrlA', name: 'fileNameA', key: 'fileKeyA' },
  { link: 'linkB', url: 'fileUrlB', name: 'fileNameB', key: 'fileKeyB' },
]

/** YouTube IDs a question will play (fields with a local file play that instead). */
export function questionYouTubeIds(question) {
  if (!question) return []
  return VIDEO_FIELDS
    .filter(f => !question[f.url])
    .map(f => getYouTubeId(question[f.link]))
    .filter(Boolean)
}

/** The question after (roundIdx, questionIdx), crossing into the next round. */
export function nextQuestion(rounds, roundIdx, questionIdx) {
  const round = rounds[roundIdx]
  if (!round) return null
  return round.questions[questionIdx + 1] ?? rounds[roundIdx + 1]?.questions[0] ?? null
}

// Crop zoom hides YouTube's title bar and logo; 1.35× was checked on the
// game's real videos. The badge covers YouTube's own pause symbol for ~3 s
// after a start (off by default).
export const DEFAULT_VIDEO_SETTINGS = { zoom: 1.35, hasBadge: false }
export const ZOOM_RANGE = { min: 1, max: 1.6, step: 0.05 }

export const videoCoverLabels = (t) => ({
  loading: t('Chargement…'),
  warming: t('Chargement…'),
  ready: t('▶ Lancer la vidéo'),
  'start-requested': t('Lecture…'),
  playing: t('Lecture…'),
  paused: t('⏸ En pause'),
  ended: t('Terminé'),
})

// Points awarded for a correct answer. Normally just the question's
// configured points — but in "distribute" drink mode, the winning team
// hands out drinks instead of the losers drinking, and the drink count IS
// the score (scales with table size for "1 to everyone"), not a separate
// fixed value.
export function awardedPoints(question, teams) {
  if (question.drinkMode === 'distribute') {
    return question.distributeToAll ? Math.max(0, teams.length - 1) : (question.points ?? 0)
  }
  return question.points ?? 100
}
