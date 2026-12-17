# Plan: "Question pour une Boisson" as a hidden page in WhutMovie

Status: **draft, waiting for Thomas's approval.** Nothing is built yet.

## 1. What exists today

| | WhutMovie (`whutmovie2`) | Question pour une Boisson (`F:\Question pour une boisson`) |
|---|---|---|
| Stack | Next.js 16, React 19, Tailwind 4, Prisma/Postgres, deployed on Vercel | Vite + React 18, plain CSS, no git repo |
| Data | Movies, categories, groups, admin users and sessions | Nothing on a server. Saves live in `localStorage`, with JSON export and import (`qpub-<name>.json`) |
| Server-side code | Route handlers, admin session auth | Vite dev-server middlewares only: `/upload/image`, `/upload/video`, `/download/video` (yt-dlp). They **only exist while `npm run dev` runs locally** and can't run on Vercel. Six Degrees already uses Vercel functions (`api/sixdegrees/*`) |
| Code that's actually used | n/a | `App.jsx`, `admin/`, `game/`, `sixdegrees/`, `utils.js`. **Not used:** `views/`, `components/`, `context/`, `mediaStore.js` (I won't port these) |

## 2. The YouTube delay: diagnosis and proposed fix

From `game/VideoBox.jsx`, the delay has three causes that add up:

1. **A new YouTube player is created each time a question appears.** The iframe, the YouTube player script and the first video bytes all load only when the question is shown, so the screen shows "Chargement…" or nothing.
2. **There's a fixed 4-second blind cover.** After YouTube starts playing, an opaque shield stays up for `BRAND_FLASH_MS = 4000` to hide YouTube's title toast. Players see nothing for 4 s, and this happens again on every resume.
3. **Buffering starts only when you press play.** Nothing loads ahead of time.

Proposed fix, with no downloads:

- **Hide YouTube's title and logo by cropping, not by waiting.** Render the iframe about 120–135% larger than its frame, with `overflow: hidden` and `pointer-events: none`. The top title bar and the bottom-right logo then fall outside the visible frame, and hover can never reach YouTube. That removes the 4-second shield. Our own cover stays only while the video is paused or not started, because YouTube's paused screen shows the title.
- **Pre-warm the next video.** While the current question is on screen, create the next question's player hidden. It plays muted for a moment to buffer, then pauses at 0:00. When the question starts, we seek to 0, unmute and play, so the image is there almost instantly.
- **Start the timer on the real "playing" signal.** The countdown timer stays tied to the player's actual "playing" event, as it is today, so it never runs while nothing is visible.

**This is a hypothesis until it's tested on real videos**, so it's Phase 0: a small test page and a go/no-go on your side before porting everything.

**Fallback if Phase 0 fails:** "Use a file from this computer". You attach an .mp4 already on the host laptop. It's stored in the browser (IndexedDB), never uploaded to a server and never written into the database. The game file records only the file's name, so a game loaded on another computer asks you to re-attach it. This is the same mechanism planned for image uploads (see §4).

## 3. Where it lives in WhutMovie

- **Hidden route**, for example `/qpub`, with the exact slug up to you. It isn't linked anywhere, is marked `noindex`, and is left out of `robots` and the sitemap.
- The game is ported as client components under `src/app/<slug>/`. Its CSS is scoped under one wrapper class, so it can't clash with WhutMovie's Tailwind styles, and the reverse.
- **Phone pages:** `/<slug>/join/<ROOM>` for players and `/<slug>/host/<ROOM>?k=<secret>` for the presenter.
- **Six Degrees:** its 5 TMDB functions become Next route handlers under `/api/qpub/sixdegrees/*`. They reuse WhutMovie's existing `TMDB_API_KEY`. (Bring it along or not? See question Q4.)
- The yt-dlp and multer upload middlewares are **removed**. Vercel can't run them, and the point of this work is not to need them.

## 4. Saving: files only, no database for now

