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
| `npm test` | Runs the Worker tests against a local database and the page tests |
| `npm run typecheck` | Checks types |
| `npm run lint` | Checks for common mistakes |
| `npm run build` | Typechecks and builds for production |
| `npx vitest run --project pages` | Runs only the page tests (`--project worker` runs only the Worker tests) |
| `npm run icons` | Fetches the faction icons again. Only needed when the list of factions changes |
| `npm run db:migrate` | Applies migrations to the local database |
| `npm run db:types` | Regenerates `worker/db/types.ts` from the migrations |
| `npm run check:migrations` | Checks that merged migrations are unchanged and that none contains `BEGIN` or `COMMIT` |
| `npm run check:database` | Checks that `cloudflare.config.ts` and the `db:migrate` script name the same D1 database |

## Change the database

Add a numbered SQL file to `migrations/`, then run `npm run db:types` and `npm run db:migrate`. Never edit a migration that has been merged: CI rejects it. Migrations run just before new code goes live, so each one must also work with the code already running.

## Deploy

Do this once:

1. Create a D1 database named `draftmagnifica` on Cloudflare. Put its ID in `cloudflare.config.ts` and in the `db:migrate` script in `package.json`, replacing the placeholder in both.
2. Set each secret listed in `.dev.vars.example` with `npx cf workers secrets update <NAME> --worker draftmagnifica`. Use a long random value for `LINK_SECRET`. Changing it later cancels every player's link.
3. Add the production redirect addresses to the Google and Discord apps.
4. On GitHub, add the secret `CLOUDFLARE_API_TOKEN` and the variables `CLOUDFLARE_ACCOUNT_ID` and `D1_DATABASE_ID`. `D1_DATABASE_ID` must be the same ID as in `cloudflare.config.ts` and `package.json`. CI checks that all three match and stops before migrating or deploying if they don't, so the code never runs against a database its migrations didn't reach. If you move to a new database, change all three together.

After that, every push to `main` runs the checks, applies new migrations and deploys. Until `D1_DATABASE_ID` is set, only the checks run.
