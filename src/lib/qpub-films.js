import "server-only";
import { tmdbGet } from "./sixdegrees-tmdb";

// Finds the film behind a quiz answer on TMDB: its card, images and trailers.

const IMAGE_BASE = "https://image.tmdb.org/t/p";
const TMDB_LANGUAGE = { fr: "fr-FR", en: "en-US" };
const TRAILER_LANGUAGES = "fr,en,es,it,de,ja,ko,null";
const YOUTUBE_ID = /^[\w-]{11}$/;
const MAX_RESULTS = 8;
const MAX_TRAILERS = 8;

const imageUrl = (path, size) => (path ? `${IMAGE_BASE}/${size}${path}` : null);
const yearOf = (date) => (date ?? "").slice(0, 4);

// The game is in French or English; anything else reads as French.
export function parseLang(value) {
  return Object.hasOwn(TMDB_LANGUAGE, value ?? "") ? value : "fr";
}

export async function searchFilms(query, lang) {
  const data = await tmdbGet("/search/movie", { query, language: TMDB_LANGUAGE[lang], include_adult: "false" });
  return (data.results ?? []).slice(0, MAX_RESULTS).map((film) => ({
    tmdbId: film.id,
    title: film.title,
    originalTitle: film.original_title,
    year: yearOf(film.release_date),
    thumbUrl: imageUrl(film.poster_path, "w92"),
  }));
}

// Best first: the game's language, then the film's own, then the rest;
// trailers before teasers, official ones before re-uploads.
export function rankTrailers(videos, lang, originalLanguage) {
  const languageRank = (video) => [lang, originalLanguage].indexOf(video.iso_639_1) + 1 || 3;
  return videos
    .filter((video) => video.site === "YouTube" && YOUTUBE_ID.test(video.key) && ["Trailer", "Teaser"].includes(video.type))
    .toSorted((a, b) => languageRank(a) - languageRank(b)
      || Number(b.type === "Trailer") - Number(a.type === "Trailer")
      || Number(b.official) - Number(a.official))
    .slice(0, MAX_TRAILERS)
    .map((video) => ({ link: `https://www.youtube.com/watch?v=${video.key}`, name: video.name, language: video.iso_639_1 }));
}

export async function getFilm(tmdbId, lang) {
  const film = await tmdbGet(`/movie/${tmdbId}`, {
    language: TMDB_LANGUAGE[lang],
    append_to_response: "credits,videos",
    include_video_language: TRAILER_LANGUAGES,
  });
  return {
    tmdbId: film.id,
    title: film.title,
    originalTitle: film.original_title,
    year: yearOf(film.release_date),
    runtime: film.runtime > 0 ? film.runtime : null,
    director: (film.credits?.crew ?? []).filter((person) => person.job === "Director").map((person) => person.name).join(", "),
    posterUrl: imageUrl(film.poster_path, "w500"),
    sceneUrl: imageUrl(film.backdrop_path, "w780"),
    trailers: rankTrailers(film.videos?.results ?? [], lang, film.original_language),
  };
}