- **No Prisma model and no migration in this work.** Saving a game to the database is on hold, as you said.
- The **game file** stays the primary save format, kept compatible with the existing `qpub-*.json` (`{ name, savedAt, data: { teams, rounds, drinkingMode, pointSettings, drinkRatios, layouts } }`). I'll add a `version` field so later formats can stay compatible.
- **Opening your old saves:** questions with a YouTube `link` use it directly. Questions that point only to an old local path (`/videos/x.mp4`) are flagged "video missing: paste a link or attach a file".
- The browser quick-save list (`localStorage`) stays as a convenience. It's local to the browser, not the database. (Keep it or not? See question Q3.)
- **Images** (posters): paste a URL, or pick a file stored in the browser (IndexedDB), the same way as local videos. Small images can be embedded in the game file so it stays self-contained.
- **Future work, not in this plan:** a WhutMovie account that keeps every version of a game. The admin "save to database" button won't exist yet. The extension point is noted in the code, nothing more.

## 5. Phones: QR code and live connection

### Connection

The laptop running the game is the **single source of truth**. It holds all game state, applies the phones' actions and sends the state back to every phone.

Vercel can't hold live connections open itself, so we need a messaging service. Options:

| Option | Pros | Cons |
|---|---|---|
| **Ably, free tier (recommended)** | Reliable on Wi-Fi and mobile data. 200 connections and 6M messages a month is plenty. A WhutMovie route issues short-lived tokens, so the key never reaches the browser | You create a free Ably account and add `ABLY_API_KEY` in Vercel |
| PeerJS (direct peer-to-peer WebRTC) | No account and no key | Uses a free public server. Fails on some networks (4G behind a strict NAT, venue Wi-Fi) unless we pay for a relay server. Risky at a party |
| Supabase Realtime | Free | Only worth it if WhutMovie's database is already on Supabase |

Nothing goes to the database. A room exists only while the game laptop is open.

### Lobby (before the game, like Kahoot)

- The game screen shows a **room code and a player QR code**.
- The admin screen shows a **separate presenter QR code** carrying a secret key, so a player can't take over presenter controls.
- **Player phone:** enters their team name (creates the team, or joins it if it already exists), then sees "Waiting for the game to start…" with their team colour.
- **Presenter phone:** sees teams as they join, can add, rename and remove teams, and decides which teams play. Then **Start game**.
- **One phone in total works:** if nobody else joins, the presenter enters every team themselves.

### During the game

