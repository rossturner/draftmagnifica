# Architecture and development practices

How Draft Magnifica is put together, how a request flows through it, and the practices the code follows. The site's pages aren't built yet: everything here describes the Worker and API. [README.md](../README.md) has the commands, database workflow and deployment steps.

## The shape of the system

One Cloudflare Worker serves everything, on the free plan:

- Requests to `/api/*` go to a Hono app (`worker/index.ts`).
- Everything else is the React single-page app in `src/`, served as static files. The SPA fallback means `/game/{id}` loads the app, which then calls the API.

Storage is one D1 database (SQLite). Configuration lives in `cloudflare.config.ts`, used by the `cf` CLI. Secrets are `LINK_SECRET` and the Google and Discord client IDs and secrets (see `.dev.vars.example`).

Free-plan limits shape the code: 10 ms of processor time, 50 subrequests and 50 D1 queries per request, 100 bound parameters per D1 query, and 100,000 requests a day. That last one is why pages never poll.

## Layers

Each layer depends only on the ones above it in this table.

| Layer | Files | Responsibility |
|---|---|---|
| Draft rules | `worker/draft/` | Pure functions over an in-memory `Game`. No database, HTTP, clock or randomness. |
| Storage | `worker/db/` | Load a whole game, insert a new one, save the differences between two versions. |
| Sign-in | `worker/auth/` | Hashing and constant-time comparison, Google and Discord OAuth, organiser sessions, player link keys. |
| Request context | `worker/context.ts` | Per-request database handle, signed-in organiser, session cookie. |
| Access | `worker/game-access.ts` | Who is asking about a game, and the load-change-save path. |
| Routes | `worker/routes/` | HTTP routes (`auth.ts`, `games.ts`) and input schemas (`validation.ts`). |

### Draft rules (`worker/draft/`)

- `model.ts`: the types (`Game`, `Player`, `Settings`, `Catalogue`), `Chance` (the only source of randomness), `GameError` with codes `invalid`, `conflict`, `not_found` and `forbidden`, and `shuffle`.
- `limits.ts`: player counts by expansion, ranking length, faction pool, set sizes and available colours.
- `assign.ts`: giving out factions (random priority order, non-banners first, each takes their highest free faction) and colours.
- `game.ts`: every change that can be made to a game, such as `createGame`, `startDraft`, `submitBan`, `submitRanking`, `submitPick` and `addPlayer`. Each takes a `Game` and returns a new `Game`. Stage changes all go through one internal `advance` function.
- `view.ts`: `viewGame(game, actor, catalogue)`, which builds what one person may see.

`updateGame` applies the whole game form (details, settings and the list of players) before the draft starts, so the edit page saves in one `changeGame` and a refused change leaves the game as it was.

With `speakerMode` set to `draft`, `lowestChoice` gives the token to the player who got their lowest choice of faction when factions are assigned. A player left without a faction counts as lower than any ranked choice, and a tie goes to the player latest in the random draw. A player who joins later never takes the token. When the speaker is removed, `lowestChoice` runs again over the remaining players.

Rule functions never mutate their input. They return the same `Player` object for every player they don't change, because storage uses object identity to work out what to write.

### Storage (`worker/db/`)

- `client.ts`: `createDb` (Kysely over D1) and `runBatch`, which runs compiled Kysely queries as one D1 batch, which is one transaction.
- `catalogue.ts`: loads expansions, factions and colours. `cachedCatalogue` keeps them for the life of the Worker isolate, because they only change with a migration and a deploy.
- `games.ts`: `loadGame`, `listGames`, `insertGame` and `saveGame`.
- `types.ts`: generated from the migrations by `npm run db:types`. Never edit it by hand. A text column limited by `CHECK (column IN (...))` becomes a union of those values, so a wrong stage or method fails to compile. Keep such checks on the column's own line, in that form, for the generator to find them.

`saveGame(before, after)` writes only what changed:

1. The first statement updates the game row and sets `version` to `CASE WHEN version = <loaded version> THEN version + 1 END`. `version` is `NOT NULL`, so if someone else saved first the statement fails, the whole batch rolls back, and `saveGame` throws `StaleGame`.
2. Players are found as changed by identity (`!before.players.includes(p)`), then upserted.
3. Each per-player table that differs is rewritten for the changed players only, in inserts chunked to stay under 100 bound parameters.
4. If the game row was deleted meanwhile, it throws `GameError('not_found')`.

