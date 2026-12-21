import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { CategoryCard } from "@/components/category-card";
import { MovieCard } from "@/components/movie-card";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { EggLink, GameShortcut } from "@/components/easter-egg";

async function getFeaturedCategories() {
  return prisma.category.findMany({
    take: 6,
    orderBy: { createdAt: "desc" },
    include: {
      assignments: {
        orderBy: { rank: "asc" },
        include: {
          movie: {
            select: { id: true, title: true, slug: true, posterUrl: true },
          },
        },
      },
      groupAssignments: {
        where: { isHonorableMention: false },
        orderBy: { rank: "asc" },
        include: {
          group: { select: { id: true, title: true } },
        },
      },
    },
  });
}

async function getLatestMovies() {
  return prisma.movie.findMany({
    take: 6,
    orderBy: { createdAt: "desc" },
    include: {
      genres: true,
    },
  });
}

export default async function HomePage() {
  const [categories, movies] = await Promise.all([
    getFeaturedCategories(),
    getLatestMovies(),
  ]);

  return (
    <div className="space-y-16">
      {/* Hero / Concept Introduction */}
      <section className="py-12 space-y-6">
        <h1 className="text-4xl font-bold tracking-tight sm:text-5xl">
          WhutMovie
        </h1>
        <div className="max-w-3xl space-y-4 text-lg text-muted-foreground leading-relaxed">
          <p>
            Look, I get it. You&apos;re tired of scrolling through Netflix for 45 minutes only to
            rewatch The Office again. Or worse, you ask a friend for a recommendation and they say
            &quot;oh you HAVE to watch this French film about a guy who stares at bread for 3 hours,
            it&apos;s really about capitalism.&quot;
          </p>
          <p>
            That&apos;s not me. I&apos;m the friend who actually watches movies and can tell you
            which ones are worth your precious free time. Each category is exactly 3 films. Number 1
            is the one I&apos;d fight you over. Number 3 is still great, it just drew the short straw.
            But here&apos;s the trick: they&apos;re not my top 3 of the genre. They&apos;re 3 movies
            that fit the mood and have almost nothing else in common. So you&apos;re not picking a
            good one, they&apos;re all good. You&apos;re picking the one that fits tonight.
          </p>
          <p>
            No algorithms. No sponsored content. No pretentious film school takes (okay, maybe a few).
            Just honest recommendations with way too much explanation about why I picked them. 
          </p>
          <p>
            You wanna watch a movie, I tell you WhutMovie !
            <br />
            Now grab a <EggLink href="/post-credits/beer" label="Beer">🍺</EggLink> and a bucket
            of <EggLink href="/post-credits/popcorn" label="Popcorn">🍿</EggLink>.
          </p>
        </div>
        {/* Phones: one full-width button per line. Wider screens: a row that wraps. */}
        <div className="flex flex-col gap-3 pt-4 sm:flex-row sm:flex-wrap sm:gap-4 [&>*]:w-full sm:[&>*]:w-auto">
          <Button asChild size="lg">
            <Link href="/categories">Browse Categories</Link>
          </Button>
          <Button asChild variant="outline" size="lg">
            <Link href="/movies">All Movies</Link>
          </Button>
          <GameShortcut />
        </div>
      </section>

      {/* Featured Categories - The Main Product */}
      <section>
        <div className="flex items-center justify-between mb-6">
          <div>
            <h2 className="text-2xl font-semibold">Featured Categories</h2>
            <p className="text-muted-foreground mt-1">
              Each one has exactly 3 picks. I don&apos;t do &quot;top 10&quot; lists here.
            </p>
          </div>
          <Button asChild variant="ghost">
            <Link href="/categories">View all &rarr;</Link>
          </Button>
        </div>
        {categories.length > 0 ? (
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {categories.map((category) => (
              <CategoryCard key={category.id} category={category} />
            ))}
          </div>
        ) : (
          <Card>
            <CardContent className="py-12 text-center">
              <p className="text-muted-foreground">No categories yet. Come back soon.</p>
            </CardContent>
          </Card>
        )}
      </section>

      {/* Latest Movies - Secondary */}
      <section>
        <div className="flex items-center justify-between mb-6">
          <div>
            <h2 className="text-2xl font-semibold">Latest Movies</h2>
            <p className="text-muted-foreground mt-1">
              Recently added to my collection
            </p>
          </div>
          <Button asChild variant="ghost">
            <Link href="/movies">View all &rarr;</Link>
          </Button>
        </div>
        {movies.length > 0 ? (
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {movies.map((movie) => (
              <MovieCard key={movie.id} movie={movie} showGenres={true} />
            ))}
          </div>
        ) : (
          <Card>
            <CardContent className="py-12 text-center">
              <p className="text-muted-foreground">
                No movies yet. Check back soon.
              </p>
            </CardContent>
          </Card>
        )}
      </section>
    </div>
  );
}
