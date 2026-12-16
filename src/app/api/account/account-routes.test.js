import { beforeEach, describe, expect, it, vi } from "vitest";
import bcrypt from "bcryptjs";
import { resetRateLimits } from "@/lib/rate-limit";

// A small fake database and cookie jar: these tests never reach the real site.
const { db, jar, state } = vi.hoisted(() => {
  const state = { admins: [], sessions: [], members: [], memberSessions: [], items: [], films: ["film1", "film2"] };
  const owns = (where) => (row) => Object.entries(where).every(([k, v]) => row[k] === v);
  const jar = new Map();
  let nextId = 1;
  const add = (list, data) => { const row = { id: `id${nextId++}`, ...data }; state[list].push(row); return row; };
  const removeWhere = (list, where) => { state[list] = state[list].filter((r) => !owns(where)(r)); };
  const db = {
    adminUser: {
      findUnique: async ({ where }) => state.admins.find(owns(where)) ?? null,
      findFirst: async ({ where }) => state.admins.find((a) => a.username.toLowerCase() === where.username.equals.toLowerCase()) ?? null,
    },
    session: {
      create: async ({ data }) => add("sessions", data),
      findUnique: async ({ where }) => { const s = state.sessions.find(owns(where)); return s ? { ...s, user: state.admins.find((a) => a.id === s.userId) } : null; },
      delete: async ({ where }) => removeWhere("sessions", where),
    },
    member: {
      create: async ({ data }) => {
        if (state.members.some((m) => m.username === data.username)) throw Object.assign(new Error("taken"), { code: "P2002" });
        return add("members", data);
      },
      findUnique: async ({ where }) => state.members.find(owns(where)) ?? null,
      delete: async ({ where }) => removeWhere("members", where),
    },
    memberSession: {
      create: async ({ data }) => add("memberSessions", data),
      findUnique: async ({ where }) => { const s = state.memberSessions.find(owns(where)); const m = s && state.members.find((x) => x.id === s.memberId); return m ? { ...s, member: { id: m.id, username: m.username } } : null; },
      deleteMany: async ({ where }) => removeWhere("memberSessions", where),
    },
    movie: { findUnique: async ({ where }) => (state.films.includes(where.id) ? { id: where.id } : null) },
    watchlistItem: {
      findMany: async ({ where }) => state.items.filter(owns(where)),
      createMany: async ({ data }) => data.forEach((d) => state.items.some(owns(d)) || add("items", d)),
      deleteMany: async ({ where }) => removeWhere("items", where),
    },
  };
  return { db, jar, state };
});
vi.mock("@/lib/prisma", () => ({ prisma: db }));
vi.mock("next/headers", () => ({
  cookies: async () => ({
    get: (name) => (jar.has(name) ? { value: jar.get(name) } : undefined),
    set: (name, value) => jar.set(name, value),
    delete: (name) => jar.delete(name),
  }),
}));

const account = await import("./route");
const { POST: signUp } = await import("./signup/route");
const { POST: signIn } = await import("./signin/route");
const { POST: signOut } = await import("./signout/route");
const watchlist = await import("../watchlist/[movieId]/route");
const { getCurrentUser } = await import("@/lib/auth");

const SITE = "http://x";
const request = (method, body, origin = SITE) =>
  new Request(`${SITE}/api`, { method, headers: origin ? { origin } : {}, body: body ? JSON.stringify(body) : undefined });
const film = (movieId) => ({ params: Promise.resolve({ movieId }) });
const me = async () => (await account.GET()).json();
const ana = { username: "ana", password: "longenough" };

beforeEach(async () => {
  resetRateLimits();
  jar.clear();
  Object.assign(state, { sessions: [], members: [], memberSessions: [], items: [], admins: [{ id: "boss", username: "Boss", passwordHash: await bcrypt.hash("bosspassword", 4) }] });
});