| Situation | Player phone | Presenter phone |
|---|---|---|
| Multiple-choice question (`synopsis-mc`, `clip-mc`) | A/B/C/D buttons. The first tap counts as their team's buzz plus answer | Pick a team, then an answer (one-phone mode), or watch team answers arrive |
| Open question / buzzer types (`synopsis`, `clip`, `countdown`, `trailer-duel`) | "The presenter is handling this question" | Pick which team buzzed, mark correct or wrong, reject a buzz |
| Video playing | Not affected | **Pause / resume**, which pauses the video and the timer together (new: the countdown timer can't be paused today) |
| Between questions | Score and "Next question…" | Start question, Next, skip to answer |

The laptop's own controls keep working, and you can mix the laptop and the presenter phone.

## 6. Technical changes needed

- **One game-state module.** The ~20 `useState` calls in `App.jsx` become one `useReducer` (`gameReducer.js`) driven by actions such as `startQuestion`, `buzz`, `judge`, `pause` and `advance`. The laptop's buttons and the phone messages then go through the same code path. This is the one real refactor, and it's what makes phones possible.
- **One message format** (`protocol.js`): laptop → phones `state` (only what phones need, **never the correct answer**); phones → laptop `join`, `answer`, and presenter commands. The laptop checks every message.
- **Pausable timer** in `CountdownQ`.
- **QR codes** with the small `qrcode` package.

## 7. Phases (each one checked before the next starts)

| Phase | Content | Done when |
|---|---|---|
| **0. YouTube test** | Test page with crop + pre-warm on 5–10 of your real videos | You confirm on the Vercel preview: image near-instant, no title/logo visible. **Go/no-go**, otherwise fallback from §2 |
| **1. Port** | Hidden route, scoped CSS, game state in one reducer, file save/load, YouTube player from Phase 0, Six Degrees routes, no yt-dlp | A complete game runs on the preview using one of your old save files, laptop only, behaving as today |
| **2. Rooms + players** | Ably token route, room, QR, player lobby, multiple-choice answers from phones | 2 real phones on 4G and Wi-Fi join, answer, and scores update |
| **3. Presenter phone** | Presenter QR + key, team management, pause video/timer, judging, one-phone mode | A full game played with only your phone, plus a mixed game (teams on phones + presenter) |
| **4. Finish** | Tests (game reducer, scoring, message checks; one browser test: laptop + 2 phones), code/security/accessibility review, mobile design pass | Reviews clean, and you approve the design on the preview before anything is merged into `master` |

The design work is shown to you on the Vercel preview early (phone screens after Phase 2's first screens), not at the end.

## 8. Decisions so far (2026-12-11)

- Live connection: **Ably**.
- Two-choice questions (Real film/Parody, trailer duel): **buttons on phones**, like multiple choice.
- Browser quick-saves: **keep**.
- How to find it: secret URL **plus a hidden trigger, more elaborate than a click sequence**. The design is still open.
- Six Degrees: **included** in the hidden page.
- Access: **anyone** who finds the page can open the game screen, no login.

## 9. Original questions

1. **Ably:** OK to use Ably (you create a free account and give the key to Vercel)? Or try PeerJS with no account, knowing it's riskier?
2. **A/B questions** (Real film/Parody, trailer duel): treat them like multiple choice on phones (two buttons), or keep them presenter-only as "open" questions for now?
3. **Browser quick-saves** (the existing in-browser list): keep them alongside game files, or files only?
4. **Six Degrees:** bring it into the hidden page too, or leave it out for now?
5. **Access:** the hidden URL is open to anyone who knows it (players' phones must be open anyway). Or do you want the game screen itself to require WhutMovie admin login?
6. **Slug and easter-egg trigger:** just a secret URL, or also a hidden trigger on the site (e.g. a key sequence or clicking the logo 5 times)?

## 10. Easter egg path (decided 2026-12-11)

- **Homepage:** rewrite the "exactly 3 films" paragraph (Option A). After "You wanna watch a movie, I tell you WhutMovie!", add "Now grab a 🍺 and a bucket of 🍿" with beer and popcorn icons that are quietly clickable.
- 🍺 and 🍿 each open a riddle page: a famous movie described badly. Solving both unlocks riddle 3, then the unlock page, then the game.
- Riddles are picked at random from pools. Progress is saved on the device. **No hints.** Answers are matched loosely (capitals, accents, "the", small typos) and hashed so view-source doesn't spoil them.
- **Game interface in French and English** (language switch).
- Riddle text needs Thomas's approval before it ships.
- Progress is kept in a **cookie**. A server route checks the answers, so the answers never reach the browser, and sets the cookie. Once everything is unlocked, the homepage (rendered on the server) shows a **direct button to the game**.
- Wrong answers get a rotating snarky line and no clue.

## 11. Phase 0 result (2026-12-11)

- The picture appears 0.28 s after Start, versus 4.54 s with the old player, on Thomas's real videos.
- **Crop zoom defaults to 1.35×**: Thomas tested it on the preview, and nothing of YouTube shows at that zoom. It's an **adjustable game setting** (saved with the game) that anyone hosting can change.
- YouTube shows a small pause symbol in the middle for ~3 s after any start or resume, and no API call avoids it. The 🍺 badge can cover it.
- Video `NxlNbcGhCXY` is no longer on YouTube.

## 12. Phase 2 result (2026-12-11)

- **Room:** "📱 Téléphones" in the game's top bar opens the lobby: QR code, 5-letter room code, teams as they join, phones per team. A reload of the laptop tab keeps the same room.
- **Security:** the laptop holds a random host key; the room code is derived from it with a server secret, so only that laptop can publish the game state. Phones can only read the state and send answers. The laptop checks every message (known phone, current question, open question, valid choice). The right answer is only sent to phones once it's revealed.
- **Phones** (`/post-credits/play?r=CODE`): enter a team name or tap an existing team, wait in the lobby, then answer. Multiple choice and A/B (Vrai film/Parodie, trailer duel) are buttons; countdown is a BUZZ button and the presenter judges as before.
- **Rule chosen for phone answers:** a phone answer is a buzz that carries its answer. The first team to answer takes the hand and is judged at once; later answers are ignored. Laptop buzz buttons still work alongside phones. **Confirmed by Thomas (first answer wins, not Kahoot-style).**
- **Without `ABLY_API_KEY`:** development falls back to tabs of one browser (test mode); production shows "Connexion des téléphones indisponible".
- Tested in the browser with a laptop tab and a phone tab (plus a simulated second phone): join, case-insensitive team match, all four question kinds, wrong answers, countdown reject and re-buzz, two answers sent at the same instant (only the first counts), stale or invalid answers ignored, end ranking. **Not yet tested over real Ably** (no key yet) **nor on real phones.**

## 13. Phase 3 result (2026-12-11)

Presenter phone at `/post-credits/host`, reached through a second QR code in the lobby ("🎤 QR du présentateur", hidden behind a button, with a warning not to show it to players).

- **Access:** the presenter key is `HMAC(room)`, only given to the laptop. It travels after the `#` of the QR link (never sent to the server in a URL), is kept in the tab's sessionStorage and removed from the address bar.
- **Channels:** `pstate` (laptop → presenter, includes the answers) and `cmd` (presenter → laptop). Players' tokens can't read `pstate`.
- **The laptop stays the source of truth:** every presenter command is checked against the current phase before it runs.
- **Presenter can:** add / rename / remove teams (remove only before the game), launch, start each question, play / pause / resume the video, pause the countdown (video and points stop together; a "Reprendre" button also shows on the laptop), pick the duel trailer, mark who buzzed, judge (right answer highlighted), reveal, play the trailer after the answer, go on, see the final ranking, start a new game.
- **Tested over real Ably:** full game from the presenter phone alone (clips, countdown with pause/resume, MCQ, duel); mixed game with a player phone answering while the presenter runs the game.
- **Ably change:** the account uses MAU pricing, which refuses the old `ably` package (error 40168). Switched to `@ably/pubsub-device` (browsers) and `@ably/pubsub-server` (token route). Each token now carries a client ID unique to its room (`host-ROOM`, `presenter-ROOM`, player id).
- **Not tested yet:** real phones on 4G / another Wi-Fi.

## 14. Easter egg path result (2026-12-11)

- **Homepage:** Option A paragraph, then "Now grab a 🍺 and a bucket of 🍿." The two emojis link to `/post-credits/beer` and `/post-credits/popcorn` (they tilt a little on hover).
- **Riddles:** pools of 5 per door (approved text). One is picked at random on each visit. `/post-credits/door` (the last door) stays locked until both are solved, then `/post-credits/unlocked` leads to the game.
- **Answers are checked on the server** (server action) and never reach the browser. Matching ignores capitals, accents, punctuation and a leading article; titles of 5–8 characters forgive 1 typo, longer ones 2, short ones (Up, Oz…) must be exact. French titles count too (Là-haut, Le Roi Lion, Un jour sans fin…).
- **Wrong answers:** a rotating snarky line, never the same twice in a row, no clue.
- **Progress:** cookie `qpub_egg` for a year. The homepage stays a cached static page, so the "🍺 Question pour une Boisson" shortcut is added by the browser after load once everything is solved (it can pop in a split second late). The cookie isn't signed: faking it only reveals a link to a page anyone can open.

## 15. French / English result (2026-12-11)

- **Every screen has an FR / EN switch:** laptop (top bar), players' phones and the presenter's phone (header). Each device keeps its own choice in the browser; the first time it follows the device's language (French if the device is in French, otherwise English).
- **How it works:** the French text is the key and `src/qpub/i18n/en.js` holds the English. A text missing from that file simply shows in French. Adding a language later means adding one more file like `en.js`.
- **What is not translated:** what the host types (round names, questions, team names, answer labels), the riddles and the homepage. Default answer labels ("Real movie" / "Parody", "Trailer #1 / #2") follow the laptop's language when the round is created, and switching the round type swaps them whichever language they were made in.
- **Duel on phones:** the phone now writes "Which trailer is the real one?" and the trailer labels itself, so a French phone and an English laptop each show their own language.
- **Tested in the browser:** laptop in English and French, a duel played with an English presenter phone and a French player phone, answer scored on all three, end screens.

## 16. Phase 4 result (2026-12-11)

- **Tests:** `npm test` runs 98 unit tests (game flow, scoring, phone and presenter messages, saves, riddles, room tokens, rate limit, missing English texts). `npm run test:e2e` plays a full game in Chrome with a laptop and two phones (local mode, no Ably) and checks a wrong room code.
- **Game flow:** moved out of the laptop screen into one pure function (`src/qpub/game/game-flow.js`), so every rule is tested without a browser.
- **Security fixes:**
  - A phone can only speak for itself. Over Ably the laptop checks that each message comes from the client its token was made for, and phones no longer receive the other phones' ids (each phone is listed by a short tag of its id).
  - Once the game has started, a phone can't change team. The laptop remembers at most 100 phones.
  - The token route and the Six Degrees routes refuse more than 40 / 120 calls a minute from one address (per server instance: it slows a script down, a Vercel firewall rule would be the stronger version). This protects the 500 monthly Ably clients and the TMDB quota.
  - The Phase 0 lab page (`/qpub-lab`) only exists in development.
- **Code fixes:** leaving fullscreen when the countdown question ends; an old "playing" report no longer starts the countdown clock early; a blocked YouTube script shows an error instead of loading forever; a late save load can't overwrite newer rounds; Six Degrees shows an error with "Réessayer" instead of freezing; switching to Admin or Six Degrees pauses the countdown; the countdown redraws 10 times a second instead of 20.
- **Accessibility fixes:** screen readers hear what changes on the players' phones (question open, who has the hand, result, end); phone and presenter pages declare their language; grey text is now readable (contrast 4.5:1 or more); dialogs close with Escape and keep the keyboard inside; icon buttons have names; team rename works with the keyboard; less motion when the device asks for it; right / wrong answers on the TV also show ✓ / ✗, not only colours.
- **Phone design pass (375 px):** long team names no longer push the score off the phone header; the presenter header no longer wraps; "Round 1 · Round 1" is said once. Screenshots: `tests/design/shots.spec.mjs` (run with `npx playwright test -c playwright.design.mjs`, `SHOTS_DIR` set to a folder).
- **Accepted, not changed:** a 5-letter room code (with the rate limit, guessing a room's host key takes years); the Ably key also signs room codes (a separate secret is optional); posters from an imported save can point to any https address.
- **Still to do:** Thomas approves the design on the Vercel preview; a game on real phones over 4G; `ABLY_API_KEY` set in Vercel production.

## 17. Account saves, admin only (2026-12-11)

Thomas's call: saves can be linked to an account, but **only for people signed in to the site's admin** (today just him). No sign-up, and no "connect" button in the game: accounts for everyone come later.

- **How the game knows:** it asks `GET /api/qpub/saves`. Signed in at `/admin/login` (the `whutmovie_session` cookie) → the account saves appear; anything else (signed out, server error, table missing) → nothing account-related shows, the game works as before.
- **What appears when signed in:**
  - in the saves dialog, an "On my account" list (load, delete) above the browser saves;
  - a ☁ button on each browser save to send it to the account;
  - "Also on my account" in the save prompt, ticked by default.
  The browser copy is always made, and if the account save fails a message says so.
- **Database:** new table `QpubSave` (name, game data as JSON, owner = `AdminUser`, deleted with the user). Migration `20261211000000_add_qpub_saves`, additive only. Applied to the db.prisma.io database on 2026-12-11 (`prisma migrate deploy`).
- **Server checks:** every query is limited to the signed-in user, so one admin can't read or delete another admin's saves. A change must come from the site itself (Origin header), so another site can't use the session cookie. The game data is checked like an imported file. At most 4 MB per save and 200 saves per account.
- **Tests:** route tests (signed out → 401, other site → 403, saves scoped to the user, bad saves refused) and a browser test with the API faked: save with the box ticked, load from the account, and with no session no account or sign-in shows.
- **Still to do:** try it signed in on the preview. Note: the database also lists an old migration from commit b317f26 (`20260428200000_add_category_type_and_group_ranks`, never on master); harmless, but `prisma migrate status` reports it.

## 18. The last door moves to the contact page (2026-12-11)

Thomas's call: the riddles no longer lead to each other.

- A solved 🍺 or 🍿 riddle now only says it's solved, with "Back to the movies". There's no link to the other riddle or to the last door.
- Once both are solved on a browser, a small WhutMovie logo appears on the contact page, under the form. It leads to the last riddle (`/post-credits/door`), and nothing else on the site does.
- The contact page stays a static page: the logo is added by the browser after load, from the `qpub_egg` cookie, like the homepage shortcut.

## 19. Riddles edited from the admin (2026-12-11)

Thomas asked to add, change and remove the riddles himself.

- The riddles move into a new `QpubRiddle` table (door, text, accepted answers). The migration `20261211100000_add_qpub_riddles` creates it and copies in the 15 riddles that were in the code.
- `/admin/riddles` (link "Riddles" in the admin menu, signed-in admin only) lists them by door. Each can be edited or deleted, and each door has an "Add riddle" form. Answers go one per line.
- A door can't be emptied: deleting its last riddle is refused.
- If the table can't be read (not migrated yet, database down), the riddle pages use the riddles still kept in `src/lib/qpub-riddles.js`, so the egg never breaks.
- Every action checks the admin session itself, the riddle id and what was typed (length, at least one answer with letters).

## 20. Film card and trailer with the answer (2026-12-17)

Thomas asked to show a film's trailer or image with the right answer, and to find them on TMDB.

- **Editor:** every question type has an optional "Fiche du film". Search a title on TMDB, pick the film: its poster, title, year, director and length are kept in the question (`film`), and its best trailer fills the trailer link. Image (poster, still, none) and trailer (any on TMDB, or none) can be changed. A trailer link typed by hand is never replaced.
- **Trailer choice:** the game's language first, then the film's own; trailers before teasers.
- **Answer screen:** the trailer now plays in the large zone with the card beside it. Before, it sat in the small bottom zone and was cut off. A card alone goes under the question. The countdown had a trailer field that was never shown; it is now.
- **Routes:** `/api/qpub/films?q=` and `/api/qpub/films/[tmdbId]`, rate-limited with the Six Degrees ones. Phones never receive the film.
- **Bug fixed:** "Révéler sans buzz" was drawn off screen, because its `skip-link` class is also the site's hidden accessibility link. It is now `reveal-link`.
- **Multiple choice:** the verdict names the right option once ("B · Là-haut") instead of repeating the whole list, and the film's card takes the options' place. The next button sticks to the bottom of its zone.
