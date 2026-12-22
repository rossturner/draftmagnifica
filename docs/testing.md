# Testing strategy

Tests are here so that a change cannot quietly break a game people are relying on. They cost time to write, to run and to update, so each one has to be worth it. A small set that people trust and run constantly is better than a large one.

## What earns a test

Write a test when a plausible mistake would cause one of these, and nobody would notice straight away:

- **A wrong result.** Factions, colours, seats, the speaker, seat values or a dealt map come out wrong.
- **A leak.** Someone sees a ban, a ranking or an offered faction before its reveal, or reaches a game that is not theirs.
- **Lost or damaged data.** Two people save at once, or a map loses its Undo steps.
- **Someone locked out.** A link or a sign-in stops working.
- **An action that stops working.** A button sends the wrong thing, or nothing.

A bug that reached people using the site earns a test only if it is one of these.

## What does not

- **Wording.** No test that a sentence, label or heading appears. Use text only to find the control being tested.
- **Looks.** Styling, sizes, spacing, order and overlap. Look at the page in a browser instead.
- **Static display.** That a page shows the data it was given, beyond one test for each page.
- **The absence of something removed.** Once it is gone, it does not need a guard.
- **Migrations.** Never rebuild old tables in a test to replay a migration. It runs once in production and never changes, and the other tests share the database. Check it by hand against a local database with existing games before it is applied.
- **Other people's code.** Material UI, the router, the browser, or anything TypeScript already checks.
- **A second copy.** If the rules prove it, the API and the page do not prove it again. One example of a refusal reaching the page is enough for every refusal.
- **Every variation.** Pick the ordinary case and the edge that is likely to break, not each combination.

Changes to copy or layout therefore need no test. When a test fails because of a deliberate change that broke nothing, delete it or move it to a lower level.

## Where a test goes

Use the first of these that can catch the mistake.

| Project | Files | Runs in | Tests |
| --- | --- | --- | --- |
| `rules` | `test/draft/`, `test/map/` | Node | The draft and map rules, as plain functions. Most tests belong here, because they take about a millisecond. |
| `worker` | `test/api/`, `test/db/` | Workers runtime with a real local D1 | What only the whole Worker can show: who may see and do what, simultaneous saves, links, sign-in, storage and the reference data. |
| `pages` | `src/**/*.test.*` | jsdom | One test for each thing a person does on a page, checking what is sent and what happens next. Also page logic with real states of its own, such as the queue of faction assignments, Undo, and moving the map by touch. |

If page logic needs many cases, move it into a plain function and test that.

## Speed

Keep `npm test` fast. Prefer removing a low-value test to adding a slow one.

| When | Command |
| --- | --- |
| Working on rules | `npx vitest --project rules`, about 2 seconds |
| Working on anything | `npx vitest --changed`, only the tests your changes affect |
| Before a commit | `npm test`, everything |

Page tests are the slow ones, because drawing a large page takes about 50 milliseconds for every change:

- Fill in a field with `enter`, which pastes the text. `user.type` redraws the page for every letter, so keep it for tests about typing itself.
- Fill in only the fields the test needs.
- Follow one action through to its end in one test, instead of drawing the page again for each check.
- Never wait a fixed time for something `waitFor` can watch for.
- When one file takes far longer than the rest, split it. Files run side by side, and the tests in a file do not.

## How the tests run

- `scripts/test.ts` runs `worker` in one process and the other two projects in another, at the same time. Starting one Workers runtime is much quicker than starting several.
- Files in a project share their loaded modules and, in `worker`, the database. A test must not depend on what another left behind. `src/test/setup.ts` clears `localStorage`, mocks and the page after each test. A Worker test creates its own organiser and game.
- `src/test/render.tsx` draws the app at an address, answers the API from a table of routes and records the calls made. `src/test/map.ts` has helpers for the map builder.
- `support.ts` and `fixtures.ts` in `test/draft/` build games at any stage. Randomness comes from a seeded `Chance`, so a failure repeats.
- In `test/api/`, `browser.ts` keeps cookies for each simulated browser, and `game-setup.ts` creates a game and gives each player's browser the cookie that their link would set.
- `vitest.config.ts` bundles the large libraries once for `pages`. When the pages start using a new library that imports React, add it to that list, or the tests load React twice.
- Only Google and Discord are faked.
- Write the failing test first, and see it fail for the expected reason. Keep the output clean by silencing expected `console.error` calls.
