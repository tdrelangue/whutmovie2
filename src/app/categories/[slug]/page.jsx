import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { CategoryPick, HonorableMention } from "@/components/category-pick";
import { GroupCard } from "@/components/group-card";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { isAuthenticated } from "@/lib/auth";

async function getCategory(slug) {
  return prisma.category.findUnique({
    where: { slug },
    include: {
      assignments: {
        include: {
          movie: {
            include: { streamingLinks: true },
          },
        },
      },
      groupAssignments: {
        orderBy: [{ isHonorableMention: "asc" }, { rank: "asc" }],
        include: {
          group: {
            include: {
              members: {
                orderBy: { order: "asc" },
                select: {
                  id: true,
                  movie: { select: { posterUrl: true } },
                },
              },
            },
          },
        },
      },
    },
  });
}

export async function generateMetadata({ params }) {
  const { slug } = await params;
  const category = await getCategory(slug);

  if (!category) {
    return { title: "Category Not Found - WhutMovie" };
  }

  return {
    title: `${category.title} - WhutMovie`,
    description: category.description.slice(0, 160),
  };
}

/**
 * Split the category text on blank lines; single line breaks stay inside a paragraph.
 * @param {string} text
 * @returns {string[]}
 */
function toParagraphs(text) {
  return text
    .split(/\r?\n\s*\r?\n/)
    .map((p) => p.trim())
    .filter(Boolean);
}

function EmptyPicks() {
  return (
    <Card>
      <CardContent className="py-8 text-center text-muted-foreground">
        <p>No picks assigned to this category yet.</p>
      </CardContent>
    </Card>
  );
}

function SectionHeading({ id, children, note }) {
  return (
    <div className="mb-5 flex items-baseline gap-3 border-b border-border pb-3">
      <h2 id={id} className="text-2xl font-semibold tracking-tight">
        {children}
      </h2>
      {note && <span className="text-sm text-muted-foreground">{note}</span>}
    </div>
  );
}

function MoviePicks({ picks, fromUrl }) {
  if (picks.length === 0) return <EmptyPicks />;
  return (
    <ol className="grid gap-4">
      {picks.map((a) => (
        <CategoryPick key={a.movieId} movie={a.movie} rank={a.rank} angleLabel={a.angleLabel} fromUrl={fromUrl} />
      ))}
    </ol>
  );
}

function GroupPicks({ picks, fromUrl, variant }) {
  if (picks.length === 0) return <EmptyPicks />;
  return (
    <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
      {picks.map((ga) => (
        <GroupCard
          key={ga.id}
          group={ga.group}
          rank={variant === "secondary" ? undefined : ga.rank}
          angleLabel={ga.angleLabel}
          fromUrl={fromUrl}
          variant={variant}
        />
      ))}
    </div>
  );
}

export default async function CategoryDetailPage({ params }) {
  const { slug } = await params;
  const category = await getCategory(slug);

  if (!category) {
    notFound();
  }

  const isAdmin = await isAuthenticated();
  const isGroupCategory = category.categoryType === "GROUPS";
  const fromUrl = `/categories/${slug}`;

  // Ranked picks (1-3) by rank; honorable mentions by title
  const rankedPicks = category.assignments
    .filter((a) => a.rank !== null && !a.isHonorableMention)
    .sort((a, b) => a.rank - b.rank);
  const honorableMentions = category.assignments
    .filter((a) => a.isHonorableMention)
    .sort((a, b) => a.movie.title.localeCompare(b.movie.title));

  const rankedGroupPicks = category.groupAssignments.filter((ga) => !ga.isHonorableMention);
  const honorableGroupMentions = category.groupAssignments.filter((ga) => ga.isHonorableMention);

  const pickCount = isGroupCategory ? rankedGroupPicks.length : rankedPicks.length;
  const mentionCount = isGroupCategory ? honorableGroupMentions.length : honorableMentions.length;
  const countLabel = [
    `${pickCount} ${pickCount === 1 ? "pick" : "picks"}`,
    mentionCount > 0 && `${mentionCount} honorable ${mentionCount === 1 ? "mention" : "mentions"}`,
  ]
    .filter(Boolean)
    .join(" · ");

  return (
    <article className="mx-auto max-w-5xl">
      <nav aria-label="Back">
        <Button asChild variant="ghost" size="sm">
          <Link href="/categories">&larr; Back to Categories</Link>
        </Button>
      </nav>

      <header className="mt-4">
        <h1 className="max-w-[22ch] text-4xl font-extrabold leading-[1.08] tracking-tight sm:text-5xl">
          {category.title}
        </h1>
        <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 text-sm text-muted-foreground">
          <a
            href="#the-picks"
            className="inline-flex items-center gap-1.5 rounded-full bg-primary px-3.5 py-1.5 font-semibold text-primary-foreground transition hover:brightness-125"
          >
            Jump to the picks <span aria-hidden="true">↓</span>
          </a>
          <span>{countLabel}</span>
        </div>
      </header>

      {/* The full "over-explained" intro, before the picks: it sets them up */}
      <section className="mt-7 max-w-[66ch] space-y-4 text-lg leading-relaxed text-foreground/85">
        {toParagraphs(category.description).map((para, i) => (
          <p key={i} className="whitespace-pre-line">
            {para}
          </p>
        ))}
      </section>

      {isAdmin && pickCount < 3 && (
        <Card className="mt-8 border-destructive">
          <CardContent className="py-4">
            <p className="text-sm text-accent-text">
              Admin notice: This category only has {pickCount}/3 picks assigned.{" "}
              <Link href={`/admin/categories/${category.id}`} className="underline hover:text-foreground">
                Add more picks
              </Link>
            </p>
          </CardContent>
        </Card>
      )}

      <section aria-labelledby="the-picks" className="mt-12 scroll-mt-6">
        <SectionHeading id="the-picks">The Picks</SectionHeading>
        {isGroupCategory ? (
          <GroupPicks picks={rankedGroupPicks} fromUrl={fromUrl} />
        ) : (
          <MoviePicks picks={rankedPicks} fromUrl={fromUrl} />
        )}
      </section>

      {mentionCount > 0 && (
        <section aria-labelledby="honorable-mentions" className="mt-12">
          <SectionHeading id="honorable-mentions" note={`${mentionCount} more`}>
            Honorable Mentions
          </SectionHeading>
          {isGroupCategory ? (
            <GroupPicks picks={honorableGroupMentions} fromUrl={fromUrl} variant="secondary" />
          ) : (
            <ol className="grid gap-3 md:grid-cols-2">
              {honorableMentions.map((a) => (
                <HonorableMention key={a.movieId} movie={a.movie} angleLabel={a.angleLabel} fromUrl={fromUrl} />
              ))}
            </ol>
          )}
        </section>
      )}

      <footer className="mt-12 border-t border-border pt-6 text-sm text-muted-foreground">
        <p>Category added {new Date(category.createdAt).toLocaleDateString()}</p>
      </footer>
    </article>
  );
}
