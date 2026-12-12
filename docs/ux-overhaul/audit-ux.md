# WhutMovie UX audit

Scope: public journey (home, categories, category, movie, group, movies, about, contact). Out of scope: /post-credits, /qpub-lab, /admin, homepage copy, the 🍺/🍿 links, the contact logo.
Data from the live server (2026-12-11): 130 movie pages crawled. 41 (32%) have no "where to watch" section, and 16 are in no category.
Note: the blank grey posters in the full-page screenshots are a capture artifact (lazy loading). They are not missing data.

## What works (keep)

- **The 3-pick promise shows up everywhere.** Category cards list #1/#2/#3 by title (`category-card.jsx:330-355`), so you can judge a mood without clicking in. This is the site's best decision-support asset.
- **Angle labels** ("The cost of combat" / "The forgotten soldiers" / "The civilians behind the front", desktop-category.png) are exactly the "nothing in common" differentiator the concept needs.
- **"My Take" first, official synopsis collapsed** (`movies/[slug]/page.jsx:414-438`). The voice leads and the facts are on demand.
- **Context-aware back link on movie pages** (`?from=`, sanitised, `movies/[slug]/page.jsx:291-326`). It works from categories and /movies.
- **"Featured In" with rank badges** on the movie page lets you move sideways into other moods.
- **Spoiler blur for group members** (`movie-card.jsx:555-573`) is a thoughtful touch for trilogies.
- **The streaming badges are real links**, coloured by platform, with region grouping (`streaming-availability.jsx`).

## What's wrong

| # | Issue | Evidence | Impact on the user | Sev |
|---|---|---|---|---|
| 1 | **The contact form sends nothing.** It fakes a 1 s delay, logs to the console and shows "Message Sent". | `contact-form.jsx:46-51` | People believe they reached the owner. Every suggestion is silently lost. Broken trust. | High |
| 2 | **"Where to watch" is missing on 32% of films, with no fallback.** The section returns `null` when there are no links. | `streaming-availability.jsx:11`, crawl 41/130 | The journey ends at "now what?" with no hint whether the film is unavailable or just not filled in. This is the last step of the promise. | High |
| 3 | **Streaming info only lives on the movie page.** Category cards show no platform. | `categories/[slug]/page.jsx:593-603`, `movie-card.jsx` | To pick "the one that fits tonight" you must open 3 pages and come back each time. "What can I actually watch" is often the deciding factor. | High |
| 4 | **The picks are buried on the category page.** Four paragraphs of description plus 18 genre chips come before "The Picks". | desktop-category.png (picks start at about y=865/1760), mobile-category.png (about 2.5 screens of scroll) | On mobile the user scrolls through an essay and a filter wall before seeing a single poster. | High |
| 5 | **A genre filter inside a 3-film category.** It lists every genre in the database and can hide picks ("No picks match the selected genre"). | `categories/[slug]/page.jsx:144-180, 237-241` | It contradicts "they're all good, pick by mood". It is noise that offers 18 options to filter 3 items. | Med |
| 6 | **No decision facts on the cards: no runtime, no tone/intensity.** The schema has no runtime field. | `prisma/schema.prisma` `model Movie` | "Do I have 3 hours for Schindler's List tonight?" can't be answered. It's a core "tonight" question. | Med |
| 7 | **The 31 categories form one flat, unordered wall** (newest first), with truncated titles ("Movies with a fuck ton of songs but…", "Smart People, Big Brains, Big…"). Search matches title only. | desktop-categories.png, `categories/page.jsx:13-27`, `category-card.jsx:319` | Finding a mood takes a full scan. Near-duplicate moods ("Time Does Weird Things" vs "Time Is a Lie") compete. Truncation hides the joke that sells the category. | Med |
| 8 | **Published dead ends and broken promises.** "Classics That Don't Need a Category" shows "No picks yet". "Rom-coms (but with problems)" shows #1 and #3 with no #2. | desktop-categories.png, `categories/page.jsx:39` (rank filter only) | It breaks the "exactly 3" contract on the main listing. Clicking in leads to an empty page. | Med |
| 9 | **The group back-navigation chain breaks.** Category → group → movie → back: the movie says "Back to Movies" but goes to the group. The group page then drops its own `from`, so "Back" goes to /categories, not the category. The group page also uses `from` unsanitised. | `groups/[slug]/page.jsx:34-41`, `movies/[slug]/page.jsx:316-326` | The user loses their place in the exact flow (trilogies) where they are most deeply nested. | Med |
| 10 | **Group pages lack decision info.** There is no rank, no angle label, no total runtime and no streaming per film. Group cards show only the first poster. | `groups/[slug]/page.jsx`, `group-card.jsx:389` | Committing to a trilogy is the biggest time decision on the site, and it gets the least support. | Med |
| 11 | **/movies is a 12-page catalogue that ignores the concept.** It sorts by year/title only. Cards don't show which mood or rank a film holds. The filters are collapsed. 16 films belong to no category. | desktop-movies.png, `movies/page.jsx:29-31, 107` | Browsing here is the Netflix scroll the homepage mocks. There is no path back into a mood from a card. | Med |
| 12 | **Mobile home: "Latest Movies" renders 6 full-width posters.** | mobile-home.png (8227 px tall) | Very long scroll on a secondary section. The footer and "View all" are buried. | Low |
| 13 | **The language switches.** "Où regarder" and the French aria-labels appear on an English site. Only the FR region is shown first. | `streaming-availability.jsx:32, 57` | Non-French visitors may not understand the most important section. | Low |
| 14 | **The no-poster state is a bare 🎬 on grey**, with no title in the poster area. | `movie-card.jsx:68-72`, `group-card.jsx:49-52` | A poster-less card reads as broken and looks empty in a ranked trio. | Low |
| 15 | **The About page is off-voice and off-concept.** It talks about "Top Picks... best of the best", "Dark UX" and the tech stack, and never explains the 3-picks/angle idea. | `about/page.jsx:16-21, 47-55` | It contradicts the homepage ("they're not my top 3"). It's a missed chance to teach users how to use the ranking. | Low |
| 16 | **Mobile hamburger sits right next to the logo**, not at the right edge. | `site-header.jsx:32, 65` (no `ml-auto`), mobile-contact.png | Unexpected placement. It's a small tap target next to the logo link. | Low |

