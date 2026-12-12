# WhutMovie — UX/UI overhaul diagnostic

Date: 2026-12-11 · Scope: public site (home, categories, category, group, movies, movie, about, contact). Not audited: `/post-credits`, `/qpub-lab`, `/admin`.

Sources: three parallel audits, each with file:line evidence.
- [audit-ux.md](audit-ux.md): journeys, information architecture, decision support. It includes a crawl of the 130 movie pages.
- [audit-ui.md](audit-ui.md): visual design and the proposed direction.
- [audit-a11y.md](audit-a11y.md): WCAG 2.2 AA.
- Screenshots of the current site: [shots/](shots/). Grey poster blocks in the full-page captures are lazy-loading that didn't run during capture. The posters are there on the live site.
- Mock-ups: [mockups/](mockups/index.html).

## The one-line verdict

The **concept is excellent**: 3 very different films per mood, ranked, explained by a friend with opinions. The voice delivers it. The **interface doesn't**: it looks like a stock shadcn catalogue. It buries the 3 picks under text and filters, and drops the visitor at the last step ("where can I watch it tonight?") for a third of the films.

## What works — keep

- The concept, the voice and the long-form copy. The homepage copy is approved and unchanged.
- Category cards that list #1–#3 by name, so you can read a mood at a glance.
- **Angle labels** ("The cost of combat", "The forgotten soldiers") are the best decision aid on the site.
- On the movie page, "My Take" comes before the official synopsis, and "Featured In" shows the rank.
- A context-aware back link (`?from=`), spoiler blur on group films, and poster alt text.
- Dark base with Bordeaux as the brand colour. Consistent 2:3 posters.
- The 🍺 🍿 links and the contact-page logo are subtle, with good accessible names. They stay exactly as discreet as they are.

## What's wrong — ranked

| # | Problem | Evidence | Who it hurts | Sev. |
|---|---|---|---|---|
| 1 | **The contact form sends nothing.** It waits 1 s, `console.log`s, then shows "Message Sent". | `contact/contact-form.jsx:46-51` | Every visitor who writes in. Their message is lost. | **High** |
| 2 | **32 % of films (41/130) have no "where to watch".** The section returns `null`, so the journey dead-ends. | `streaming-availability.jsx:12` | The decision is made but can't be acted on. | **High** |
| 3 | **The picks come last on a category page.** 4 paragraphs and 18 genre chips sit above them, about 2.5 mobile screens. A genre filter on a 3-film page can also hide picks. | `shots/mobile-category.png`, `categories/[slug]` | The core product is below the fold. | **High** |
| 4 | **You can't compare the 3 picks.** Streaming, runtime and the full "why" live only on each movie page, so you open 3 tabs. | `movie-card.jsx` | The "pick the one that fits tonight" promise. | **High** |
| 5 | **Focus is invisible site-wide.** `--ring` is Bordeaux (1.15:1 on bg), and `outline-ring/50` recolours native outlines. | `globals.css:90,115` | Keyboard users. Fails WCAG 2.4.7 / 2.4.11. | **High** |
| 6 | **#1, #2 and #3 look identical**: same card, plus a small badge. The ranking ("the one I'd fight you over") has no visual weight. | `shots/desktop-category.png` | Hierarchy and personality. | High |
| 7 | **Template look**: stock shadcn Card in uniform 3-column grids everywhere. Bordeaux is spent on the nav pill and 30 identical "View category" buttons. | `category-card.jsx`, home | Brand. Nothing matches the sarcastic voice. | Med |
| 8 | **No runtime anywhere.** The schema has no field. | `prisma/schema.prisma` | "Do I have 3 hours tonight?" | Med |
| 9 | **The "exactly 3" promise breaks.** Some public categories have 0 or 2 ranked picks. | crawl, `audit-ux.md` | Trust. | Med |
| 10 | **Category titles are truncated to 1 line**, which cuts the punchline. Search covers titles only, and the list is a flat 31 items, newest first. | `category-card.jsx` (`line-clamp-1`) | Browsing and humour. | Med |
| 11 | **/movies ignores the concept.** The cards don't say which mood or rank a film holds, and 16 films are in no category. | `movie-card.jsx` | Discovery. | Med |
| 12 | **Back navigation breaks through groups.** Category → group → movie → "Back to Movies" goes to the group. `from` isn't sanitised on group pages. | `groups/[slug]`, `movies/[slug]` | Way-finding. Small open-redirect risk. | Med |
| 13 | **Geist is referenced but never loaded** (no `next/font`), so the site renders in a system fallback. | `globals.css`, `layout.jsx` | Typography. | Med |
| 14 | No skip link in the layout. Error/required text is 2.6:1. Input borders are 1.6:1. Filter state is colour-only (no `aria-current`). | `audit-a11y.md` | Accessibility (WCAG 1.4.3, 1.4.11, 4.1.2). | Med |
| 15 | "Où regarder" is in French on an English site. About says "best of the best", which contradicts the homepage. The no-poster fallback is a bare 🎬. The Netflix-red badge clashes with Bordeaux. | `streaming-availability.jsx`, `about/page.jsx` | Polish and consistency. | Low |
| 16 | Mobile home is about 8,200 px tall because of 6 full-width "Latest" posters. The mobile menu button sits next to the logo. | `shots/mobile-home.png` | Mobile scanning. | Low |

