// Live link between the laptop and the phones of one room.
//
// openRoom() asks the WhutMovie token route for the room, then connects
// through Ably. In development without an Ably key the route answers
// "local" and tabs of the same browser talk through BroadcastChannel.
//
// Channels: "state" (laptop → players), "in" (players → laptop),
// "pstate" (laptop → presenter) and "cmd" (presenter → laptop).

const TOKEN_URL = '/api/qpub/room/token'

async function fetchToken(params) {
  const res = await fetch(TOKEN_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(params),
  })
  const body = await res.json().catch(() => ({}))
  if (!res.ok) throw new Error(body.error || 'Connexion impossible.')
  return body
}

const KINDS = new Set(['state', 'in', 'pstate', 'cmd'])

function channelName(room, kind) {
  if (!KINDS.has(kind)) throw new Error(`Unknown channel ${kind}`)
  return `qpub:${room}:${kind}`
}

function openLocal(room, presenterKey) {
  const channels = {}
  const get = (kind) => (channels[kind] ??= new BroadcastChannel(channelName(room, kind)))
  return {
    mode: 'local',
    room,
    presenterKey,
    publish: (kind, data) => get(kind).postMessage(data),
    subscribe: (kind, callback) => {
      // Tabs of one browser: no sender identity to check (test mode only).
      const listener = (event) => callback(event.data, null)
      get(kind).addEventListener('message', listener)
      return () => get(kind).removeEventListener('message', listener)
    },
    onStatus: (callback) => { callback('connected'); return () => {} },
    close: () => Object.values(channels).forEach(c => c.close()),
  }
}

const ABLY_STATES = {
  initialized: 'connecting', connecting: 'connecting', connected: 'connected',
  disconnected: 'reconnecting', suspended: 'reconnecting', closing: 'closed', closed: 'closed', failed: 'failed',
}

async function openAbly(room, presenterKey, params) {
  const { createClient } = await import('@ably/pubsub-device')
  const realtime = createClient({
    authCallback: (_tokenParams, done) => {
      fetchToken(params).then(body => done(null, body.tokenRequest)).catch(error => done(error.message, null))
    },
  })
  const channel = (kind) => realtime.channels.get(channelName(room, kind))
  return {
    mode: 'ably',
    room,
    presenterKey,
    publish: (kind, data) => { channel(kind).publish('m', data).catch(() => {}) },
    subscribe: (kind, callback) => {
      // Ably sets clientId from the sender's token: it can't be forged.
      const listener = (message) => callback(message.data, message.clientId ?? null)
      channel(kind).subscribe('m', listener)
      return () => channel(kind).unsubscribe('m', listener)
    },
    onStatus: (callback) => {
      const listener = (change) => callback(ABLY_STATES[change.current] ?? 'connecting')
      callback(ABLY_STATES[realtime.connection.state] ?? 'connecting')
      realtime.connection.on(listener)
      return () => realtime.connection.off(listener)
    },
    close: () => realtime.close(),
  }
}

// params: { role: 'host', hostKey }, { role: 'player', room, playerId }
// or { role: 'presenter', room, presenterKey }. presenterKey comes back
// for the host only.
export async function openRoom(params) {
  const first = await fetchToken(params)
  const presenterKey = first.presenterKey ?? null
  if (first.mode === 'local') return openLocal(first.room, presenterKey)
  return openAbly(first.room, presenterKey, params)
}

function randomHex(bytes) {
  const values = crypto.getRandomValues(new Uint8Array(bytes))
  return Array.from(values, v => v.toString(16).padStart(2, '0')).join('')
}

// The laptop keeps its host key for the life of the tab, so a reload keeps
// the same room and the phones stay connected.
export function getHostKey() {
  const KEY = 'qpub_host_key'
  let key = sessionStorage.getItem(KEY)
  if (!/^[a-f0-9]{32}$/.test(key ?? '')) {
    key = randomHex(16)
    sessionStorage.setItem(KEY, key)
  }
  return key
}

// Each phone keeps one player id, so a reload or a lost connection puts it
// back in the same team.
export function getPlayerId() {
  const KEY = 'qpub_player_id'
  let id = localStorage.getItem(KEY)
  if (!/^[a-z0-9]{8,32}$/.test(id ?? '')) {
    id = randomHex(8)
    localStorage.setItem(KEY, id)
  }
  return id
}
