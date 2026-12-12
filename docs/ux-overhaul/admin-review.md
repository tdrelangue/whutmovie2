# Admin review (2026-12-12)

Walked through every admin screen signed in, on the local dev server against the live database. Read-only: nothing was saved, deleted or imported. "Fetch from TMDB" was tried once (preview only).

Every page loads without errors. The problems are about safety, silent failures and how hard things are to find.

## Already fixed on this branch

| # | Problem | Fix |
|---|---|---|
| 0a | 19 admin server actions (save/delete movie, category, genre, group, Data import…) never checked the session. The middleware only checks that a cookie named `whutmovie_session` exists, so any made-up cookie passed. The Data import's action ID is in public JavaScript, and it can overwrite movies and categories in bulk. | Each action now calls `requireAdmin()` (`src/lib/auth.js`); import returns "not signed in". |
| 0b | `/api/categories`, `/api/genres` (create, edit, delete) and `/api/movies` (create) had no auth at all, and sit outside the `/admin` middleware: anyone could delete a category with one request. | Writes now answer 401 unless signed in (tested); reads stay public. Nothing in the site or the whutmovie skill uses them. |

These stay exposed on the live site until this branch is deployed.

## Still to fix, most serious first

| # | Problem | Where | Effect |
|---|---|---|---|
| 1 | **No delete ever asks for confirmation.** One click removes a film (and its place in every category), a category, a group, a genre (unlinking up to 65 films), or a pick. On the movies list, Delete sits next to Edit on all 134 rows. | movies list, categories list, groups list, genres, category/group edit pages | Permanent data loss from a slip. |
| 2 | **Saving changes the page address.** Saving a movie or category regenerates its slug from the title, and `slugify` drops accented letters. 7 films and 3 categories would get a new URL on their next save (e.g. `les-bronzes → les-bronzs`, `spy-movies → are-you-the-double-agent-or-am-i`, `benjamin-button → the-curious-case-of-benjamin-button`). | `updateMovie`, `saveCategory`, `src/lib/slugify.js` | Shared links and search results break after fixing a typo. |
| 3 | **Failures are silent, or show false success.** Adding a movie whose title already exists shows "✓ Movie added successfully!" though nothing was created. Saving a movie with a duplicate title, or a category edit that fails, does nothing with no message. | `createMovie`, `updateMovie`, `saveCategory` | You think it worked. |
| 4 | **"Export" isn't a full backup.** It leaves out movie groups, which categories are group categories, riddles, posters and runtimes. Importing it can't rebuild a group category. Import also replaces a category's picks with whatever is in the file, so an old export silently reverts picks. | `/api/admin/export`, `admin/data/actions.js` | False sense of safety. |
| 5 | **Two menus that disagree.** The top bar has Dashboard, Movies, Categories, Groups, Data, Riddles; Genres and Users are only on the dashboard cards, which in turn don't list Groups, Data or Riddles. | `admin/layout.jsx`, `admin/page.jsx` | Pages are hard to find. |
| 6 | **The movies page is 24,673 px tall.** The add form and a quick-add-genre box come first; the 134-film list sits under them. | `/admin/movies` | Lots of scrolling to reach a film; delete buttons everywhere. |
| 7 | **Picking a film means scrolling a 128-item dropdown**, with no search. Adding a pick at a rank that's taken silently deletes the current pick. A movie's categories can only be changed from the category page; on the movie page they're read-only. | category and group edit pages | Slow, and easy to overwrite a pick. |
| 8 | **Accessibility.** Genre checkboxes are announced by their database ID ("cmkpirm0r0001…") instead of the genre name. Several inputs have only a placeholder as label. | movie forms | Screen readers read gibberish. |
| 9 | **Users page clutter.** The "Password Hash Generator" is a plain text field (the password shows on screen) and duplicates "Change Password"; the Prisma Studio card is a command to copy, not a tool. | `/admin/users`, dashboard | Noise; password visible. |

## Checked and fine

- Riddle actions already checked the session (`asAdmin`).
- The users page is protected through its API routes.
- The new **Runtime** field shows on the movie edit page, and "Fetch from TMDB" brings it in ("4 min" for Zombinladen, which your summary calls a 5-minute fake trailer, so that's right).
