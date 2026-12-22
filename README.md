# Draft Magnifica

A site for organising games of Twilight Imperium 4th Edition before game day. An organiser creates a game, and each player opens a personal link to take part in the faction draft.

A fan project, not affiliated with Fantasy Flight Games.

## Run it locally

You need Node 24.

```sh
npm install
cp .dev.vars.example .dev.vars
npm run db:migrate
npm run dev
```

To sign in locally, create an OAuth app with Google or Discord and put its ID and secret in `.dev.vars`. Allow these redirect addresses, changing the port if yours differs:

- `http://localhost:5173/api/auth/google/callback`
- `http://localhost:5173/api/auth/discord/callback`

## Commands

| Command | What it does |
|---|---|
| `npm test` | Runs every test. See [Testing strategy](docs/testing.md) |
| `npm run typecheck` | Checks types |
| `npm run lint` | Checks for common mistakes |
| `npm run build` | Typechecks and builds for production |
| `npx vitest --changed` | Runs only the tests that uncommitted changes affect, and again on each save |
| `npx vitest --project rules` | Runs only the draft and map rules (`worker` and `pages` are the other projects) |
| `npm run icons` | Fetches the faction icons and the King icons again. Only needed when the list of factions or Kings changes |
| `npm run tiles` | Paints the artwork of every system tile into `public/tiles/` and rebuilds the tile library page. `npm run tiles -- 18 4254` paints only those tiles |
| `npm run tiles:library` | Serves the tile library at http://localhost:5199: each tile's original art beside our drawing, at full size and at map size |
| `npm run tiles:originals` | Downloads the original tile art that the library compares against. It is kept out of the repository |
| `npm run db:migrate` | Applies migrations to the local database |
| `npm run db:types` | Regenerates `worker/db/types.ts` from the migrations |
| `npm run check:migrations` | Checks that merged migrations are unchanged and that none contains `BEGIN` or `COMMIT` |
| `npm run check:database` | Checks that `cloudflare.config.ts` and the `db:migrate` script name the same D1 database |

## Change the database

Add a numbered SQL file to `migrations/`, then run `npm run db:types` and `npm run db:migrate`. Never edit a migration that has been merged: CI rejects it. Migrations run just before new code goes live, so each one must also work with the code already running.

## Deploy

The site runs at https://draftmagnifica.com and is deployed by hand from a machine logged in to its Cloudflare account (`npx cf login`). Deploy only when the owner asks.

1. Run `npm test`, `npm run lint` and `npm run build`, and commit.
2. If there are new migrations, apply them to the production database first: `npx cf d1 migrations apply 968e968e-9711-46ea-bcaa-d1b94856d101`. Each migration must work with the code already running, because it goes live before the new code does.
3. Run `npx cf deploy --message "<what changed>"`.

The first deploy that includes the game in play creates the `GameRoom` Durable Object, which holds each game's live connections. It also needs migrations 0005 to 0014 applied with it, so run step 2 first.

The secrets listed in `.dev.vars.example` are already set on the Worker. To change one, use `npx cf workers secrets update <NAME> --worker draftmagnifica`. Changing `LINK_SECRET` cancels every player's link.

`.github/workflows/ci.yml` can take over deploys from pushes to `main` once the repository is on GitHub with the secret `CLOUDFLARE_API_TOKEN` and the variables `CLOUDFLARE_ACCOUNT_ID` and `D1_DATABASE_ID`. CI checks that the database ID matches `cloudflare.config.ts` and `package.json` before migrating or deploying.
