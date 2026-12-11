// Media that never goes to a server.
// - Videos picked from this computer are kept in the browser (IndexedDB),
//   keyed by `fileKey`. The game file only stores the key and file name, so
//   on another computer the question asks for the file again (or uses its
//   YouTube link).
// - Posters are shrunk and embedded in the game file as data URLs, so a
//   game file stays complete on any computer.
import { VIDEO_FIELDS } from '../utils'
import { loadYouTubeApi } from './youtube-api'

const DB_NAME = 'qpub_media'
const STORE = 'files'

function openDb() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 1)
    req.onupgradeneeded = (e) => e.target.result.createObjectStore(STORE)
    req.onsuccess = (e) => resolve(e.target.result)
    req.onerror = (e) => reject(e.target.error)
  })
}

async function runStore(mode, action) {
  const db = await openDb()
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, mode)
    const req = action(tx.objectStore(STORE))
    tx.oncomplete = () => resolve(req.result ?? null)
    tx.onerror = (e) => reject(e.target.error)
  })
}

/** Keep a video file in this browser. Returns its key and a playable URL. */
export async function saveLocalVideo(file) {
  const key = `vid:${Date.now()}:${file.name}`
  await runStore('readwrite', (store) => store.put(file, key))
  return { key, url: URL.createObjectURL(file) }
}

// One URL per stored video for the life of the page: loading a save again
// reuses it instead of making (and leaking) a new one each time.
const urlsByKey = new Map()

async function loadLocalVideoUrl(key) {
  if (urlsByKey.has(key)) return urlsByKey.get(key)
  try {
    const blob = await runStore('readonly', (store) => store.get(key))
    if (!blob) return null
    const url = URL.createObjectURL(blob)
    urlsByKey.set(key, url)
    return url
  } catch {
    return null
  }
}

/** Give every question the playable URLs of its videos stored in this browser. */
export async function attachLocalVideos(rounds) {
  return Promise.all(rounds.map(async (round) => ({
    ...round,
    questions: await Promise.all(round.questions.map(attachToQuestion)),
  })))
}

async function attachToQuestion(question) {
  const patch = {}
  for (const f of VIDEO_FIELDS) {
    if (question[f.key] && !question[f.url]) {
      const url = await loadLocalVideoUrl(question[f.key])
      if (url) patch[f.url] = url
    }
  }
  return { ...question, ...patch }
}

const isRuntimeUrl = (url) => typeof url === 'string' && url.startsWith('blob:')
// Old saves (local Vite version) point to files on that computer's disk.
const isLegacyPath = (url) => typeof url === 'string' && url.startsWith('/')

/** A question as it goes into a game file: no browser-only or old local URLs. */
export function questionForSave(question) {
  const out = { ...question }
  for (const f of VIDEO_FIELDS) {
    if (isRuntimeUrl(out[f.url]) || isLegacyPath(out[f.url])) out[f.url] = null
  }
  if (isLegacyPath(out.posterUrl)) out.posterUrl = null
  return out
}

/** Shrink an image file to a JPEG data URL small enough to live in a game file. */
export function imageFileToDataUrl(file, maxSide = 600) {
  return new Promise((resolve, reject) => {
    const img = new Image()
    const src = URL.createObjectURL(file)
    img.onload = () => {
      const scale = Math.min(1, maxSide / Math.max(img.width, img.height))
      const canvas = document.createElement('canvas')
      canvas.width = Math.round(img.width * scale)
      canvas.height = Math.round(img.height * scale)
      canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height)
      URL.revokeObjectURL(src)
      resolve(canvas.toDataURL('image/jpeg', 0.82))
    }
    img.onerror = () => {
      URL.revokeObjectURL(src)
      reject(new Error('Image illisible'))
    }
    img.src = src
  })
}

/** Real duration (seconds) of a video URL, read by a hidden <video>. */
export function probeVideoDuration(url) {
  return new Promise((resolve, reject) => {
    const v = document.createElement('video')
    v.preload = 'metadata'
    v.onloadedmetadata = () => resolve(v.duration)
    v.onerror = () => reject(new Error('Impossible de lire la vidéo'))
    v.src = url
  })
}

const PROBE_TIMEOUT_MS = 15000

/** Duration (seconds) of a YouTube video, read by a hidden player. */
export async function probeYouTubeDuration(videoId) {
  const YT = await loadYouTubeApi()
  const host = document.createElement('div')
  Object.assign(host.style, { position: 'fixed', left: '-10000px', width: '320px', height: '180px' })
  document.body.appendChild(host)
  const inner = document.createElement('div')
  host.appendChild(inner)
  return new Promise((resolve, reject) => {
    let player = null
    const done = (fn, value) => {
      clearTimeout(timer)
      player?.destroy?.()
      host.remove()
      fn(value)
    }
    const timer = setTimeout(() => done(reject, new Error('YouTube ne répond pas')), PROBE_TIMEOUT_MS)
    player = new YT.Player(inner, {
      videoId,
      events: {
        onReady: (e) => done(resolve, e.target.getDuration()),
        onError: () => done(reject, new Error('Vidéo YouTube indisponible')),
      },
    })
  })
}
