# Draft Magnifica

A small site for organising games of Twilight Imperium 4th Edition before game day. An organiser creates a game, and each player opens a personal link to take part in the faction draft.

See [README.md](README.md) for commands, database changes and deployment. Run `npm test`, `npm run lint` and `npm run build` before committing.

## Read first

- [Roadmap](docs/roadmap.md): what the site should do, what is built and what is planned, including the rules for keeping track of a game on game day. Add to it when a requirement is agreed.
- [Architecture and development practices](docs/architecture.md): the layers, the request path, secrecy, links and sign-in, the data model, the pages and the wording standard, testing and conventions. Read it before changing code.
- [Testing strategy](docs/testing.md): what earns a test and what does not. Read it before adding one.
- [Twilight Imperium reference](docs/twilight-imperium.md): the game, its expansions, faction lists and player counts. Check it before writing anything that depends on game rules or faction data.
- [TI4 Lab (tidraft.com)](docs/tidraft.md): how an existing TI4 draft tool works, with ideas worth considering.
- [Material UI documentation index](https://mui.com/material-ui/llms.txt): the pages use Material UI 9. Fetch this index, then the `.md` page it lists for the component or theming topic, before writing MUI code. Don't rely on memory of older versions.
- [Tech stack and decisions](<Small site on Cloudflare Workers + D1 tech stack and decisions.md>): the stack, repository layout, migration workflow and platform limits. The sections below override it where they differ.

## Architecture in brief

One Cloudflare Worker serves the React app and a Hono API under `/api`, with one D1 database and one Durable Object for each game's live connections. The pages are in `src/`.

- `worker/draft/`: the draft rules, as pure functions from one `Game` to a new one. `viewGame` decides what each person may see.
- `worker/twilight/`: the rules of Twilight's Fall, as pure functions: passing, assignment and reveal, the splice, the Game day list and its view.
- `worker/play/`: the rules of a game in play, as pure functions from the records to the state of play.
- `worker/milty/`: the Milty draft's slices, slice rules and picks, as pure functions.
- `worker/live/`: the game's room, a Durable Object holding the open connections.
- `worker/db/`: loads a whole game and saves only what changed, in one batch that fails as `StaleGame` if someone saved first.
- `worker/auth/`: Google and Discord sign-in for organisers, and HMAC-signed personal links for players.
- `worker/game-access.ts`: `access('anyone' | 'manager')` identifies the caller, and `changeGame` loads, applies a rule and saves, retrying once.
- `worker/routes/`: the routes and their input schemas.
- `src/`: the pages. `copy.ts` holds every piece of text people read, `game/` is the game page, and `useChange` in `src/game/useChange.ts` is how a page changes a game. Every control that changes a game uses it, except deleting a game, which returns no game.
- `test/`: tests of the Worker. Page tests sit beside the code in `src/`, with helpers in `src/test/`.

## Differences from the stack document

- Organisers sign in with Google or Discord. There is no email sign-in.
- Players have no accounts. Each has a reusable personal link that their browser remembers, and the organiser can re-copy or reset it.
- The first version sends no email, so it needs no email provider.

## Rules

- Write few tests, each for a mistake that would matter: a wrong draft, a leaked choice, lost data, someone locked out, or a page action that stops working. Test it once, at the lowest level that can catch it, with the failing test first. Never test wording, styling, layout or that something is shown. Keep the whole run fast.
- Deploy only when the owner asks. Otherwise commit locally and say the change is ready to deploy. The same goes for production database migrations and Worker secrets. How to deploy is in the README.
- Never persist JSON documents, either as a blob per entity or inside a column. Use relational tables with typed columns.
- Don't poll for updates. The free plan has a daily request limit. Pages are told of changes over a live connection to the game's room, and fetch when they open, when the person returns to them, when the connection reopens, and after they submit. The shared screen alone fetches once a minute while its connection is lost.
- After every saved change, tell the game's room. Never push anything hidden: before play only that the game changed, in play only the state of play.
- Never send a player's ban or ranking to other players before its reveal. Before then send only who has submitted. In a Milty draft bans are the exception: they are public as soon as they are submitted.
- Never send a hand of system tiles to anyone but the player holding it. The one exception is the organiser's hand route, which sends only the hand of the player whose turn it is.
- In Twilight's Fall, never send a hand, a kept card, an assignment, a King ranking or a choice of starting cards to anyone but its owner before the reveal. The organiser is no exception.
- Every change to a game goes through `changeGame` in `worker/game-access.ts`. It retries if someone else changed the game first, so rule functions must not have side effects.
- Build every response that describes a game with `viewGame`, which decides what each person may see, or with `viewScreen` for the shared screen.
- Keep `worker/draft/`, `worker/map/`, `worker/milty/`, `worker/twilight/` and `worker/play/` free of database, HTTP, clock and randomness. Pass randomness in as `Chance`.
- Rule functions must return the same `Player` object for players they don't change. `saveGame` uses that to find what to write.
- Text people read goes in `src/copy.ts`, in the voice set out under "Wording" in `docs/architecture.md`: what the step is, what to do and what happens next, with no contractions and no sentence built from a list of player names.
- Draw a faction's icon with `FactionIcon`, so that selecting it opens the faction's information. Put it beside a button, never inside one. The exception is a player's name in text, where `PlayerName` puts a small plain picture before it.
