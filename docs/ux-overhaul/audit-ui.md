# WhutMovie — Visual / UI audit

Scope: public pages (home, categories, category, movies, movie, about, contact), desktop 1440 and mobile 390. Screenshots in `shots/`. Grey poster blocks below the fold in the full-page captures are a lazy-loading artifact, not missing posters.

## What works (keep)

- **Dark-first base.** `#232c33` page plus near-black cards is a good stage for posters. Posters do the colour work, and the UI stays out of the way.
- **Bordeaux as the brand colour.** White on `#6D071A` passes contrast easily (about 13:1). It reads as cinema velvet, not as "error red".
- **Readable long copy.** The home hero and category descriptions sit around 70 to 80 characters per line with generous leading. The "over-explained" voice is pleasant to read.
- **Consistent 2:3 poster ratio** with `object-cover` on every card and on the movie page.
- **Visible focus handling** (skip link, focus-visible rings everywhere) and semantic structure (`article`, `nav`, labelled sections).
- **The rank concept itself** (#1 / #2 / #3, the angle label like "The cost of combat"). It is the product's best idea. It just isn't designed yet.
- **The easter eggs are already subtle.** The emoji sit inline, and the contact logo is barely noticeable. Any restyle must keep `EggLink` free of link styling (no underline, colour or hover glow).

## What's wrong

| # | Issue | Evidence | Severity |
|---|---|---|---|
| 1 | **The template look.** Every surface is the stock shadcn `Card` (`rounded-xl border py-6 shadow-sm`) in a uniform 3-column grid. Categories, movies, about principles and the contact form are the same box. Nothing says "film". | `ui/card.jsx`; desktop-categories shows 31 identical boxes | HIGH |
| 2 | **Category punchlines get cut off.** `line-clamp-1` on titles and `line-clamp-2` on descriptions cut the jokes: "Movies with a fuck ton of songs but...", "Smart People, Big Brains, Big...", "Spy Movies (but goofy / family / off...". In this product the title *is* the content. | `category-card.jsx` | HIGH |
| 3 | **Ranks have no hierarchy.** #1, #2 and #3 are the same small Bordeaux pill (category card) or the same 32px circle (pick card). "Number 1 is the one I'd fight you over" is never shown visually. | `movie-card.jsx` rank badge; desktop-category | HIGH |
| 4 | **The genre chip wall on a 3-film page.** A category has 3 films but shows about 20 genre filter chips (3 rows on desktop, 6 rows on mobile). It pushes The Picks below the fold and filters almost nothing. | desktop-category, mobile-category | HIGH |
| 5 | **Bordeaux is spent in the wrong places.** The loudest Bordeaux on each page is the active nav pill and 30 repeated "View category →" fake buttons. The ranks, which actually carry meaning, look the same as navigation chrome. | site-header, category-card | MEDIUM |
| 6 | **Bordeaux used as an accent on dark fails contrast.** The focus ring and `hover:border-primary/50` use `#6D071A` on `#232c33`/`#1c1c1c`, which is about 1.6:1. That is below the 3:1 minimum for non-text elements, so the "visible" focus states are nearly invisible. | `--ring`, card hover borders | MEDIUM |
| 7 | **No typographic character.** Geist is referenced (`--font-geist-sans`) but never loaded via `next/font`, so the site renders in a system fallback. It is one family and one weight range, and headings rely on size alone. The sarcastic voice has no visual counterpart. | `globals.css`, `layout.jsx` | MEDIUM |
| 8 | **Weak scale contrast on home.** The H1 "WhutMovie" and the "Latest Movies" posters (about 355px wide, 3 columns) visually outweigh the categories, which are the actual product. Secondary content looks primary. | desktop-home | MEDIUM |
| 9 | **Poster treatment is inconsistent.** Some TMDB posters carry baked-in white or cream borders (Breakfast Club, Say Anything) next to full-bleed ones. The card's `py-6` adds a 24px dark strip above every poster, so the rank circle floats on that strip. The no-poster fallback is a 🎬 emoji on flat grey. | desktop-home, desktop-category | MEDIUM |
| 10 | **Movie page underplays "My Take".** The personal take, the site's whole value, is grey body text under a small H2. The 224px poster leaves a large empty area on the right. "Official Synopsis" uses a ▶ glyph that Windows renders as a blue emoji. | desktop-movie | MEDIUM |
| 11 | **Foreign brand colours clash.** The streaming button uses a full Netflix-red fill a few centimetres from Bordeaux, and two reds compete. | `streaming-availability.jsx` | LOW |
| 12 | **About and Contact lose the voice.** "Curated film recommendations for those who appreciate quality cinema" and four "Dark UX / Accessibility / Minimalism / Performance" boxes read like a SaaS template. Contact is a centred stock form card. | desktop-about, desktop-contact | LOW (visual), MEDIUM (brand) |
| 13 | **Chips on every movie card.** Two to four outline genre badges per card plus a year and a 3-line summary make the 4-column movie grid busy. The badges also look like the filter buttons, so they read as clickable. | desktop-movies | LOW |
| 14 | **Mobile uses the desktop stack in one column.** On mobile the category page puts the genre wall before the picks. Each pick is a full-width 2:3 poster (about 530px tall), so reaching #3 takes three screens of scrolling. There is no compact rank view. | mobile-category | MEDIUM |
| 15 | **Generic header and footer.** The wordmark is plain bold text, nav is a pill row, and the footer is a centred copyright. They are fine but anonymous. | all | LOW |

## Proposed design direction: "Late Show Programme"

**Concept:** the printed programme of a repertory cinema, annotated in the margins by the projectionist friend who has opinions. Editorial film-magazine typography (big serif headlines, italic asides), ticket-stub ranks, a velvet-and-paper palette. The page gives the sarcasm a stage: serious type with a smirk in the italics.

### Palette

| Token | Hex | Use |
|---|---|---|
| Slate (bg) | `#232C33` | Page background (brand, unchanged) |
| Booth (surface) | `#1A1E22` | Raised surfaces; slightly cooler than `#1c1c1c` so it sits with the slate |
| Rule | `#3A444C` | Hairline dividers, 1px borders |
| Bordeaux | `#6D071A` | Brand fills only: rank #1 stub, primary CTA, active marks |
| Bordeaux Lit | `#E8788A` | Bordeaux as text, links, focus ring and hover rule on dark (about 5:1 on slate) |
| Paper | `#EFE6D8` | Ticket stubs, rank numerals #2/#3, poster placeholders. Bordeaux text on it is about 10:1 |
| Marquee | `#E3B04B` | Reserved for the #1 numeral and "I'd fight you over" marks. Never decorative |
| Text | `#F2EEE8` | Warm off-white body text in place of pure `#fff` |
| Muted | `#A9A39A` | Metadata and secondary text (about 5.7:1 on slate) |

Rule: Bordeaux fills, Bordeaux Lit points, Marquee crowns. Navigation never gets a filled Bordeaux pill.

### Type (2 Google families)

- **Fraunces** (variable, opsz 9 to 144, with italic) for display. H1 at 56 to 72px with tight tracking. Category titles at 28 to 36px. Rank numerals at 96 to 160px heavy. *Italic* for asides, angle labels and the "My Take" pull quote.
- **Geist** (actually loaded via `next/font/google`) for body and UI at 16 to 18px. Metadata goes in small caps style: 12px, uppercase, tracking 0.12em, for example "2016 · DRAMA · WAR".
- Scale: 12 / 14 / 16 / 18 / 22 / 28 / 36 / 56 / 72 / 128 (numerals).

### Spacing

4px base: **4, 8, 12, 16, 24, 32, 48, 72, 112**. Use 112 between home sections, 72 between page sections, 24 to 32 inside components, 8 to 12 for tight meta. Corner radius drops from 10px to **4px** (posters, stubs) and **2px** (buttons). Printed matter, not app tiles.

### Signature components

- **Category as a "programme listing".** A row, not a card. Fraunces title with no truncation (wraps to 2 lines). A one-line italic tagline in Muted. Three overlapping mini posters fanned at the right. The ranked titles sit in one line: `1 Hacksaw Ridge  2 Indigènes  3 Schindler's List` with Marquee/Paper numerals. A Rule hairline separates rows. On hover, the posters fan out 6° and a Bordeaux Lit underline grows under the title. The whole row is the link, so the "View category" button goes away. Home shows the first category as a large bento feature and the rest in 2 columns. The categories index shows the full list, like a programme.
- **Ranked picks as "admit one" stubs.** Layout is "1 + 2". #1 is a wide spotlight card: poster left, Marquee "1" in Fraunces at 160px, "My Take" in italic. #2 and #3 are stacked compact stubs: Paper strip with a perforated (dashed) edge, Bordeaux numeral, title, and the angle label printed as `ADMIT ONE — The cost of combat`. On mobile, show a compact 3-row stub list first (thumbnail, numeral, title, angle), then the expanded cards. Genre filters are removed from category pages.
- **Movie page as a "programme note".** Poster at 288px with a 1px inner ring, title in Fraunces at 64px, and a caps meta line. **My Take is the hero:** a Fraunces italic pull quote at 26 to 30px with a large Bordeaux Lit opening quote mark. The official synopsis sits in a quiet disclosure with an SVG chevron. "Featured in" uses mini stubs showing the rank numeral. Streaming links are neutral outline buttons with a small platform-colour dot instead of full brand fills.
- **Posters.** One frame for every poster: 4px radius, `ring-1 ring-white/8`, a slight `scale-[1.03]` to crop thin baked-in borders, and no padding above the image. The fallback is a typographic poster: title in Fraunces on a Bordeaux-to-Booth gradient with light grain, year at the foot.
- **Filters.** On `/movies`, use one horizontally scrollable chip row plus a sort select. Active chip is a Bordeaux fill. Inactive chips are text with a Rule border. Badges inside cards become plain caps meta text, not chips.
- **Buttons and states.** Primary: Bordeaux fill, 2px radius, and a Bordeaux Lit 2px focus ring offset by 2px. Secondary: text plus a hairline underline. Hover: underline grows and fill lightens about 8%. Active: 1px translate.
- **Header and footer.** The wordmark is set in Fraunces italic. Nav is text links, with the active page marked by a Bordeaux Lit underline. The footer is an "end credits" strip: small caps, centred, Rule line above. Easter-egg elements keep their current unstyled, muted treatment.
