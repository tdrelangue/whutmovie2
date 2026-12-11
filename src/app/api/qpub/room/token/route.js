import { NextResponse } from "next/server";
import {
  createAblyTokenRequest,
  derivePresenterKey,
  deriveRoom,
  hasAbly,
  isPresenterKeyFor,
  isLocalModeAllowed,
  isValidHostKey,
  isValidPlayerId,
  normalizeRoom,
} from "@/lib/qpub-room";
import { isRateLimited } from "@/lib/rate-limit";

// Each new player id is a new Ably monthly active client (500 free a month),
// and each host key tried is a guess at a room: one machine may not loop.
// A full table reconnecting a few times stays far below this.
const LIMIT = { name: "qpub-token", limit: 40, windowMs: 60_000 };

// Hands out short-lived Ably tokens for one room. The Ably key itself never
// leaves the server.
//   host:   { role: "host", hostKey }          → the room derived from the key
//   player: { role: "player", room, playerId } → that room, read state / send answers
//   presenter: { role: "presenter", room, presenterKey } → full state / send commands
// The host's answer also carries the presenter key, for the presenter QR code.

function fail(message, status = 400) {
  return NextResponse.json({ error: message }, { status });
}

function parseRequest(body) {
  if (body?.role === "host" && isValidHostKey(body.hostKey)) {
    const room = deriveRoom(body.hostKey);
    return { role: "host", room, clientId: `host-${room}` };
  }
  if (body?.role === "player" && isValidPlayerId(body.playerId)) {
    const room = normalizeRoom(body.room);
    if (room) return { role: "player", room, clientId: `p-${body.playerId}` };
  }
  if (body?.role === "presenter") {
    const room = normalizeRoom(body.room);
    if (room && isPresenterKeyFor(room, body.presenterKey)) return { role: "presenter", room, clientId: `presenter-${room}` };
  }
  return null;
}

function roomInfo(parsed) {
  if (parsed.role !== "host") return { room: parsed.room };
  return { room: parsed.room, presenterKey: derivePresenterKey(parsed.room) };
}

export async function POST(request) {
  if (isRateLimited(request, LIMIT)) return fail("Trop de requêtes, réessayez dans une minute.", 429);
  let body;
  try {
    body = await request.json();
  } catch {
    return fail("Requête invalide.");
  }
  const parsed = parseRequest(body);
  if (!parsed) return fail("Requête invalide.");

  if (!hasAbly()) {
    if (isLocalModeAllowed()) return NextResponse.json({ mode: "local", ...roomInfo(parsed) });
    return fail("Connexion des téléphones indisponible (ABLY_API_KEY manquante).", 503);
  }
  try {
    const tokenRequest = await createAblyTokenRequest(parsed.role, parsed.room, parsed.clientId);
    return NextResponse.json({ mode: "ably", ...roomInfo(parsed), tokenRequest });
  } catch (error) {
    console.error("[qpub-room]", error);
    return fail("Ably est indisponible, réessayez.", 502);
  }
}