describe("visitor accounts", () => {
  it("signs up, signed in at once, without storing the password or the cookie", async () => {
    expect((await signUp(request("POST", ana))).status).toBe(201);
    expect((await me()).viewer).toEqual({ username: "ana", isAdmin: false });
    expect(state.members[0].passwordHash).not.toContain(ana.password);
    expect(state.memberSessions[0].tokenHash).not.toBe(jar.get("whutmovie_member"));
  });

  it("never counts as an admin", async () => {
    await signUp(request("POST", ana));
    expect(state.admins).toHaveLength(1);
    expect(await getCurrentUser()).toBeNull();
    // Not even with the visitor's cookie copied into the admin one.
    jar.set("whutmovie_session", jar.get("whutmovie_member"));
    expect(await getCurrentUser()).toBeNull();
  });

  it("refuses a taken username, an admin's included", async () => {
    await signUp(request("POST", ana));
    expect((await signUp(request("POST", ana))).status).toBe(409);
    expect((await signUp(request("POST", { ...ana, username: "BOSS" }))).status).toBe(409);
  });

  it("signs out and back in, and refuses a wrong password", async () => {
    await signUp(request("POST", ana));
    await signOut(request("POST"));
    expect((await me()).viewer).toBeNull();
    expect(state.memberSessions).toHaveLength(0);
    expect((await signIn(request("POST", { ...ana, password: "wrongwrong" }))).status).toBe(401);
    expect((await signIn(request("POST", { ...ana, username: "Ana" }))).status).toBe(200);
    expect((await me()).viewer.username).toBe("ana");
  });

  it("ignores an expired session", async () => {
    await signUp(request("POST", ana));
    state.memberSessions[0].expiresAt = new Date(0);
    expect((await me()).viewer).toBeNull();
  });

  it("deletes the account only with its password", async () => {
    await signUp(request("POST", ana));
    expect((await account.DELETE(request("DELETE", { password: "nope" }))).status).toBe(400);
    expect(state.members).toHaveLength(1);
    expect((await account.DELETE(request("DELETE", { password: ana.password }))).status).toBe(200);
    expect(state.members).toHaveLength(0);
    expect((await me()).viewer).toBeNull();
  });
});

describe("admins on the public site", () => {
  it("sign in with the same form, get a real admin session, and can't delete themselves here", async () => {
    expect((await signIn(request("POST", { username: "Boss", password: "bosspassword" }))).status).toBe(200);
    expect((await me()).viewer).toEqual({ username: "Boss", isAdmin: true });
    expect((await getCurrentUser()).id).toBe("boss");
    expect((await account.DELETE(request("DELETE", { password: "bosspassword" }))).status).toBe(403);
  });
});

describe("watchlist", () => {
  it("needs an account", async () => {
    expect((await watchlist.PUT(request("PUT"), film("film1"))).status).toBe(401);
  });

  it("adds once, refuses unknown films, removes", async () => {
    await signUp(request("POST", ana));
    await watchlist.PUT(request("PUT"), film("film1"));
    await watchlist.PUT(request("PUT"), film("film1"));
    expect((await me()).watchlist).toEqual(["film1"]);
    expect((await watchlist.PUT(request("PUT"), film("ghost"))).status).toBe(404);
    await watchlist.DELETE(request("DELETE"), film("film1"));
    expect((await me()).watchlist).toEqual([]);
  });

  it("keeps everyone's list apart", async () => {
    await signUp(request("POST", ana));
    await watchlist.PUT(request("PUT"), film("film1"));
    await signIn(request("POST", { username: "Boss", password: "bosspassword" }));
    expect((await me()).watchlist).toEqual([]);
    await watchlist.PUT(request("PUT"), film("film2"));
    await watchlist.DELETE(request("DELETE"), film("film1"));
    expect(state.items.map((i) => i.movieId)).toEqual(["film1", "film2"]);
  });
});

describe("protection", () => {
  it("refuses changes that don't come from this site", async () => {
    expect((await signIn(request("POST", ana, "https://evil.example"))).status).toBe(403);
    expect((await signUp(request("POST", ana, null))).status).toBe(403);
    expect(state.members).toHaveLength(0);
  });

  it("stops password guessing after ten tries", async () => {
    for (let i = 0; i < 10; i++) expect((await signIn(request("POST", { username: "Boss", password: "guess" }))).status).toBe(401);
    expect((await signIn(request("POST", { username: "Boss", password: "bosspassword" }))).status).toBe(429);
  });
});