## Proposed overhaul

### Direction: "Late Show Programme"
A repertory-cinema programme annotated in the margins by the friend with opinions. It uses an editorial serif for headlines and asides, ticket stubs for ranks, and marquee gold reserved for the film that's #1. The look stays dark, and Bordeaux stays the brand colour.

| Token | Value | Use |
|---|---|---|
| Slate | `#232C33` | page background (unchanged) |
| Booth | `#1A1E22` | surfaces |
| Rule | `#3A444C` | hairlines, control borders (≥3:1 at `#59656E` for inputs) |
| Bordeaux | `#6D071A` | **fills only**, behind white text |
| Bordeaux Lit | `#E8788A` | text links, active nav, accents (about 5:1) |
| Marquee | `#E3B04B` | **#1 only** |
| Paper | `#EFE6D8` | ticket stubs (#2, #3) |
| Text / Muted | `#F2EEE8` / `#A9A39A` | body / secondary |
| Focus ring | `#F2EEE8`, 2px with a 2px offset | everywhere, visible on every surface |

Type: **Fraunces** (display, italic for asides and "My Take") + **Geist** (body/UI, actually loaded). Spacing on a 4px base. Corners are tight: 4px on posters, 2px on buttons.

### UX changes, by priority
1. **Make the contact form real**: an API route, or a `mailto:` fallback for now. Keep the hidden logo under it, unchanged.
2. **Category page = the 3 picks first.** Title and the first paragraph of the pitch, then the 3 picks, then "the long version" (the rest of the text, collapsible). Remove the genre filter from category pages.
3. **A compare-at-a-glance strip under the picks**: runtime, year, where to stream (FR) and angle label for all three, side by side.
4. **#1 gets the spotlight**: big card, gold numeral, the "fight you over" line. #2 and #3 become ticket stubs.
5. **"Where to watch" always shows.** When a film has no links: an in-voice line ("Not streaming in France right now. Blame licensing, not me.") plus a JustWatch search link.
6. **Movie page leads with "My Take"** as a pull quote, then where to watch, then "Featured in" with rank and angle.
7. **Categories index becomes a programme**: untruncated titles, 3 mini posters per mood, optional mood shelves, and search that also matches descriptions and film titles.
8. **/movies cards say where the film ranks** ("#2 in A Full War in Three Movies"), and the filters are one scrollable chip row.
9. **Accessibility baseline**: a light focus ring, a skip link in the layout, `aria-current` on filters, lighter error red, 3:1 control borders, and `prefers-reduced-motion`.
10. **Data**: add `runtime` via the TMDB sync, and hide categories with fewer than 3 ranked picks from public lists.

### Must not change (owner decisions)
- Homepage copy (approved "Option A").
- 🍺 and 🍿 stay inline emoji links in the text, unstyled, with no hint. The contact-page logo stays small and under the form. There are no links between riddle pages.
