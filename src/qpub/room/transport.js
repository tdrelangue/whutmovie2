// Live link between the laptop and the phones of one room.
//
// openRoom() asks the WhutMovie token route for the room, then connects
// through Ably. In development without an Ably key the route answers
// "local" and tabs of the same browser talk through BroadcastChannel.
//
// The returned link has two channels: "state" (laptop → phones) and
// "in" (phones → laptop).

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

function channelName(room, kind) {
  return `qpub:${room}:${kind === 'in' ? 'in' : 'state'}`
}

function openLocal(room) {
  const channels = {}
  const get = (kind) => (channels[kind] ??= new BroadcastChannel(channelName(room, kind)))
  return {
    mode: 'local',
    room,
    publish: (kind, data) => get(kind).postMessage(data),
    subscribe: (kind, callback) => {
      const listener = (event) => callback(event.data)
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

async function openAbly(room, params) {
  const { default: Ably } = await import('ably')
  const realtime = new Ably.Realtime({
    authCallback: (_tokenParams, done) => {
      fetchToken(params).then(body => done(null, body.tokenRequest)).catch(error => done(error.message, null))
    },
  })
  const channel = (kind) => realtime.channels.get(channelName(room, kind))
  return {
    mode: 'ably',
    room,
    publish: (kind, data) => { channel(kind).publish('m', data).catch(() => {}) },
    subscribe: (kind, callback) => {
      const listener = (message) => callback(message.data)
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

// params: { role: 'host', hostKey } or { role: 'player', room, playerId }
export async function openRoom(params) {
  const first = await fetchToken(params)
  if (first.mode === 'local') return openLocal(first.room)
  return openAbly(first.room, params)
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
