import Link from "next/link";
import { requireAdmin } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { MovieForm } from "@/components/admin/movie-form";
import { saveMovie } from "../actions";

export const metadata = { title: "Add a movie · WhutMovie admin" };

export default async function NewMoviePage() {
  await requireAdmin();
  const genres = await prisma.genre.findMany({ orderBy: { name: "asc" }, select: { id: true, name: true } });

  return (
    <>
      <Link className="crumb" href="/admin/movies">← Movies</Link>
      <div className="page-head">
        <div>
          <h1>Add a movie</h1>
          <p className="sub">Type the title, then Fetch from TMDB to fill the rest.</p>
        </div>
      </div>
      <MovieForm action={saveMovie} movie={{}} genres={genres} isNew />
    </>
  );
}
