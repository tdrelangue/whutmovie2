import { prisma } from "@/lib/prisma";
import { BACKUP_VERSION } from "@/lib/backup-format";

const pickOut = (key) => (a) => ({ [key]: a.slug, rank: a.rank, angleLabel: a.angleLabel });

async function loadSite() {
  return Promise.all([
    prisma.genre.findMany({ orderBy: { name: "asc" }, select: { name: true, slug: true } }),
    prisma.movie.findMany({
      orderBy: { title: "asc" },
      include: { genres: { select: { slug: true } }, streamingLinks: { where: { source: "MANUAL" }, select: { platform: true, region: true, url: true } } },
    }),
    prisma.movieGroup.findMany({ orderBy: { title: "asc" }, include: { members: { orderBy: { order: "asc" }, include: { movie: { select: { slug: true } } } } } }),
    prisma.category.findMany({
      orderBy: { title: "asc" },
      include: {
        assignments: { orderBy: { rank: "asc" }, include: { movie: { select: { slug: true } } } },
        groupAssignments: { orderBy: { rank: "asc" }, include: { group: { select: { slug: true } } } },
      },
    }),
    prisma.qpubRiddle.findMany({ orderBy: [{ door: "asc" }, { createdAt: "asc" }], select: { door: true, text: true, answers: true } }),
  ]);
}

function categoryOut(c) {
  const movies = c.assignments.map((a) => ({ slug: a.movie.slug, rank: a.rank, angleLabel: a.angleLabel }));
  const groups = c.groupAssignments.map((a) => ({ slug: a.group.slug, rank: a.rank, angleLabel: a.angleLabel }));
  return {
    title: c.title, slug: c.slug, description: c.description, categoryType: c.categoryType,
    picks: movies.filter((p) => p.rank).map(pickOut("movieSlug")),
    honorableMentions: movies.filter((p) => !p.rank).map(pickOut("movieSlug")),
    groupPicks: groups.filter((p) => p.rank).map(pickOut("groupSlug")),
    groupHonorableMentions: groups.filter((p) => !p.rank).map(pickOut("groupSlug")),
  };
}

/** The whole site's content, in the backup file format. */
export async function siteBackup() {
  const [genres, movies, groups, categories, riddles] = await loadSite();
  return {
    version: BACKUP_VERSION,
    exportedAt: new Date().toISOString(),
    genres,
    movies: movies.map((m) => ({
      title: m.title, slug: m.slug, year: m.year, runtime: m.runtime, whutSummary: m.whutSummary, description: m.description,
      tmdbId: m.tmdbId, posterUrl: m.posterUrl, genres: m.genres.map((g) => g.slug), streamingLinks: m.streamingLinks,
    })),
    groups: groups.map((g) => ({ title: g.title, slug: g.slug, description: g.description, members: g.members.map((m) => ({ movieSlug: m.movie.slug, spoilerHidden: m.spoilerHidden })) })),
    categories: categories.map(categoryOut),
    riddles,
  };
}

async function applyMovies(tx, movies, genreIds) {
  const ids = {};
  for (const m of movies) {
    const { slug, genres, streamingLinks, ...fields } = m;
    const set = Object.fromEntries(Object.entries(fields).filter(([, v]) => v !== null));
    const genreRefs = genres.map((s) => genreIds[s]).filter(Boolean).map((id) => ({ id }));
    const saved = await tx.movie.upsert({
      where: { slug },
      update: { ...set, genres: { set: genreRefs } },
      create: { ...set, slug, genres: { connect: genreRefs } },
    });
    ids[slug] = saved.id;
    for (const l of streamingLinks) {
      const exists = await tx.streamingLink.findFirst({ where: { movieId: saved.id, platform: l.platform, region: l.region, url: l.url } });
      if (!exists) await tx.streamingLink.create({ data: { ...l, movieId: saved.id } });
    }
  }
  return ids;
}

async function applyGroups(tx, groups, movieIds) {
  const ids = {};
  for (const g of groups) {
    const saved = await tx.movieGroup.upsert({ where: { slug: g.slug }, update: { title: g.title, description: g.description }, create: { slug: g.slug, title: g.title, description: g.description } });
    ids[g.slug] = saved.id;
    const members = g.members.filter((m) => movieIds[m.movieSlug]);
    await tx.movieGroupMember.deleteMany({ where: { groupId: saved.id } });
    await tx.movieGroupMember.createMany({ data: members.map((m, order) => ({ groupId: saved.id, movieId: movieIds[m.movieSlug], order, spoilerHidden: m.spoilerHidden })) });
  }
  return ids;
}

async function applyCategories(tx, categories, movieIds, groupIds) {
  for (const c of categories) {
    const fields = { title: c.title, description: c.description, categoryType: c.categoryType };
    const saved = await tx.category.upsert({ where: { slug: c.slug }, update: fields, create: { ...fields, slug: c.slug } });
    const row = (ids, key) => (p) => ({ categoryId: saved.id, [key]: ids[p.slug], rank: p.rank, isHonorableMention: !p.rank, angleLabel: p.angleLabel });
    await tx.categoryAssignment.deleteMany({ where: { categoryId: saved.id } });
    await tx.categoryAssignment.createMany({ data: c.picks.filter((p) => movieIds[p.slug]).map(row(movieIds, "movieId")) });
    await tx.categoryGroupAssignment.deleteMany({ where: { categoryId: saved.id } });
    await tx.categoryGroupAssignment.createMany({ data: c.groupPicks.filter((p) => groupIds[p.slug]).map(row(groupIds, "groupId")) });
  }
}

async function applyRiddles(tx, riddles) {
  for (const r of riddles) {
    const exists = await tx.qpubRiddle.findFirst({ where: { door: r.door, text: r.text }, select: { id: true } });
    if (!exists) await tx.qpubRiddle.create({ data: r });
  }
}

async function knownIds(tx, model) {
  const rows = await tx[model].findMany({ select: { id: true, slug: true } });
  return Object.fromEntries(rows.map((r) => [r.slug, r.id]));
}

/**
 * Applies a checked backup in one transaction: adds and updates, never
 * deletes a film, category, group or riddle. A category in the file gets
 * exactly the picks the file lists.
 */
export async function applyBackup(b) {
  return prisma.$transaction(async (tx) => {
    for (const g of b.genres) await tx.genre.upsert({ where: { slug: g.slug }, update: { name: g.name }, create: g });
    const genreIds = await knownIds(tx, "genre");
    const movieIds = { ...(await knownIds(tx, "movie")), ...(await applyMovies(tx, b.movies, genreIds)) };
    const groupIds = { ...(await knownIds(tx, "movieGroup")), ...(await applyGroups(tx, b.groups, movieIds)) };
    await applyCategories(tx, b.categories, movieIds, groupIds);
    await applyRiddles(tx, b.riddles);
  }, { timeout: 120_000, maxWait: 10_000 });
}