## Improvement proposals (prioritised)

1. **Make contact real (#1).** POST the form to an API route (email or DB inbox in admin) and show an error state on failure. Until then, replace the form with a mailto link. Keep the logo under the form untouched.
2. **Always show a "Where to watch" block (#2).** If there are no links, say so in the site's voice ("Not on a platform I've checked. Rent it or ask your cousin with the hard drive.") and add a JustWatch search link for the title. Rename it to "Where to watch" and keep the FR group first (#13).
3. **Put platforms on the pick cards (#3).** Show small platform chips under the angle label on category and group cards. Include `streamingLinks` in the category query (`categories/[slug]/page.jsx:13-18`). Then "pick tonight" happens on one screen.
4. **Picks first on the category page (#4, #5).** Order it as title, then the first paragraph of the description, then The Picks, then "Why these three" (the rest of the description, collapsible or below the picks). Remove the genre filter from category detail.
5. **Add runtime, and optionally a one-word intensity, to Movie (#6).** It can be filled by the existing TMDB sync. Show "2h19" next to the year on the cards and the total runtime on group cards and pages (#10).
6. **Fix the "exactly 3" contract on listings (#8).** Hide categories with fewer than 3 ranked picks from public lists (admins already get a notice, `categories/[slug]/page.jsx:183-195`).
7. **Fix the group back chain (#9).** The group page should sanitise `from` and forward it (`/groups/x?from=<category>`). `getBackLabel` should handle `/groups/` ("Back to the trilogy"). Show rank and angle on the group page header (#10).
8. **Make the categories list scannable (#7).** Allow 2-line titles (drop `line-clamp-1`). Add 4-6 mood shelves or tags (Laugh, Cry, Think, Adrenaline, Comfort, Weird) as filter chips in place of the pick-genre filter. Widen search to category description and pick titles.
9. **Connect /movies back to moods (#11).** Show a "#2 in Fuck Romance…" line on each card (data already in `categories`). Add a "Not in a category yet" state or exclude those 16 films. Consider a sort by "most featured".
10. **Small fixes.** Cap mobile "Latest Movies" at 3, or use a horizontal scroller (#12). Show the title and year inside the no-poster placeholder (#14). Rewrite About in the homepage voice and explain #1/#2/#3 plus angle labels, without touching homepage copy (#15). Add `ml-auto` to the mobile menu trigger (#16).
