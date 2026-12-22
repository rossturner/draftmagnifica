[![The Draft Magnifica homepage, with a balanced six-player map](docs/images/homepage.webp)](https://draftmagnifica.com)

# Draft Magnifica

A free website for groups who meet up to play Twilight Imperium 4th Edition. Settle the factions and the map together in the days beforehand, then keep track of objectives, points and turns while you play.

**Use it at [draftmagnifica.com](https://draftmagnifica.com).** The organiser signs in with Google or Discord and sends each player a personal link. Players do not need an account.

## What it does

- **Factions:** players ban and rank factions in secret, or each choose from a few offered to them.
- **Map:** players place systems in turn from their own hands, as they would at the table, or the organiser prepares the map.
- **Milty draft:** a snake draft of slices, factions and seats, including the Milty EQ and Nucleus variants.
- **Twilight's Fall:** the setup and the splices of the alternative game mode from Thunder's Edge.
- **Game day:** rounds, strategy cards, objectives, laws and victory points, with a shared screen for the whole table to see.
- **Map builder:** draw, deal, balance and share maps for 3 to 9 players. It [works without signing in](https://draftmagnifica.com/boards).

It covers the base game, Prophecy of Kings and Thunder's Edge, and the fan-made Discordant Stars and Uncharted Space. The [roadmap](docs/roadmap.md) lists everything that is built and what is planned.

## Run it locally

You need Node 24. You do not need a Cloudflare account.

```sh
git clone https://github.com/rossturner/draftmagnifica.git
cd draftmagnifica
npm install
cp .dev.vars.example .dev.vars
npm run db:migrate
npm run dev
```

The site is then at http://localhost:5173, and the map builder works straight away. Creating a game needs a sign-in, so create an OAuth app with Google or Discord and put its ID and secret in `.dev.vars`. Allow these redirect addresses, changing the port if yours differs:

- `http://localhost:5173/api/auth/google/callback`
- `http://localhost:5173/api/auth/discord/callback`

## Contribute

Bug reports, ideas and pull requests are welcome. For anything larger than a small fix, open an issue first so that the approach can be agreed before you spend time on it.

The site is written in TypeScript: a React app and a Hono API, served by one Cloudflare Worker with a D1 database. These documents explain the rest:

- [Architecture and development practices](docs/architecture.md): how the code is laid out, what must stay secret and how the text on the pages is written
- [Testing strategy](docs/testing.md): which changes need a test
- [Twilight Imperium reference](docs/twilight-imperium.md): the rules, factions and tiles that the code depends on

Run `npm test`, `npm run lint` and `npm run build` before you open a pull request. [CLAUDE.md](CLAUDE.md) holds the project's rules for AI coding agents, and it is a useful summary for people too.

### Commands

| Command | What it does |
|---|---|
| `npm test` | Runs every test |
| `npm run typecheck` | Checks types |
| `npm run lint` | Checks for common mistakes |
| `npm run build` | Typechecks and builds for production |
| `npx vitest --changed` | Runs only the tests that uncommitted changes affect, and again on each save |
| `npx vitest --project rules` | Runs only the draft and map rules (`worker` and `pages` are the other projects) |
| `npm run icons` | Fetches the faction and King icons again. Only needed when the list of factions or Kings changes |
| `npm run tiles` | Paints the artwork of every system tile into `public/tiles/` and rebuilds the tile library page. `npm run tiles -- 18 4254` paints only those tiles |
| `npm run tiles:library` | Serves the tile library at http://localhost:5199: each tile's original art beside our drawing, at full size and at map size |
| `npm run tiles:originals` | Downloads the original tile art that the library compares against. It is kept out of the repository |
| `npm run db:migrate` | Applies migrations to the local database |
| `npm run db:types` | Regenerates `worker/db/types.ts` from the migrations |
| `npm run check:migrations` | Checks that merged migrations are unchanged and that none contains `BEGIN` or `COMMIT` |
| `npm run check:database` | Checks that `cloudflare.config.ts` and the `db:migrate` script name the same D1 database |

### Change the database

Add a numbered SQL file to `migrations/`, then run `npm run db:types` and `npm run db:migrate`. Never edit a migration that has been merged: CI rejects it. Migrations run just before new code goes live, so each one must also work with the code already running.

## Host your own copy

The site fits within Cloudflare's free plan.

1. Log in with `npx cf login`, then create a database with `npx cf d1 create --name <name>`.
2. Put the new database's ID in both `cloudflare.config.ts` and the `db:migrate` script in `package.json`. In `cloudflare.config.ts`, also change `domains` to a domain in your Cloudflare account.
3. Apply the migrations with `npx cf d1 migrations apply <database-id>`.
4. Copy `.dev.vars.example` to `.env.production`, which git ignores, and fill in every value. Use a long random value for `LINK_SECRET`, and do not change it later: that cancels every player's link.
5. Deploy with `npx cf deploy --secrets-file .env.production`.

In your OAuth app, allow the same redirect addresses as above with your own domain. For later releases, run the tests, apply any new migrations, then run `npx cf deploy`.

`.github/workflows/ci.yml` runs the checks on every pull request. It can also deploy each push to `main`, once the GitHub repository has the secret `CLOUDFLARE_API_TOKEN` and the variables `CLOUDFLARE_ACCOUNT_ID` and `D1_DATABASE_ID`.

## Licence and credits

The code is in the public domain under the [Unlicense](LICENSE): use it, change it and share it as you like, with no conditions.

The licence does not cover art, or other material that belongs to other people. Twilight Imperium, its names, card text and faction symbols belong to Fantasy Flight Games, and Discordant Stars and Uncharted Space belong to their creators. The faction and King icons in `public/factions/` and `public/kings/` come from [AsyncTI4](https://github.com/AsyncTI4/TI4_map_generator_bot), as does much of the card data. The system tiles are drawn by this project.

Draft Magnifica is a fan project and is not affiliated with Fantasy Flight Games.
