import { beforeEach, expect, test, vi } from "vitest";

const { links, prisma } = vi.hoisted(() => {
  const links = [];
  const streamingLink = {
    findFirst: async ({ where }) => links.find((l) => Object.entries(where).every(([k, v]) => l[k] === v)) ?? null,
    deleteMany: async ({ where }) => { if (where.id === "broken") throw new Error("down"); links.splice(links.findIndex((l) => l.id === where.id), 1); },
    create: async ({ data }) => { links.push({ id: `l${links.length}`, source: "MANUAL", ...data }); return links.at(-1); },
  };
  return { links, prisma: { streamingLink, $transaction: (run) => run({ streamingLink }) } };
});
vi.mock("@/lib/prisma", () => ({ prisma }));
vi.mock("@/lib/auth", () => ({ requireAdmin: async () => ({ id: "admin" }) }));
vi.mock("next/cache", () => ({ revalidatePath: () => {} }));
const { addStreamingLink, deleteStreamingLink } = await import("./actions");

function form(over) {
  const data = new FormData();
  const fields = { movieId: "m1", platform: "OTHER", region: "INTL", url: "https://www.youtube.com/watch?v=a", ...over };
  Object.entries(fields).forEach(([k, v]) => data.set(k, v));
  return data;
}

beforeEach(() => { links.length = 0; });

test("adds a link once, however many times it's sent", async () => {
  expect(await addStreamingLink(form())).toEqual({ added: "YouTube", linkId: "l0" });
  expect((await addStreamingLink(form())).error).toMatch(/already has that link/);
  expect(links).toHaveLength(1);
});

test("the same address can still be added for another region or film", async () => {
  await addStreamingLink(form());
  expect((await addStreamingLink(form({ region: "BE" }))).added).toBe("YouTube");
  expect((await addStreamingLink(form({ movieId: "m2" }))).added).toBe("YouTube");
});

test("says what's wrong with a bad address", async () => {
  expect((await addStreamingLink(form({ url: "http://x" }))).error).toMatch(/https/);
  expect(links).toHaveLength(0);
});

test("removing answers in place, and says when it failed", async () => {
  await addStreamingLink(form());
  expect(await deleteStreamingLink(form({ id: "l0" }))).toEqual({ removed: true });
  expect(links).toHaveLength(0);
  expect((await deleteStreamingLink(form({ id: "broken" }))).error).toMatch(/Not removed/);
});
