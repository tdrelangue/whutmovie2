import { describe, expect, test } from "vitest";
import { channelNames, derivePresenterKey, deriveRoom, isPresenterKeyFor, isValidHostKey, isValidPlayerId, normalizeRoom } from "./qpub-room";

const HOST_KEY = "0123456789abcdef0123456789abcdef";

describe("room codes", () => {
  test("the same host key always gives the same 5-letter room", () => {
    const room = deriveRoom(HOST_KEY);
    expect(room).toMatch(/^[A-Z2-9]{5}$/);
    expect(deriveRoom(HOST_KEY)).toBe(room);
  });

  test("room codes typed by players are cleaned and checked", () => {
    expect(normalizeRoom(" bmus7 ")).toBe("BMUS7");
    expect(normalizeRoom("BMUS")).toBeNull();
    expect(normalizeRoom("B'US7")).toBeNull();
    expect(normalizeRoom(undefined)).toBeNull();
  });
});

describe("keys and ids", () => {
  test("host keys are 32 hex characters", () => {
    expect(isValidHostKey(HOST_KEY)).toBe(true);
    expect(isValidHostKey(HOST_KEY.toUpperCase())).toBe(false);
    expect(isValidHostKey(123)).toBe(false);
  });

  test("player ids are short lowercase letters and digits", () => {
    expect(isValidPlayerId("abcd1234")).toBe(true);
    expect(isValidPlayerId("ab")).toBe(false);
    expect(isValidPlayerId("ABCD1234")).toBe(false);
  });

  test("a presenter key opens only its own room", () => {
    const room = deriveRoom(HOST_KEY);
    const key = derivePresenterKey(room);
    expect(isPresenterKeyFor(room, key)).toBe(true);
    expect(isPresenterKeyFor("ZZZZZ", key)).toBe(false);
    expect(isPresenterKeyFor(room, "short")).toBe(false);
    expect(isPresenterKeyFor(room, null)).toBe(false);
  });
});

describe("channels", () => {
  test("each room has its own four channels", () => {
    expect(channelNames("BMUS7")).toEqual({
      state: "qpub:BMUS7:state", inbox: "qpub:BMUS7:in", pstate: "qpub:BMUS7:pstate", cmd: "qpub:BMUS7:cmd",
    });
  });
});
