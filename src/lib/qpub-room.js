import { createHmac, timingSafeEqual } from "node:crypto";
import { createHttpClient } from "@ably/pubsub-server";

// Rooms for Question pour une Boisson phones.
//
// The laptop holds a random host key (kept in its tab). The room code is
// derived from that key with a server secret, so only the laptop that holds
// the key can get the right to publish the game state of its room: a player
// who knows the code can join, but can't pretend to be the game.
//
// The presenter key is derived from the room the same way. Only the laptop
// receives it (and shows it in the presenter QR code); with it a phone gets
// the presenter's channels: the full game state and the command channel.

const ROOM_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; // no 0/O, 1/I
export const ROOM_LENGTH = 5;
const HOST_KEY_PATTERN = /^[a-f0-9]{32}$/;
const PRESENTER_KEY_PATTERN = /^[a-f0-9]{32}$/;
const ROOM_PATTERN = new RegExp(`^[${ROOM_ALPHABET}]{${ROOM_LENGTH}}$`);
const PLAYER_ID_PATTERN = /^[a-z0-9]{8,32}$/;
const TOKEN_TTL_MS = 6 * 60 * 60 * 1000; // a long party

// Without an Ably key, development falls back to tabs of one browser
// talking through BroadcastChannel, so the flow can be tested offline.
const DEV_SECRET = "qpub-local-dev-only";

export function hasAbly() {
  return Boolean(process.env.ABLY_API_KEY);
}

export function isLocalModeAllowed() {
  return !hasAbly() && process.env.NODE_ENV !== "production";
}

function roomSecret() {
  return process.env.ABLY_API_KEY || DEV_SECRET;
}

export function isValidHostKey(value) {
  return typeof value === "string" && HOST_KEY_PATTERN.test(value);
}

export function normalizeRoom(value) {
  const room = String(value ?? "").trim().toUpperCase();
  return ROOM_PATTERN.test(room) ? room : null;
}

export function isValidPlayerId(value) {
  return typeof value === "string" && PLAYER_ID_PATTERN.test(value);
}

function hmac(label) {
  return createHmac("sha256", roomSecret()).update(label).digest();
}

export function derivePresenterKey(room) {
  return hmac(`presenter:${room}`).subarray(0, 16).toString("hex");
}

export function isPresenterKeyFor(room, presenterKey) {
  if (typeof presenterKey !== "string" || !PRESENTER_KEY_PATTERN.test(presenterKey)) return false;
  return timingSafeEqual(Buffer.from(presenterKey), Buffer.from(derivePresenterKey(room)));
}

export function deriveRoom(hostKey) {
  const digest = hmac(`room:${hostKey}`);
  let room = "";
  for (let i = 0; i < ROOM_LENGTH; i += 1) room += ROOM_ALPHABET[digest[i] % ROOM_ALPHABET.length];
  return room;
}

export function channelNames(room) {
  return {
    state: `qpub:${room}:state`,     // laptop → players (no answers)
    inbox: `qpub:${room}:in`,        // players → laptop
    pstate: `qpub:${room}:pstate`,   // laptop → presenter (full state)
    cmd: `qpub:${room}:cmd`,         // presenter → laptop
  };
}

// What each side may do. Players never see the presenter's channels.
function capabilityFor(role, room) {
  const { state, inbox, pstate, cmd } = channelNames(room);
  if (role === "host") {
    return { [state]: ["publish", "subscribe"], [inbox]: ["subscribe"], [pstate]: ["publish"], [cmd]: ["subscribe"] };
  }
  if (role === "presenter") return { [pstate]: ["subscribe"], [cmd]: ["publish"] };
  return { [state]: ["subscribe"], [inbox]: ["publish"] };
}

// Every phone and laptop connects as an Ably "device" (@ably/pubsub-device):
// Ably bills these by monthly active client ID and limits how many
// connections share one, so each token carries its own client ID.
export async function createAblyTokenRequest(role, room, clientId) {
  const http = createHttpClient({ key: process.env.ABLY_API_KEY });
  return http.auth.createTokenRequest({
    clientId,
    capability: JSON.stringify(capabilityFor(role, room)),
    ttl: TOKEN_TTL_MS,
  });
}
