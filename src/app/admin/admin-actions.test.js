import { beforeEach, describe, expect, it, vi } from "vitest";

// A fake database and framework: these tests never reach the real site.
const db = vi.hoisted(() => ({
  movie: { findFirst: vi.fn(), findUnique: vi.fn(), update: vi.fn(), create: vi.fn() },
  category: { findFirst: vi.fn(), findUnique: vi.fn() },
  $transaction: vi.fn(),
}));
const auth = vi.hoisted(() => ({ requireAdmin: vi.fn() }));

vi.mock("@/lib/prisma", () => ({ prisma: db }));
vi.mock("@/lib/auth", () => auth);
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("next/navigation", () => ({
  redirect: vi.fn((to) => {
    throw Object.assign(new Error("NEXT_REDIRECT"), { to });
  }),
}));

const { saveMovie } = await import("./movies/actions");
const { saveCategory } = await import("./categories/actions");

function form(fields) {
  const fd = new FormData();
  for (const [k, v] of Object.entries(fields)) [].concat(v).forEach((x) => fd.append(k, x));
  return fd;
}

async function redirectOf(promise) {
  try {
    await promise;
  } catch (e) {
    return e.to;
  }
  return null;
}

beforeEach(() => {
  vi.clearAllMocks();
  auth.requireAdmin.mockResolvedValue({ id: "admin" });
  db.movie.findFirst.mockResolvedValue(null);
  db.category.findFirst.mockResolvedValue(null);
});

describe("saveMovie", () => {
  const valid = { id: "m1", title: "Les Bronzés", whutSummary: "Funny.", year: "1978", genres: ["g1"] };

  it("checks the admin session first", async () => {
    auth.requireAdmin.mockRejectedValue(new Error("signed out"));
    await expect(saveMovie(null, form(valid))).rejects.toThrow("signed out");
    expect(db.movie.update).not.toHaveBeenCalled();
  });

  it("refuses a duplicate title with a reason, and writes nothing", async () => {
    db.movie.findFirst.mockResolvedValue({ title: "Chef", year: 2014 });
    const result = await saveMovie(null, form({ ...valid, title: "chef" }));
    expect(result.error).toMatch(/already called “Chef” \(2014\)/);
    expect(db.movie.update).not.toHaveBeenCalled();
  });

  it("refuses an empty take", async () => {
    expect((await saveMovie(null, form({ ...valid, whutSummary: " " }))).error).toMatch(/My take/);
  });

  it("never changes the address when editing", async () => {
    db.movie.update.mockResolvedValue({ id: "m1", slug: "les-bronzes" });
    expect(await redirectOf(saveMovie(null, form(valid)))).toBe("/admin/movies/m1?saved=1");
    expect(db.movie.update.mock.calls[0][0].data).not.toHaveProperty("slug");
  });

  it("gives a new film an address with accents turned into plain letters", async () => {
    db.movie.findUnique.mockResolvedValue(null);
    db.movie.create.mockResolvedValue({ id: "m2", slug: "les-bronzes" });
    await redirectOf(saveMovie(null, form({ ...valid, id: "" })));
    expect(db.movie.create.mock.calls[0][0].data.slug).toBe("les-bronzes");
  });

  it("reports a database failure instead of claiming success", async () => {
    db.movie.update.mockRejectedValue(new Error("down"));
    expect((await saveMovie(null, form(valid))).error).toMatch(/Nothing was saved/);
  });
});

describe("saveCategory", () => {
  const picks = (list) => JSON.stringify(list);
  const valid = { id: "c1", title: "Spy movies", description: "Suits.", categoryType: "MOVIES", moviePicks: picks([{ itemId: "a", rank: 1 }]), groupPicks: "[]" };

  it("refuses two films at the same rank before touching the database", async () => {
    const result = await saveCategory(null, form({ ...valid, moviePicks: picks([{ itemId: "a", rank: 1 }, { itemId: "b", rank: 1 }]) }));
    expect(result.error).toBe("Two films are set as #1.");
    expect(db.$transaction).not.toHaveBeenCalled();
  });

  it("refuses a title another category uses", async () => {
    db.category.findFirst.mockResolvedValue({ title: "Spy Movies" });
    expect((await saveCategory(null, form(valid))).error).toMatch(/already called/);
  });

  it("saves details and picks in one transaction, then says so", async () => {
    db.$transaction.mockResolvedValue({ id: "c1", slug: "spy-movies" });
    expect(await redirectOf(saveCategory(null, form(valid)))).toBe("/admin/categories/c1?saved=1");
    expect(db.$transaction).toHaveBeenCalledTimes(1);
  });

  it("reports a failed save", async () => {
    db.$transaction.mockRejectedValue(new Error("down"));
    expect((await saveCategory(null, form(valid))).error).toMatch(/refused/);
  });
});
