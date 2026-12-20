import { posterAt } from "@/lib/poster";

/**
 * Soft, blurred tint of the poster(s) behind the bottom of a card, so each card
 * takes on its film's colours. Goes first inside a Card that has `isolate`.
 * The hover strength is set in globals.css (.poster-card).
 */
export function PosterTint({ urls = [] }) {
  const posters = urls.filter(Boolean).slice(0, 3);
  if (posters.length === 0) return null;
  return (
    <div aria-hidden="true" className="poster-tint">
      <div className="poster-tint-images">
        {posters.map((url, i) => (
          // A tiny copy is enough: it is blurred beyond recognition.
          // eslint-disable-next-line @next/next/no-img-element
          <img key={i} src={posterAt(url, "w92")} alt="" loading="lazy" decoding="async" />
        ))}
      </div>
    </div>
  );
}
