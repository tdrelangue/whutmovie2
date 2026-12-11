import { NextResponse } from "next/server";
import {
  createAblyTokenRequest,
  deriveRoom,
  hasAbly,
  isLocalModeAllowed,
  isValidHostKey,
  isValidPlayerId,
  normalizeRoom,
} from "@/lib/qpub-room";

// Hands out short-lived Ably tokens for one room. The Ably key itself never
// leaves the server.
//   host:   { role: "host", hostKey }          → the room derived from the key
//   player: { role: "player", room, playerId } → that room, read state / send answers

function fail(message, status = 400) {
  return NextResponse.json({ error: message }, { status });
}

function parseRequest(body) {
  if (body?.role === "host" && isValidHostKey(body.hostKey)) {
    return { role: "host", room: deriveRoom(body.hostKey), clientId: "host" };
  }
  if (body?.role === "player" && isValidPlayerId(body.playerId)) {
    const room = normalizeRoom(body.room);
    if (room) return { role: "player", room, clientId: `p-${body.playerId}` };
  }
  return null;
}

export async function POST(request) {
  let body;
  try {
    body = await request.json();
  } catch {
    return fail("Requête invalide.");
  }
  const parsed = parseRequest(body);
  if (!parsed) return fail("Requête invalide.");

  if (!hasAbly()) {
    if (isLocalModeAllowed()) return NextResponse.json({ mode: "local", room: parsed.room });
    return fail("Connexion des téléphones indisponible (ABLY_API_KEY manquante).", 503);
  }
  try {
    const tokenRequest = await createAblyTokenRequest(parsed.role, parsed.room, parsed.clientId);
    return NextResponse.json({ mode: "ably", room: parsed.room, tokenRequest });
  } catch (error) {
    console.error("[qpub-room]", error);
    return fail("Ably est indisponible, réessayez.", 502);
  }
}