`insertGame` uses the same trick for the 50-game limit: the new row's `version` is `NULL` when the organiser already has 50 games, so two simultaneous creates can't both succeed.

`listGames` reads an organiser's games with their `playerCount` and `doneCount` (how many players have finished the current stage) in one query, whatever the number of games.

### Access and the request path (`worker/game-access.ts`)

Every route under `/api/games/:gameId` except `/enter` runs one of two middlewares, before validating the body:

- `access('anyone')`: loads the game (`findGame`) and identifies the caller (`actorIn`). The caller must be this game's organiser or hold a valid player cookie.
- `access('manager')`: the same, then `requireManager`, so only the organiser gets through.

`actorIn` returns an `Actor`: `{ organiser, playerId }`. The organiser wins if they're signed in, even when they also hold a player cookie. If they play in their own game, `playerId` is their seat.

Every change goes through `changeGame(c, change)`:

1. Load the game (the middleware's copy on the first attempt).
2. Identify the actor again and run the rule function.
3. `saveGame`. On `StaleGame`, reload and run the rule again, once. A second failure answers 409 "Someone else changed the game. Try again." Two attempts keep the worst case under 50 D1 queries.

Because the rule can run twice, rule functions must have no side effects. Randomness comes from `chance` in `game-access.ts`, backed by `crypto.getRandomValues`, so each attempt draws afresh.

Routes that change a game answer with the caller's `viewGame`. Organiser-only changes go through `manage`, which also calls `requireManager` inside the change, so it is checked against the fresh game on every attempt.

### Secrecy

`viewGame` is the only thing that describes a game in a response. What it reveals:

- Bans: after the banning stage ends.
- Other players' rankings and colour rankings (ban and rank): only when the game is ready.
- Results: from the leftover stage onwards.
- Dealt sets: if the organiser made them visible, otherwise once that player is settled.
- Picks: only as results, once the game is ready.
- Before then, others see only who has submitted, and whether the organiser submitted for them.

This holds for the organiser too. An organiser who submits for a player can't see what they submitted.

## Identity and links

**Organisers** sign in with Google (`openid profile`) or Discord (`identify`), using the authorisation code flow with PKCE and no outside auth service. No email address is ever requested or stored. The same person on Google and Discord is two separate organisers. A session is a random 32-byte token in an HttpOnly cookie, `session`, lasting 30 days. Only its SHA-256 hash is stored. Signing in again revokes the previous session. A successful sign-in lands on `/games`. Cancelling at the provider returns to `/`, and any other failure to `/?sign-in=failed`.

`DELETE /api/auth/me` deletes the signed-in organiser. The schema's cascades remove their identities, sessions and games.

**Players** have no accounts.

- A player's link is `/game/{gameId}?key={playerId}.{hmac}`. The HMAC signs `player-link:{gameId}:{playerId}:{linkVersion}` with `LINK_SECRET`, and nothing about it is stored.
- The page posts the key to `/api/games/{id}/enter`, which checks it with `sameText` and sets the cookie `player_{gameId}`, valid for 400 days. The game page (still to be built) then removes the key from the address bar.
- Resetting or replacing a player raises `linkVersion`, which cancels the old link and cookie at once.
- One browser can be a player in several games, because each game has its own cookie.
- A cookie that no longer checks out is deleted.
- The response to entering has a `switched` field, true when the browser was already remembered as a different player of the same game, so the page can say who it is now playing as.
- An organiser who opens a player's link stays the organiser. To act as that player, open the link in a private window.

All cookies are `HttpOnly`, `Secure`, `SameSite=Lax`, `Path=/api`. Every API response sends `Cache-Control: no-store` and `Referrer-Policy: no-referrer`, and pages send `no-referrer` through `public/_headers`, so player keys don't leak through the Referer header. `hono/csrf` refuses cross-site requests that change things.

## Data model

All tables are `STRICT`, and every value has a typed column. JSON is never stored, in any table or column. Booleans are `INTEGER` 0 or 1, timestamps are ISO-8601 UTC text, and planned dates are `YYYY-MM` or `YYYY-MM-DD`.

- **Reference data:** `expansion`, `faction` and `colour`, with a faction's preferred colours, loaded by `migrations/0002_reference_data.sql` from [the game reference](twilight-imperium.md).
- **Organisers:** `organiser`, `organiser_identity` (one per provider account) and `organiser_session`.
- **Games:** `game` (settings, stage, speaker, note, `version`), `game_expansion`, `draft` (method and dealt-set options) and `player` (name, seat, link version, flags).
- **Choices:** `ban`, `ranking`, `preference` (ranked factions), `colour_preference`, `dealt_faction` and `assignment` (results). A removed player's revealed ban stays, with `player_id` set to NULL.

Constraints enforce the rules the database can hold:

- one ban per player
- no faction or colour twice in a ranking, or in one game's results
- one pick per player
- a ban or result always belongs to its player's game

The speaker is a deferred foreign key, so one save can set a speaker who is inserted in the same batch.

## Errors

Rule and access code throw `GameError`. `worker/index.ts` maps the codes to status codes:

| Code | Status |
|---|---|
| `invalid` | 400 |
| `forbidden` | 403 |
| `not_found` | 404 |
| `conflict` | 409 |

Every error body is `{ "error": "<message to show the user>" }`. Input that fails validation also carries `"field"`, the name of the part of the request body that was wrong, and gets the schema's own message. Input no page could send, and any `HTTPException` (for example a body that is not JSON, or a cross-site request refused by the CSRF check), answer "The page sent something the site cannot accept. Reload the page and try again." Unexpected errors are logged and answer a generic 500 saying "Something went wrong."

Messages are shown to people as they are, so they follow the site's wording standard: plain statements, no contractions, "hand" for the factions a player is dealt, and "choose from a hand" for the method the code calls `dealt_sets`.

## Testing

Tests run with Vitest inside the Workers runtime (`@cloudflare/vitest-plugin`), against a real local D1 with every migration applied (`test/setup.ts`). Only Google and Discord are faked. Test files mirror the code:

- `test/draft/`: the rules as plain functions. `support.ts` and `fixtures.ts` build games at any stage with a seeded `Chance`. This is where the draft's guarantees are pinned down, including the design's worked example and the check that a dishonest ranking never beats an honest one.
- `test/db/`: storage, the schema's constraints and the reference data.
- `test/api/`: the Worker through `fetch`, as a browser would call it. `browser.ts` keeps cookies per simulated browser, and `game-setup.ts` creates a game with an organiser and players who have entered through their links. These cover secrecy at every stage, simultaneous submissions, retries, links and sign-in.

Write the failing test first, and watch it fail for the expected reason before writing the code. Test output should be clean, so silence expected `console.error` calls.

## Practices

- **Before committing:** run `npm test`, `npm run lint` (oxlint) and `npm run build` (which typechecks).
- **TypeScript:** `strict: true` everywhere. Local imports include the `.ts` extension.
- **SQL:** values reach SQL only through Kysely, never by building strings.
- **Secrets:** compared with `sameText`, which is constant-time.
- **Spelling:** British, in names and messages (`colour`, `organiser`).
- **Comments:** only where the code can't be understood without one.
- **Migrations:** add a new numbered file, then run `npm run db:types` and `npm run db:migrate`. Never edit a migration once merged, and never put `BEGIN` or `COMMIT` in one. Each migration must work with the code already running, because migrations are applied just before new code goes live.
- **CI** (`.github/workflows/ci.yml`): on every pull request and push to `main`, it checks that merged migrations are unchanged, that the database ID matches across `cloudflare.config.ts`, `package.json` and the GitHub variable, and that the generated types are current. It then runs lint, the tests and the build. On a push to `main`, once `D1_DATABASE_ID` is set, it applies migrations and deploys.
- **Pages:** fetch when the page opens, when the tab becomes visible again, after a submit, and on a refresh button. Never on a timer.
- **Design documents:** `docs/superpowers/` holds working documents for each piece of work. Nothing outside that folder refers to them, so durable knowledge belongs here, in the README, or in the game reference.
