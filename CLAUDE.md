# draftmagnifica

A small site for organising games of Twilight Imperium 4th Edition before game day. An organiser creates a game, and each player opens a personal link to take part in the faction draft.

See [README.md](README.md) for commands, database changes and deployment. Run `npm test`, `npm run lint` and `npm run build` before committing.

## Read first

- [Twilight Imperium reference](docs/twilight-imperium.md): the game, its expansions, faction lists and player counts. Check it before writing anything that depends on game rules or faction data.
- [TI4 Lab (tidraft.com)](docs/tidraft.md): how an existing TI4 draft tool works, with ideas worth considering.
- [Tech stack and decisions](<Small site on Cloudflare Workers + D1 tech stack and decisions.md>): the stack, repository layout, migration workflow and platform limits. The sections below override it where they differ.

## Differences from the stack document

- Organisers sign in with Google or Discord. There is no email sign-in.
- Players have no accounts. Each has a reusable personal link that their browser remembers, and the organiser can re-copy or reset it.
- The first version sends no email, so it needs no email provider.

## Rules

- Never persist JSON documents, either as a blob per entity or inside a column. Use relational tables with typed columns.
- Don't poll for updates. The free plan has a daily request limit, so fetch when the page opens, when the user returns to the tab, after they submit, and when they press refresh.
- Never send a player's ban or ranking to other players before its reveal. Send only who has submitted.
- Every change to a game goes through `changeGame` in `worker/game-access.ts`. It retries if someone else changed the game first, so rule functions must not have side effects.
- Build every response that describes a game with `viewGame`, which decides what each person may see.
- Keep `worker/draft/` free of database, HTTP, clock and randomness. Pass randomness in as `Chance`.
- Rule functions must return the same `Player` object for players they don't change. `saveGame` uses that to find what to write.
