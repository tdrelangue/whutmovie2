# WhutMovie public pages: WCAG 2.2 AA audit

Scope: layout, home, categories, movies, groups, about, contact, shared components. Contrast ratios are computed from the CSS tokens (oklch gray Y = L^3; Bordeaux = #6D071A, Y 0.035). Screenshots reviewed: mobile-category, desktop-movies.

Surfaces: background Y 0.024, card (oklch 0.17) Y 0.005. Note the card is about #0f0f0f, not the #1c1c1c in the comment.

## What passes
- `lang="en"`, one `<main>`, one `<h1>` per page (except contact, below), logical h1 > h2 order on home/category/movie/about.
- White text: 14.2:1 on background, 19:1 on card. Muted text (oklch 0.7): 5.3:1 on background, 7.2:1 on card, 5.4:1 on muted. White on Bordeaux: 12.4:1.
- Mobile menu: Radix Dialog gives focus trap, Esc, focus return, a sr-only SheetTitle and an `aria-label` on the trigger (site-header.jsx:67,72). Nav has `aria-current`.
- Contact: every field has a `<label htmlFor>`, `autocomplete`, `aria-required`, `aria-invalid` and `aria-describedby`; errors use `role=alert` (contact-form.jsx:77-136). `noValidate` with custom messages is fine.
- Poster `alt` is `"{title} poster"`; the decorative thumbnail uses `alt=""` (movie-group-section.jsx:73).
- Filter buttons are 32px high (`size="sm"`), above the 24px minimum. Footer and about links are inline, so they are exempt.
- Easter-egg links have accessible names ("Beer", "Popcorn", "WhutMovie"). Keep them as is.
- Pagination disabled links use `aria-disabled` and `tabIndex=-1`.

## Failures

| # | SC | Evidence | Fix | Sev |
|---|---|---|---|---|
| 1 | 2.4.7, 2.4.11, 1.4.11 | `--ring` is Bordeaux (globals.css:90). It is 1.15:1 on the background and 1.5:1 on cards. Used with `ring-ring` everywhere (movie-card.jsx:62,82,111; site-header.jsx:36,53; category-card.jsx:34). Inputs use `ring-ring/50` (input.jsx:18, textarea.jsx:10, button.jsx:8), which is even fainter. `* {outline-ring/50}` (globals.css:115) recolours the native outline to translucent Bordeaux, so `<summary>` elements and the sheet close button have no usable focus indicator. | Set `--ring` to a light colour (see tokens). Use a solid 2px ring plus 2px offset, never `/50`. Remove `outline-ring/50`. | Critical |
| 2 | 1.4.3 | `text-destructive` (oklch 0.55 0.22 25 is about 2.6:1 on background, 3.5:1 on card). Used for form errors and the `*` markers (contact-form.jsx:78,91,112,132) and the admin notice. | Use a lighter error red (see tokens) and add an icon or the word "Error:" before the message. | High |
| 3 | 1.4.11 | Input border is white at 18% (`--input`), about 1.6:1 on the background and card. Search and contact fields rely on it. | Border at least 3:1 (about oklch 0.6 0 or lighter). | High |
| 4 | 2.4.1 | No skip link in layout.jsx. `.skip-link` exists in CSS (globals.css:124) but is only used on /movies and /categories (movies/page.jsx:93, categories/page.jsx:96). It sits after the header, so it skips nothing. `<main>` has no id. | Add `<a href="#main" class="skip-link">` as the first child of `<body>` and give `<main>` `id="main" tabIndex={-1}`. Keep the results skip link as a second one. | High |
| 4b | 1.4.11 | The skip link is Bordeaux on a dark page (1.15:1) and its outline is also Bordeaux. | Give it a light background and dark text. | Medium |
| 5 | 4.1.2, 1.3.1 | Selected genre/sort state is visual only (fill vs outline) (movies/page.jsx:138-177, categories/[slug]/page.jsx:154-170, categories/page.jsx:150-166). The active-state fill is Bordeaux against the dark background, 1.15:1. | Add `aria-current="true"` to the active link. Make the active state a light fill or a check icon. | High |
| 6 | 1.3.1, 4.1.2 | `<label id=... >` with no control, used as a group name (movies/page.jsx:134,160; categories/page.jsx:142; categories/[slug]/page.jsx:146). Invalid label use. | Use `<fieldset><legend>`, or a `<span id>` with `role=group aria-labelledby`. | Medium |
| 7 | 2.4.4 | Two "View all" links with the same name and different destinations (page.jsx:103,136). The arrow is read as "rightwards arrow". | `aria-label="View all categories"` / `"View all movies"`. Mark the arrow `aria-hidden`. | Medium |
| 8 | 2.4.4, 2.4.9 | CategoryCard wraps the whole card in one link (category-card.jsx:32). Its accessible name is the entire card text, ending in "View category". | Make the title the link with a stretched `::after`. Mark the "View category" pill `aria-hidden`. | Medium |
| 9 | 2.4.3, 4.1.3 | Spoiler reveal button unmounts when clicked, so focus drops to `<body>` (movie-card.jsx:109, spoiler-summary.jsx:24). The 🔒 emoji is read aloud. | Move focus to the revealed `<p tabIndex={-1}>`. Mark the emoji `aria-hidden`. Add `type="button"`. | Medium |
| 10 | 2.4.3, 4.1.3 | Contact success replaces the form, so focus is lost. `role=alert` plus `aria-live=polite` conflict (contact-form.jsx:57-60). | Focus the "Message Sent" heading and drop one of the two roles. | Medium |
| 11 | 1.3.1, 2.4.6 | Contact has no `<h1>`. `CardTitle` is a `<div>` (card.jsx:40; contact/page.jsx:15). Card titles on movie/category cards are also divs, so there are no headings to navigate by. | Add an `h1` on contact. Render CardTitle as a heading (h2 or h3 per context). | Medium |
| 12 | 2.5.8 | Sheet close "X" is a 16px icon with no padding (sheet.jsx:73-77). Its focus ring is Bordeaux. | `size-6` minimum, 44px preferred. | Medium |
| 13 | 1.1.1, 2.4.4 | Poster link and title link point to the same place, giving duplicate tab stops (movie-card.jsx:62,80; group-card.jsx:37,58). The poster link's name is "Title poster". | Poster link gets `tabIndex={-1}` with `alt=""` and `aria-hidden`, or merge the two links. | Low |
| 14 | 1.3.1 | The `▶` and `▸` disclosure glyphs are read aloud (movie/[slug]/page.jsx:167). The `▸` in CSS content (globals.css:161) may also be read. | `aria-hidden` on the span. Use `content: "▸" / ""`. | Low |
| 15 | 2.3.3 / 1.4.2 | No `prefers-reduced-motion` handling in `globals.css`. Sheet slide, card transitions and hover transforms are unconditional. Only ContactDoor has `motion-reduce`. | Global reduced-motion media query that zeroes `animation`, `transition` and `transform`. This also covers EggLink's `hover:rotate-12`. | Low |
| 16 | 4.1.2 | Primary text/hover `hover:text-primary` (site-header.jsx:36, movie/[slug]/page.jsx:141, about/page.jsx:96) is Bordeaux on dark (1.15:1). | Use a light accent for text states. | Medium |
| 17 | 1.3.1 | Several unlabelled `<nav>` back-links next to the labelled main nav (movie/[slug]/page.jsx:99, groups/[slug]/page.jsx:45). Group back link reads "← Back". | `aria-label="Breadcrumb"`, or use a plain link. Name the destination. | Low |
| 18 | 1.4.4 | `line-clamp-1` on titles and `line-clamp-3` on summaries cut text off with no way to read it (movie-card.jsx:79,101). | Allow wrapping for titles. Keep the clamp for summaries only if the full text is on the detail page. | Low |
| 19 | 3.3.2 | `*` required marker not explained and not hidden from screen readers (contact-form.jsx:78). | `aria-hidden` on `*` and add a "required fields" note. | Low |

Easter egg: the 🍺/🍿 links and the contact logo need nothing more than the focus ring change in #1. Do not add visible text, underlines or tooltips to them.

## Tokens the redesign must respect
- Focus ring: solid 2px, `oklch(0.95 0 0)` (about 13:1 on background, 18:1 on card) with a 2px offset in the surface colour. For a branded option, `oklch(0.80 0.12 20)` (pale Bordeaux) gives about 7:1.
- Body text: white or `oklch(0.7 0 0)` or lighter on the background (5.3:1 minimum). Never go below `oklch(0.68 0 0)` on the background. On the muted surface (oklch 0.28) the minimum is 0.69.
- Bordeaux #6D071A must not be used as text, border, icon or ring on dark surfaces (1.15:1 to 1.5:1). It is fine as a fill behind white text (12.4:1). For Bordeaux-family text on dark use L of at least 0.72, e.g. `oklch(0.72 0.13 20)` (about 5.3:1; verify at build time).
- Error text: at least 4.5:1 on both surfaces, e.g. `oklch(0.75 0.15 25)` (about 7:1 on card, verify).
- Control borders (inputs, outline buttons): at least 3:1 against the surface, e.g. `oklch(0.62 0 0)` or lighter.
- Active/selected state: never colour alone. Add `aria-current` and a shape change (fill plus checkmark).
- Targets: 24px minimum, 32px+ for chips, 44px for the sheet close and primary mobile controls.
- Motion: wrap all transitions and transforms in `motion-reduce:` or a global media query.
