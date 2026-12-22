# Architecture and development practices

How Draft Magnifica is put together, how a request flows through it, and the practices the code follows. The Worker and API come first below, then the pages. [README.md](../README.md) has the commands, database workflow and deployment steps.

## The shape of the system

One Cloudflare Worker serves everything, on the free plan:

- Requests to `/api/*` go to a Hono app (`worker/index.ts`).
- Everything else is the React single-page app in `src/`, served as static files. The SPA fallback means `/game/{id}` loads the app, which then calls the API.

Storage is one D1 database (SQLite). Configuration lives in `cloudflare.config.ts`, used by the `cf` CLI. Secrets are `LINK_SECRET` and the Google and Discord client IDs and secrets (see `.dev.vars.example`).

Free-plan limits shape the code: 10 ms of processor time, 50 subrequests and 50 D1 queries per request, 100 bound parameters per D1 query, and 100,000 requests a day. That last one is why pages never poll. Live updates use a Durable Object, which has its own limits: see "The live connection".

## Layers

The rule layers at the top (draft, boards and maps, Milty, Twilight's Fall and play) import from one another, sometimes in both directions, because a game's rules cross them. Every layer below them depends only on the ones above it in this table.

| Layer | Files | Responsibility |
|---|---|---|
| Draft rules | `worker/draft/` | Pure functions over an in-memory `Game`. No database, HTTP, clock or randomness. |
| Boards and maps | `worker/map/` | The fixed list of system tiles as data, the boards, and the pure rules for distances, seat values, randomising, balancing and map strings. No database, HTTP, clock or randomness. |
| Milty draft | `worker/milty/` | The Milty draft's slices, slice rules and picks, as pure functions. No database, HTTP, clock or randomness. |
| Twilight's Fall | `worker/twilight/` | The mode's card data, passing, assignment and reveal, the inaugural splice, its Game day list and its view. Pure functions, with no database, HTTP, clock or randomness. |
| Play rules | `worker/play/` | Pure functions from a game's records to the state of play, the rules that refuse an action that does not fit, the card data and the views of a game in play. No database, HTTP, clock or randomness. |
| Storage | `worker/db/` | Load a whole game, insert a new one, save the differences between two versions. |
| Sign-in | `worker/auth/` | Hashing and constant-time comparison, Google and Discord OAuth, organiser sessions, player link keys. |
| Request context | `worker/context.ts` | Per-request database handle, signed-in organiser, session cookie. |
| Live | `worker/live/` | `GameRoom`, a Durable Object holding a game's open connections, and `tellRoom` and `tellDeleted`, which send to it. |
| Access | `worker/game-access.ts` | Who is asking about a game, and the load-change-save path. |
| Routes | `worker/routes/` | HTTP routes (`auth.ts`, `games.ts`) and input schemas (`validation.ts`). |

### Draft rules (`worker/draft/`)

- `model.ts`: the types (`Game`, `Player`, `Settings`, `Catalogue`), `Chance` (the only source of randomness), `GameError` with codes `invalid`, `conflict`, `not_found` and `forbidden`, and `shuffle`.
- `limits.ts`: player counts by expansion, ranking length, faction pool, set sizes and available colours.
- `assign.ts`: giving out factions (random priority order, non-banners first, each takes their highest free faction) and colours.
- `game.ts`: every change that can be made to a game, such as `createGame`, `startDraft`, `submitBan`, `submitRanking`, `submitPick` and `addPlayer`. Each takes a `Game` and returns a new `Game`. Stage changes all go through one internal `advance` function.
- `map.ts`: the map of a game. It decides the game's board layout, saves a changed map (`setMap`), deals the hands when a game is ready for them (`settleMap`), and applies each placement, undo and restart.
- `view.ts`: `viewGame(game, actor, catalogue)`, which builds what one person may see, and `handForTurn`, the hand of the player whose turn it is.

`updateGame` applies the whole game form (details, settings and the list of players) before the draft starts, so the edit page saves in one `changeGame` and a refused change leaves the game as it was.

With `speakerMode` set to `draft`, `lowestChoice` gives the token to the player who got their lowest choice of faction when factions are assigned. A player left without a faction counts as lower than any ranked choice, and a tie goes to the player latest in the random draw. A player who joins later never takes the token. When the speaker is removed, `lowestChoice` runs again over the remaining players.

The `assigned` method uses the `picking` stage while the organiser assigns. An assignment is a result with a faction and no colour. `assignFaction` sets or clears it (`PUT /api/games/:gameId/players/:playerId/faction`), and `confirmAssignments` gives out colours and makes the game ready (`POST /api/games/:gameId/confirm`). A result with a colour is confirmed and cannot be changed without a restart.

Rule functions never mutate their input. They return the same `Player` object for every player they don't change, because storage uses object identity to work out what to write.

**Placing systems online.** In a game with `systemMode` set to `players`, the stage stays `ready` while players place systems. Placing is under way once `game.build` exists, and has ended when every dealt system has been placed. It is never worked out from empty spaces, because the organiser may empty a space on a finished map. `build` holds only the hands, the extra systems and the placements in order. Whose turn it is and who holds which hand are worked out from the number of placements. `next` in the game view lists the turns that follow in order, one for each player in the game and fewer near the end, so a player can appear twice. `afterHandover` marks a turn that comes just after the hands have moved on. `worker/map/build.ts` holds the rules: how many tiles each player is dealt (`dealHands`), the rings (`rings`), the order of turns (`turnAt`) and which systems may go in which spaces (`offers`). The server checks a placement with `offers`, and the page uses the same function to highlight spaces. `clash` in `value.ts` is the only test of whether two systems may be adjacent. When only one choice is left, the server places the system itself.

`settleMap` runs on every change, inside `changeGame`. It reveals a hidden map once factions are settled, and deals the hands once the map fits the players and there is a speaker. `waitingFor` says which of those is missing. Once a player has made a choice, seats, the speaker and the board layout are refused a change until the organiser restarts the map. Adding or removing a player and restarting the draft clear the placed systems instead. `withoutBuild` is the only way a build is cleared. If the organiser had edited the finished map, the systems and locks in it are cleared too, and the game follows the site's layout again when the map still has that layout. `map.own` in the game view is false for such a map, so it says whether the layout stays when the players change.

Placing and taking back both send the `position` the page showed, and are refused when another system has been placed or taken back since.

### The Milty draft (`worker/milty/`)

A Milty game has `game.setup = 'milty'`, and its standard settings (`method`, `seatMode`, `speakerMode`, `systemMode`, `mapVisibility`, `handMode`) keep their stored values, and the view still sends them, but no behaviour depends on them for a Milty game: every reader branches on the setup first. The draft reuses the stages: `setting_up` is the slice check, `banning` the bans, `picking` the snake draft and `ready` the end.

- `slots.ts` and `tiers.ts`: the slot tables, which list the map spaces of each slice for each layout, and the sorting of blue systems into high, medium and low tiers. Each slice has one of each tier.
- `value.ts`: `sliceValue` measures a slice as seat 0 of the `6-standard` board, so a slice's value does not depend on the number of players or the layout.
- `rules.ts`: the slice rules the organiser can set, and the check of a slice against them.
- `make.ts`: making slices. It runs on a fixed work budget, never a clock, so that it stays inside the 10 ms processor limit and gives the same result for the same `Chance`. A set that fails a rule for all slices together is repaired, not redrawn: the drawn slice that serves the failing rules least is drawn again, starting from the wormhole or legendary tiles the set lacks.
- `paste.ts`: reading slices pasted in the Milty generator's format.
- `draft.ts`: the rule functions: reroll, start, bans, the snake order, picks, the confirmation of a pick for the turn it was opened on, take-back and the end. At the end `Player.seat` is written from the seat picks, and the speaker is the player in seat 1.

**Value calibration.** The site's value scale differs from TI4 Lab's. The usual ranges in `styles.ts` started from TI4 Lab's, matched by quantiles of 60,000 random slices, and were matched the same way when nearness was added to the value. Change them again whenever the scoring changes. A slice counts nearness as a seat does, so a slice with a poor start near home no longer looks as good as one with a strong start.

### Twilight's Fall (`worker/twilight/`)

`game.mode` is `standard` or `twilight`, apart from `game.setup`, so every Milty style and map option still works. In this mode `result.factionId` is null: the result holds `kingId`, `homeId` and the King's colour, and the three cards a player assigned belong to `game.twilightState`.

- **Passing.** `passing.ts` works out where every hand is from the deal and the cards kept, in order, and never stores it. A hand moves as soon as its holder has kept a card. `withForced` keeps the only card a player can keep and passes a hand on when they can keep none, and every path that deals or keeps runs it. Both drafts use it: the reference cards pass to the next player in a random order, and the splice passes to the player in the seat before.
- **Assignment and reveal.** Each player uses their three reference cards for a priority number, a home system and starting units. In the standard version they also rank Kings, and in the Milty version Kings are picked in the snake. Nothing is shown until the last player submits. Then `reveal` sets the seats and the speaker from the priority numbers, draws a home for the Council Keleres, and assigns colours. In the standard version it also gives out Kings, from the last seat to the first. Seats, speaker and colours cannot be changed by hand in this mode.
- **The splice.** `splice.ts` deals itself, with no button, when the map allows it: after the last system is placed online, once every space is filled when the organiser places the map, or at once when the map is placed at the table and in the Milty version. When the organiser places the map and spaces are still empty, the organiser can start the splice anyway. The organiser can also restart the splice alone, which deals new hands and keeps the public objectives. It draws two public objectives, deals 3 abilities, 2 unit upgrades and 2 genomes to each player, and passes them right. Then each player chooses four starting cards, which are revealed together. Cards that need Prophecy of Kings are left out without it.
- **Components.** `components.ts` works out the Game day list: the pieces for each player, the extras that a home or a starting card calls for, and the cards to take out of the decks without Prophecy of Kings.
- **Play.** The play records `tyrant`, `edict`, `extraEdict`, `removeEdict`, `gainCard` and `loseCard` are read by `worker/play/state.ts`. `held` in the state of play starts from the starting cards. `startPlay` refuses to start until every player has chosen them, and `StartGame` is not shown before then. A gained card that another player holds moves, a second upgrade for the same unit replaces the first (`replacedBy`), except for mechs, and each King keeps their own faction technologies. The record names the player and, for a move, the former holder, and for a replacement the card that went (`fromCard`). Nothing else is stored, so one undo puts everything back. These records are refused in a standard game.
- **View.** `viewTwilight` sends a player only their own hand, kept cards, assignment, ranking and starting cards, until the reveal. The organiser is no exception. Rankings and cards that were not chosen are never sent to anyone else.

### The game in play (`worker/play/`)

From game day the table keeps the game on the site. Everything players do is a record, and the state of play is worked out from the records each time, never stored.

- **Records.** One action is one record: a kind, the player who made it, its details and when. Records live in `play_record`, with the players it concerns in `play_record_player`. `playState` in `state.ts` folds the records, in order, into the round, phase, speaker, strategy cards, objectives, laws, victory points and winner. A record of a kind the code does not know is skipped, so older code can read a game that newer code wrote to.
- **The play counter.** `game.play_counter` goes up with every record and every undo and is never reused, so it is not the number of records. `play_round` and `play_winner_id` hold what the games list shows. Undo names the counter the page showed and removes the latest record only, which keeps later records from depending on one that is gone.
- **Request IDs.** Each record request carries a request ID, and `play_record` is unique on the game and request ID. A request sent twice, for instance after a connection drops, saves one record. The page reuses an ID only for the same version of the game.
- **Settings.** `victory_points` is 10, 12 or 14. With 3 or 4 players each player chooses two strategy cards, and with more players one. With 9 players Bureaucracy is the eighth strategy card and Imperial the ninth. New games have 10, and `POST /api/games/:gameId/play/start` sets the victory points when the game starts. Any player can start the game, except that while systems are still being placed only the organiser can, and in Twilight's Fall only the organiser can until every player has chosen their starting cards.
- **Cards.** `cards-data.ts` is generated by `scripts/play/cards.ts` from AsyncTI4's data: the public and secret objectives and the laws with their card text. The generator fails when a law has no text. `worker/twilight/cards-data.ts` is generated the same way, by `node scripts/twilight/cards.ts <AsyncTI4 checkout>/src/main/resources/data`: Twilight's Fall's faction reference cards (priority number and starting units), Kings, abilities, genomes, unit upgrades, paradigms, faction technologies, strategy cards and edicts. It fails when a count differs from the rulebook's or a card it expects is missing. The cards that need Prophecy of Kings are listed in the generator, from the rulebook, because AsyncTI4 does not mark them.
- **Twilight's Fall.** In this mode the strategy cards are the mode's eight, there is a tyrant, and the benediction phase takes the place of the agenda phase and is skipped when there is no tyrant. Edicts take the place of laws. The sources of points differ, and the holder of the Telepathic ability has the 0 token. The Cards tab is the fifth tab. The play page reads the mode for its tabs and phases. The tyrant line and the edicts or laws panel ask `hasEdicts` in `src/game/model.ts`, and the sources of points and the phases ask the lists in `worker/play/cards.ts` that take the mode (`sourcesFor`, `phasesFor`).
- **Routes.** `POST /play/records` adds a record, `DELETE /play/records/last` undoes the latest one, and every change goes through `changeGame`. `actions.ts` refuses an action that does not fit the state of play. `viewPlay` builds what a player may see, and `viewScreen` what the shared screen shows. The play view is the same for everyone and holds only what the whole table may see: each player has a count of secret objective points, never which objectives they are.

### The live connection (`worker/live/`)

`GET /api/games/:gameId/live` opens a WebSocket to the game's `GameRoom`, one Durable Object for each game, named by the game's ID. `?screen=1` marks a connection as the shared screen. A player's connection needs the player's cookie or the organiser's session. The screen's needs nothing. The room uses hibernating WebSockets, tags each connection `player` or `screen`, answers a ping with a pong without waking, and refuses a connection above 40 with 429.

After every saved change, `tellRoom` sends each kind of connection its own message, and `tellDeleted` does the same after a game or an account is deleted. A failure to send is logged and never fails the change. What is sent:

- Before play, players get only `{ kind: 'changed' }`, and the page fetches the game. The screen gets the same.
- In play, a change that adds or removes a record sends players the play view, built by `viewPlay` for no one in particular, and the screen the screen view only. Starting the game, undoing back to before the start and any other change in play send players `{ kind: 'changed' }`, because they change more than the play view shows. Nothing hidden is sent to a room, because one message goes to every connection of its kind.
- Each message carries the version of the game and the build ID of the code that sent it.

On the page, `useLive` in `src/live/` holds the connection. It fetches when the connection reopens, so nothing is missed while it was closed. The first load is the page's own fetch. A play message that follows the held version by exactly one replaces the play view without a fetch. A refused connection fetches once and retries, and the retries pause in a hidden tab. A `deleted` message always fetches, and once a fetch finds the game gone the connection stops retrying. A message with a different build ID reloads the page, but only when `useBusy` says nothing is being typed or sent. `LiveStatus` shows when the connection is lost.

**Limits.** The room is a Durable Object with SQLite storage, which the free plan allows. Durable Objects have their own daily allowance, 100,000 requests and 13,000 GB-s of duration, separate from the Worker's. Opening a connection is a request, each message a page sends to the room counts one twentieth of a request, and sending to pages and the answers to pings are not charged. The room sleeps between messages, so it uses duration only while it works. A game of about 300 records is about 300 sends from the Worker, which are requests to the room, plus one for each connection opened, so a game costs a small share of the allowance. A game has at most 40 connections. D1 counts rows read, 5 million a day on the free plan, and every request that loads a game reads all of its records: about 900 rows for a game of 300 records, with the players named on each. Recording a whole game of that size reads roughly 150,000 rows, a few per cent of the allowance.

### The shared screen

`/game/{id}/screen` shows the game in play to the whole table. It has no sign-in: anyone with the game's ID can open it, and `GET /api/games/:gameId/screen` answers `viewScreen` with no cookie. It has a wide layout and a sideways one for a screen turned on its side, asks the browser to keep the display awake, and fetches the game once a minute only while its connection is lost, until a fetch finds the game deleted. It shows no hand of systems, no ranking and no history of records.

### Storage (`worker/db/`)

- `client.ts`: `createDb` (Kysely over D1) and `runBatch`, which runs compiled Kysely queries as one D1 batch, which is one transaction.
- `catalogue.ts`: loads expansions, factions and colours. `cachedCatalogue` keeps them for the life of the Worker isolate, because they only change with a migration and a deploy.
- `games.ts`: `loadGame`, `listGames`, `insertGame` and `saveGame`. `loadGame` reads the whole game in one D1 batch. A batch counts as one query against the 50-query limit, however many statements it holds, and `changeGame` can load twice when it retries.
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

`actorIn` returns an `Actor`: `{ organiser, playerId }`. A signed-in organiser is always the organiser. If that browser has also opened one of the game's player links, `playerId` is that player. If it has not, `playerId` is the one player whose name matches the organiser's account name, ignoring capitals. Either way an organiser can play in their own game.

Every change goes through `changeGame(c, change)`:

1. Load the game (the middleware's copy on the first attempt).
2. Identify the actor again, run the rule function, then `settleMap`.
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
- A Milty draft is different. Its bans and picks are public as soon as they are made, because players choose from a shared pool and need to see what is gone. Its slices and shared systems are sent only to the organiser until the draft starts, and no player has a seat until they pick one. Nothing else in a Milty draft is hidden.
- The organiser's map, when it is hidden: once factions are settled. Until then players get only the board layout.
- Twilight's Fall hands, kept cards and splice cards: only to the player holding them. Assignments and starting cards: only to their owner until the last player submits, then to everyone. King rankings and cards that were not chosen: never to anyone else.
- Twilight's Fall Milty packs, slices and Kings: to everyone, as they are picked.
- Public objectives: to everyone, from the moment they are drawn.
- A hand of system tiles: only to the player holding it. Others see how many systems have been placed and the order of the next turns. The one exception is `GET /api/games/:gameId/map/hand`, which sends the organiser the hand of the player whose turn it is, so that the organiser can place for them. The page asks the organiser before calling it.
- In an `assigned` game, each result is shown to everyone as soon as the organiser assigns it.

Apart from the hidden map and the hand route, this holds for the organiser too. An organiser who submits for a player can't see what they submitted.

## Identity and links

**Organisers** sign in with Google (`openid profile email`) or Discord (`identify email`), using the authorisation code flow with PKCE and no outside auth service. The email address is stored only when the provider says it is verified, and is refreshed at each sign-in. The same person on Google and Discord is two separate organisers. A session is a random 32-byte token in an HttpOnly cookie, `session`, lasting 30 days. Using the site restarts the 30 days, at most once a day, so a session only ends after 30 days without a visit. Only its SHA-256 hash is stored. Signing in again revokes the previous session. A successful sign-in lands on `/games`, or on `/map` when it was started with `?to=map` to save a map. Cancelling at the provider returns to `/` (or `/map`), and any other failure to `/?sign-in=failed`.

`DELETE /api/auth/me` deletes the signed-in organiser. The schema's cascades remove their identities, sessions, games and saved maps.

**Players** have no accounts.

- A player's link is `/game/{gameId}?key={playerId}.{hmac}`. The HMAC signs `player-link:{gameId}:{playerId}:{linkVersion}` with `LINK_SECRET`, and nothing about it is stored.
- The page posts the key to `/api/games/{id}/enter`, which checks it with `sameText` and sets the cookie `player_{gameId}`, valid for 400 days. The game page then removes the key from the address bar.
- Resetting or replacing a player raises `linkVersion`, which cancels the old link and cookie at once.
- One browser can be a player in several games, because each game has its own cookie.
- A cookie that no longer checks out is deleted.
- The response to entering has a `switched` field, true when the browser was already remembered as a different player of the same game, so the page can say who it is now playing as.
- An organiser who opens a player's link in their browser stays the organiser and also becomes that player, so one page shows both. There is no stored record of which player is the organiser: it is whichever player's link that browser last opened, or otherwise the only player with the organiser's account name. The `player.is_organiser` column is no longer read and is written as 0 until a later migration drops it.

All cookies are `HttpOnly`, `Secure`, `SameSite=Lax`, `Path=/api`. Every API response sends `Cache-Control: no-store` and `Referrer-Policy: no-referrer`, and pages send `no-referrer` through `public/_headers`, so player keys don't leak through the Referer header. `hono/csrf` refuses cross-site requests that change things.

## Data model

All tables are `STRICT`, and every value has a typed column. JSON is never stored, in any table or column. Booleans are `INTEGER` 0 or 1, timestamps are ISO-8601 UTC text, and planned dates are `YYYY-MM` or `YYYY-MM-DD`.

- **Reference data:** `expansion`, `faction` and `colour`, loaded by `migrations/0002_reference_data.sql` (and `migrations/0007_uncharted_space.sql`, which adds the Uncharted Space expansion with no factions) from [the game reference](twilight-imperium.md), with each faction's preferred colours loaded by `migrations/0005_faction_colours.sql`.
- **Organisers:** `organiser`, `organiser_identity` (one per provider account) and `organiser_session`.
- **Games:** `game` (settings, stage, speaker, note, `version`), `game_expansion`, `draft` (method and dealt-set options) and `player` (name, seat, link version, flags).
- **Saved maps:** `saved_map`, `saved_map_space`, `saved_map_expansion` and `saved_map_weight`, described under "Saved maps".
- **The map of a game:** `game_map`, `game_map_space` and `game_map_weight` hold a changed board layout or full map, in the same form as a saved map. A game that uses one of the site's layouts unchanged has only its `layout_slug`. With no `layout_slug`, `defaultLayout` in `worker/draft/map.ts` decides the layout, on the server and in the form: the one with hyperlanes for that number of players when the game has every expansion its hyperlanes come from, otherwise the first one listed. `hand_tile` holds the dealt hands, with a NULL `hand` for the extra systems, and `placement` holds each placed system in order, with who placed it and how.
- **Milty drafts:** `game.setup` says whether the game is standard or Milty, and the `milty_*` columns on `game` (`milty_style`, `milty_slice_count`, `milty_pool_size`, `milty_bans`, `milty_source` and `milty_order`) hold its settings. `player.pick_position` is a player's place in the pick order. `milty_slice_system` holds the systems of each slice by slot, `milty_pool` the factions on offer in order, `milty_fixed_system` the shared systems of a Milty EQ or Nucleus draft by map space, `milty_pick` each pick in order with its kind (faction, slice or seat) and who made it (the player, the organiser or the site), and `milty_rule` the value of each slice rule. A Milty draft never writes `game_map`: its map is worked out from the picks on every read by `joinedTiles` in `worker/milty/draft.ts`, which adds the shared systems once the draft starts. Before then they are hidden, and the map link leaves them out.
- **Twilight's Fall:** `game.mode`, `twilight_dealing` and `twilight_packs`; `assignment.king_id` and `home_id`; `twilight_dealt` (the hands dealt, in the reference draft and the splice), `twilight_keep` (the cards kept, in order), `twilight_assignment`, `twilight_king_rank`, `twilight_objective` and `twilight_starting`. Card, King and reference card ids are plain text, because the Kings and the Council Keleres are not in `faction`. `milty_pick` also holds the kinds `pack` and `king`. Cards gained and lost in play are `play_record` rows with a `card`.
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

Messages are shown to people as they are, so they follow the [wording standard](#wording). They say that factions are "offered" to a player, and call the method the code names `dealt_sets` "Choose from a selection".

## Pages (`src/`)

A React single-page app, served by the Worker as static files. It calls the API through the typed Hono client and holds server data in TanStack Query.

- `api.ts`: `api`, the typed client, and `answer`, which returns a response's body or throws `ApiError` with the server's message and field. A request that never reaches the site throws an `ApiError` with status 0, and a successful answer that cannot be read fails.
- `queries.ts`: the query keys, the default query options and the hooks that read (`useMe`, `useCatalogue`, `useGames`, `useGame`, `useLinks`). `Me` and `ListedGame` are inferred from the typed client, so they follow the API.
- `copy.ts`: every piece of text a person reads. Components take their words from here, so wording can be changed without touching them.
- `theme.ts`: the Material UI theme (dark only) and the player colours, which are separate from the theme.
- `factions/`: the icon and reference link for each faction, `FactionIcon`, `FactionInfo` (the panel that any icon opens), and `useFactionName` and `useColourName` in `names.ts`, which turn an ID from the game view into the name from the catalogue.
- `components/`: the site bar, the account menu, the page layout, loading and error states, and `ChoiceCards` and `ChoiceArt`, the rows of cards the game form uses for its settings.
- `home/`: the homepage's pictures. They are the site's own components drawn with the fixed example game in `example.ts`, so they change when the site does. `Picture` makes one inert with a single description, `Scaled` draws a component at a set size and shrinks it to fit, and `WhenNear` waits to draw it until the reader is close.
- `pages/`: the homepage, "My games", "My maps", the new game and edit forms, the "Board layouts" page (`Boards`) and the page about one layout (`BoardPage`), the map builder (`MapPage`), and the privacy, terms and not-found pages.
- `map/`: what the Boards and Map pages draw. `BoardView` is the one component that draws a board and the map on it, with pan, zoom, selection, borders and wormhole lines. `useBoardView` holds its pan, zoom and drag handling: the wheel and one finger are left to scroll the page, the mouse drags the map, and two fingers or a trackpad pinch move and zoom it, and `scene.ts` works out what it draws (where each space sits, borders, wormhole lines and the tiles beside the board). `useMapEditor` holds the map being edited with its locks and undo steps and checks what the browser remembers before using it, `useSelection` holds the selected system and a started swap together, so that any change to the map ends the swap, `useBalance` runs a balance one swap at a time and stops as soon as anything else changes the map, and `SystemInfo`, `TilePicker`, `SeatsTable`, `MapOptions`, `SeatScoring` and `MapStrings` are the panels and dialogs of the Map page. Expansion names come from `copy.expansions` and board names from `copy.boards.names`, so no page waits for the catalogue to name them. The Map page does ask for the catalogue (`useCatalogue`), for faction names. A home system is listed by its planets until its faction is named.
- `live/`: the live connection, `useLive`, `LiveStatus` and `useBusy`, which says when it is not safe to reload.
- `screen/`: the shared screen (`ScreenPage`, with `Wide` and `Sideways` layouts and `useWakeLock`).
- `milty/`: the Milty draft's pages. `SliceCheck` is the organiser's check of the slices before the start, with the board and its shared systems in Milty EQ and Nucleus, `MiltyDraft` is the draft step with its turn card, slices, factions, seats and players. While players pick it takes over the game page, as play does, with the same tabs and the rest of the page behind Game details. The organiser's list of players and links is on the Players tab as well, `PickConfirm` confirms a pick for the turn it was opened on, and `miltyModel.ts` holds the helpers that read the picks from the game view.
- `game/`: the game page. While the game is in play it has four tabs, Round, Points, Map and History, and a Twilight's Fall game has Cards as well, chosen with `?tab=` in the address. The game's settings and players sit behind a Game details button. `TabbedPage` in `components/` is that frame, the title, Game details and the tabs, which are fixed in the footer on a phone and in a row under the title on a wide screen, and `useTab` keeps the chosen tab in the address. Any player can start the game on the Game day step, undo the latest record, move to the previous phase from a menu and finish the game. Who may start is set out under "The game in play". Starting while systems are still being placed stops the placing. Selecting a law opens its card text, on the players' page only. `GamePage` enters with the key, loads the game and lays the page out. `model.ts` works out status, steps and wording from the game view. `Steps` draws the steps, and `stepContent` in `GamePage.tsx` chooses what each step shows for the stage and the person. `BanRank`, `Hand.tsx`, `Assign`, `PlaceSystems`, `GameDay` and `Results` are the step contents (`Hand.tsx` holds `Picking` and `HandEditor`, where a player chooses from the factions they were offered, while the hand of systems a player places is drawn in `PlaceSystems`. `GameDay` ends with "Faction assignment", which explains the result for each method: for "Ban and rank" it includes the tie-break on the draw order, and for "Assigned by you" it says the organiser gave each player a faction), `PlayersCard`, `Manage` and `dialogs.tsx` are the organiser's controls, `useAssigning.ts` sends the factions chosen in `Assign`, and `useChange.ts` is how any of them changes the game. Except while the map is being built, `MapCard` in `GameMap.tsx` shows the whole map as a still preview (`controls="none"`) with its seats, and opens a large copy that can be moved and shows each system's details. While nothing is selected, its panel lists every tile on the map by number (`TileList`, with the order from `tilesOn` in `scene.ts`). Under the map, the seats are compared by facts alone while a space is empty. Once the map is full the table adds values and points, and the heading adds the balance gap only when the organiser placed the map. A home carries its player's name once players have seats, and "Seat 1" before that. The home systems of the Ghosts of Creuss and the Crimson Rebellion sit beside the map and are marked as their seat's home. `gameMap.ts` reads the map from the game view and adds the factions' home systems, the players' names and colours, and who placed each system. It returns null for a map that cannot be read. The page then shows `SeatingRing` instead, as it does when the map does not fit the number of players. In a game, `BoardView`, `SystemTile` and `SystemInfo` are given `named`, which names a system by what is in it in every label, heading and sentence. The tile number is only the small print on the drawing and a quiet line in the details, for finding the pieces when the map is built on game day.

**Types.** The pages import `AppType` and `GameView` from the Worker as types. `tsconfig.app.json` references `tsconfig.worker.json`, which emits declarations, so the page code is checked with browser types and the Worker code with Workers types.

**Fetching.** A page fetches when it opens, when the tab regains focus, when the live connection reopens, and after the person changes something. Changes made by others arrive over the live connection. It never fetches on a timer, except the shared screen, which fetches once a minute while its connection is lost. `queryDefaults` sets this for every query. If a fetch fails after the game has loaded, the page keeps showing the game and adds an alert above it.

**Changing a game.** Every control that changes a game goes through `useChange(gameId)`, including the edit form's save. The only exception is deleting a game, which returns no game. The game the API returns replaces the one on the page. `useAssigning` keeps the factions chosen in `Assign` while a request is in flight and sends them one at a time, in order, each through `useChange`. It holds them and any refusals in the query cache under their own key, which is never fetched, so they are still known if the organiser leaves the page and returns. Until a choice is saved its select shows it and the other players are not offered that faction. A conflict (409) fetches the game again, and the server's message is shown beside the control. Errors show near the control that caused them. `PlayersCard` and `Manage` each have their own `useChange`, so their errors show in their own card. Placing systems has one too, in `usePlacing.ts`. A refusal shows only once the game has been fetched again (`refusedAfterFetch`), and is cleared when the turn changes. `GamePage` holds it, because the step is replaced when the map is finished or reopened, and shows the refusal above the steps when nobody is placing. `Header` has its own `useChange` for the Edit details dialog, which resets it when it opens, so a refused save never shows in a step. The "Enter for" and "Choose for" dialogs reset the step's mutation when they open or close, so an old error does not reappear. The edit form, on a 409, rebuilds itself from the game it fetched again, with the server's message above.

**Placing systems.** `PlaceSystems` is the "Map" step, between factions and game day. It shows the map to everyone, and to whoever is placing it also shows what happens to the hand and the hand itself. From 720 pixels wide the hand is one row that fills the step, with at least five columns, and the map is sized so that the map, the row and the button fit on the screen together. The map and the button stay in view while the hand scrolls on a phone, and on a wider screen too short to fit them all, if the screen is at least 600 pixels tall.

From the first hand until the map is finished (`buildingMap` in `model.ts`), the game page is one column: the steps, then the seats, the organiser's cards and "About this game". The step's map replaces the preview in `MapCard`, which is then titled "Seats" and shows only the seats and any warnings. `MapActions` holds "Enlarge map" and the links to the map builder, and goes with whichever of the two is showing the map. `StepMap.tsx` draws the map in the step, and `stepLayout.ts` holds its sizes: the base heights are named there, and the height of the map, the screens on which it stays in view and the scroll margins follow from them.

Selecting a system already on the map, or "System details" for the one chosen from the hand, opens `SystemDialog` and leaves the choices as they are. The organiser's copy of another player's hand is kept only while the game is unchanged.

**Entering by link.** `useEntry` in `GamePage.tsx` posts the key from `?key=` to `/api/games/{id}/enter`, then removes the key from the address so that copying the address shares only the game. Only a refused link (403) says so. Any other failure keeps the key in the address and offers another try. While a link is being entered the page shows loading, never a game an earlier link loaded. Both routers run with `useTransitions={false}` so the address changes at once.

**What is drawn.** Components draw other players' bans, rankings, offered factions and choices only from fields the game view fills in once they are revealed. Nothing hidden is kept in the page's own state.

**Faction icons.** `FactionIcon` draws an icon beside a faction, so selecting it opens the faction's information. It is itself a button, and a button cannot sit inside another button. So where a control selects a faction, the icon and the control are siblings inside a wrapper that is not interactive, such as a list item. `FactionGrid` and the list in `HandEditor` are lists of tiles, each with an icon and a button with `aria-pressed`. The one exception is a player's name in a sentence, a chip or a list without the player's other details: `PlayerName` puts a small picture of their faction, ringed in their colour, before the name. It is too small to press and hidden from screen readers. `PlayerSentence` puts the name into a whole sentence from `copy.ts`.

**Faction icon files.** `npm run icons` fetches the 63 icons named in `scripts/faction-icon-sources.ts` and writes them to `public/factions/` at 128px. It also fetches the Council Keleres icon into `public/factions/` and the eight King icons into `public/kings/`. They are committed. A test checks every faction in the reference data has an icon and a reference link.

**King icons.** In Twilight's Fall a player's icon is their King's. `KingIcon` in `src/twilight/` draws it beside a King's name, so that selecting it opens the King's colour, commodities, flagship and mech, and `emblemFor` in `src/game/model.ts` picks the King's icon or the faction's for a player. Components that draw a player or their home read `kingId` and `homeId`, never a faction.

**Twilight's Fall pages.** `src/twilight/` holds the steps of the mode: choosing reference cards, assigning them, ranking Kings, the Milty packs and Kings, the splice, the starting cards and the Game day list. `CardInfo` opens a card from its name, and `unitStats` formats a unit's numbers. The pages read the mode in few places: `stepsOf`, `stepContent`, the game form, and the play page's tabs and phases. Anything else asks a named helper in `src/game/model.ts` (`hasEdicts`, `emblemFor`) or a list in `worker/play/cards.ts` that takes the mode (`sourcesFor`, `phasesFor`, `afterStatus`).

**Quieter text.** Supporting text uses `color="textSecondary"` on `Typography`. In Material UI 9, `color="text.secondary"` on a `Typography` has no effect and leaves the text white, although `color: 'text.secondary'` inside `sx` still works.

**System tile art.** The site draws its own system tiles and does not ship the printed artwork. `scripts/tiles/` holds the painter: `surfaces.ts` holds each planet's colours and texture, `paint.ts` paints planets, space, nebulae, rifts and the other effects pixel by pixel from seeded noise, `art.ts` composes one tile's artwork and `npm run tiles` writes it to `public/tiles/<number>.webp`, 600 pixels wide. These files are committed. A tile's information (names, resources and influence, trait and technology symbols, wormholes, hyperlanes and borders) is not painted into the image. The site draws it as SVG over the artwork, at full size or at map size, so text stays sharp and a correction to a number needs no repaint. `SystemTile` in `src/map/` is the component for one tile, given its number. `src/map/layout.ts` decides where things sit on a tile and `src/map/overlay.ts` builds the SVG as text, because the painter and the comparison page use the same two files outside the browser. The painting is seeded by tile number, so a run produces the same images each time.

**System tile data.** The tiles are a fixed set, so they live in code and not in the database. `worker/map/tiles.ts` lists every tile by its number: its expansion, type, home faction, wormholes, anomalies, hyperlane edges, and each planet with its values and where it sits on the tile. The Worker and the pages both import it. A saved map refers to tiles by number, so a number is never reused or changed. `placedByRule` names the tiles the rules place, which are Mecatol Rex (18 and 112), the Muaat supernova (81) and Mallice (82). `drawable` says whether a tile can be drawn at random into a map: only blue and red tiles that are not placed by rule. The tile picker and the map string reader use the same list. Numbers 1 to 124 are the ones printed on the tiles, and Uncharted Space uses 4253 to 4276 as other tools do. The Discordant Stars home systems follow TI4 Lab's numbers, 4200 to 4233. The Milty draft generator numbers the last nine of them differently, and the Tabletop Playground mod uses 3201 to 3235, so importing a map from another tool has to translate those.

**Seat values.** No published win rates support any way of scoring a seat, so the usual values in `value.ts` are a judgement. They follow how the owner judges a seat: how many planets are near home, the numbers on them, and legendary planets. Technology specialties are worth something, but less than a planet's resources or influence. Wormholes are worth nothing, and anomalies are mostly a cost.

- **Planets:** 0.8 for each resource or 0.9 for each influence, whichever number is higher, a little for the lower number, and 0.5 for the planet itself. The lower number adds 0.2 for each influence, because planets give votes as well as being spent, and 0.1 for each resource. Any more would make a 2/3 planet worth more than a 3/3.
- **Extras:** 1.5 for a legendary planet and 0.5 for a technology specialty.
- **Anomalies nearby:** an entropic scar adds 0.5, a nebula nothing, and a gravity rift, an asteroid field and a supernova take away 0.25, 0.75 and 1.
- **The way to Mecatol Rex:** 3 for each move, as in TI4 Lab. A supernova or asteroid field that cannot be avoided takes away 1, and a nebula or gravity rift 0.5. These are low because the same system already counts as an anomaly nearby. Of the shortest ways, the one that loses least is used.
- **Nearness:** a system next to home counts in full, one two moves away for half and one further away for a quarter, which are the proportions in TI4 Lab's map generator. A system equally near several homes is split between them and then halved again, because a neighbour may be the one who takes it.

**Limits.** A total can hide a poor seat, because something else can make up for missing planets. So `limits` sets the furthest apart two seats may be in planets next to home (1), and in resources and influence counted by nearness (2 each). `limitsBroken` names the seats, and the map page lists them once every space has a system.

Every seat should also have two open systems (a planet, and no asteroid field or supernova) next to home, because a seat with fewer can hardly start. `problemsIn` reports it beside the adjacent anomalies and wormholes: dealing avoids it, and the page lists it as a placement to check. An empty space is never counted as a missing open system. The target of two comes from TI4 Cartographer.

**Balancing.** `balance` in `deal.ts` swaps systems. It repairs open systems first, then the limits, then the gap between the highest and lowest value, and never adds an adjacent anomaly or matching wormhole. When no single swap helps, it shuffles a few systems and tries again, up to 20 times, and keeps the result only if it is better. It stops early once the limits are met and the gap is 0.3 or less. It is a generator, so the page draws each step and stays responsive. On the layouts where every seat has the same space, it meets the limits every time unless systems are locked. On layouts that are uneven to begin with, the limits and a small gap may not both be possible.

A link holds only the values that differ from the usual ones, so changing a usual value changes what old links show. AsyncTI4's `/statistics2 milty_slice_features` reports win rates by slice value and feature, and is the evidence to check these against.

**Boards and maps.** A board decides which spaces exist, including its hyperlanes. A map is a board with system tiles on it. Both are a `GameMap` in `worker/map/spaces.ts`, in axial coordinates with Mecatol Rex at 0,0. `boards.ts` holds the library, `moves.ts` works out distances through hyperlanes and which home each system is nearest, `value.ts` measures each seat, `deal.ts` randomises and balances, `strings.ts` reads and writes the map strings of other tools, and `link.ts` writes a map into an address and reads it back. They are pure functions, so the Worker can use them too. Distances never count wormholes. A printed hyperlane tile is used once on a board, so a string that repeats one is refitted to other tiles with the same lanes.

**Saved maps.** A signed-in organiser can save up to 100 maps, listed on "My maps" (`/maps`). Sharing is unaffected: a link is always a snapshot. `GET /api/maps`, `PUT /api/maps/:mapId` and `DELETE /api/maps/:mapId` are in `worker/routes/maps.ts`, and `worker/db/maps.ts` stores each map as rows in `saved_map`, `saved_map_space`, `saved_map_expansion` and `saved_map_weight` (only the seat values that differ from the usual ones). The API sends and receives a map as a link with its locks and randomising options added (`writeSaved` and `readSaved` in `link.ts`), so `readSaved` is the one check on what is stored, and the page compares these links to tell whether the latest changes are saved. Every map in the builder has an `id` from the moment it is started, kept in each Undo step, so Undo back to an earlier map saves to that map and not to the one opened over it. Saving creates or replaces the map with that id, and the last save wins. An id that belongs to another organiser answers 404, and the page then saves under a new id. My maps opens a map with `&saved=<id>` in the address, which the builder removes at once. The link people share never holds the locks or options.

**Getting to the map builder.** The "Map builder" link in the site bar opens "Board layouts" (`/boards`). Choosing a layout opens the map builder on it, and the map builder links to the page about its layout. `/map` on its own opens the map the browser remembers, or "Board layouts" when there is none. `ScrollToTop` opens every page at its top, except on Back and Forward. On the pages a board is called a "board layout".

**Changing a board layout.** "Change board layout" in the map builder switches the same map into a mode where `ShapePanel` chooses what to place and selecting a position places it. `worker/map/reshape.ts` holds the rules: the tiles and factions of everything that stays are kept, seats are numbered clockwise again when the homes change, and a hyperlane is placed only while the game has a printed tile left for it. Each change is an ordinary Undo step. The library in `boards.ts` never changes. A layout that matches none of it is called "custom".

**The Map page** keeps the whole map in its address, so viewing, editing and sharing need no account. Only saving uses the API. Opening a link shows the map for viewing. Once someone edits a copy, the address follows each change and the browser remembers the map, its locks and its undo steps in `localStorage`. The pencil beside the title names the map. The name is kept in the address as `name`, is shown as the title to anyone who opens the link, and renaming is an ordinary undo step. A balance is one undo step however many swaps it makes. A lock belongs to a tile and moves with it when the tile is swapped.

**The map builder for a game** (`/game/:gameId/map`, `GameMapPage`) is the same `Builder`, given `game`. It saves to the game and not to the address or `localStorage`. The homes come from the players, and the expansions from the game. `withPlayersHomes` in `gameMap.ts` gives each home its player's home system by seat, and `seatsOn` gives it the player's name and colour. `mapEditing` decides what the organiser may change: everything, only the systems once players have placed them all, only the board layout, or nothing while players are placing systems. Saving a copy to My maps never changes the game's map. The page waits for a fresh copy of the game, then holds the map it opened, so fetching the game again never replaces work in progress. It sends that map's link as `openedFrom`, and the server refuses the save if players finished the map and it has changed since. `ChooseLayout` on the game page replaces a map that does not fit the players or cannot be read.

**Checking tile art.** `npm run tiles:library` serves a page that shows each tile's original art beside our drawing at both sizes. Use it after any change under `scripts/tiles/`. The originals come from TI4 Lab through `npm run tiles:originals` into `.tiles/`, which git ignores.

## Wording

Text people read follows one standard. All of it lives in `src/copy.ts`, except the API's error messages, which follow the same standard.

**The standard.** Text states what the step is, what to do, and what happens next, in order, as a rulebook would. It uses "players" for rules and "you" only where something affects the reader. It does not reassure, persuade, defend the design or describe the system. No contractions. No sentence lists players by name: use counts ("Two players still have to decide") and let ticks and chips show who.

**Headings and labels** name the thing with its ordinary noun: "Seating plan", not "Where everyone sits"; "Factions offered", not "What each player was offered". This covers buttons, form labels, table columns and dialog sections too. A button is a verb and that noun: "Edit scoring".

**The owner's own paragraph**, shown above the steps in ban and rank games and used exactly as written:

> In this game, first players may optionally ban a faction. Then players can choose from all of the factions that remain, with ranked preferences. Not banning a faction means that your choices will have priority over those players who do ban a faction.

**Fixed wording**, also used exactly as written: "Factions assigned" and "Choose from a selection". The factions a player may choose from are "offered" to them, never "dealt", and are never called a "hand" or a "selection" on their own, because "selections" reads as the factions players have picked. A player's own set is "Your factions to choose from".

## Testing

See [Testing strategy](testing.md) for what is worth a test, where each kind lives and how fast the tests must be.

## Practices

- **Before committing:** run `npm test`, `npm run lint` (oxlint) and `npm run build` (which typechecks).
- **TypeScript:** `strict: true` everywhere. Local imports include the `.ts` extension.
- **SQL:** values reach SQL only through Kysely, never by building strings.
- **Secrets:** compared with `sameText`, which is constant-time.
- **Spelling:** British, in names and messages (`colour`, `organiser`).
- **Comments:** only where the code can't be understood without one.
- **Migrations:** add a new numbered file, then run `npm run db:types` and `npm run db:migrate`. Never edit a migration once merged, and never put `BEGIN` or `COMMIT` in one. Each migration must work with the code already running, because migrations are applied just before new code goes live.
- **CI** (`.github/workflows/ci.yml`): on every pull request and push to `main`, it checks that merged migrations are unchanged, that the database ID matches across `cloudflare.config.ts`, `package.json` and the GitHub variable, and that the generated types are current. It then runs lint, the tests and the build. On a push to `main`, once `D1_DATABASE_ID` is set, it applies migrations and deploys.
- **Design documents:** `docs/superpowers/` holds working documents for each piece of work. Nothing outside that folder refers to them, so durable knowledge belongs here, in the README, or in the game reference.
