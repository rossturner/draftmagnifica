import { afterEach, describe, expect, it, vi } from "vitest";
import { sha256 } from "../../worker/auth/crypto.ts";
import {
  organiserFromToken,
  SESSION_SECONDS,
  signIn,
} from "../../worker/auth/sessions.ts";
import { db, env } from "../support.ts";
import { Browser, origin, signedIn } from "./browser.ts";
import { setUp } from "./game-setup.ts";

afterEach(() => vi.restoreAllMocks());

const replyWith = (profile: object) =>
  vi
    .spyOn(globalThis, "fetch")
    .mockImplementation(async (input) =>
      String(input).includes("token")
        ? Response.json({ access_token: "token" })
        : Response.json(profile),
    );

async function start(browser: Browser, provider: string): Promise<URL> {
  const response = await browser.send("GET", `/auth/${provider}/start`);
  expect(response.status).toBe(302);
  return new URL(response.headers.get("Location")!);
}

const me = (browser: Browser) =>
  browser.ok<{
    organiser: { displayName: string; email: string | null } | null;
  }>("GET", "/auth/me");

describe("organiser sign-in", () => {
  it.each([
    ["google", { sub: "1", name: "Olive" }, "openid profile email"],
    [
      "discord",
      { id: "1", username: "olive", global_name: "Olive" },
      "identify email",
    ],
  ])("signs in with %s", async (provider, profile, scope) => {
    const browser = new Browser();
    const url = await start(browser, provider);
    expect(url.searchParams.get("scope")).toBe(scope);
    expect(url.searchParams.get("redirect_uri")).toBe(
      `${origin}/api/auth/${provider}/callback`,
    );
    const fetched = replyWith(profile);
    const response = await browser.send(
      "GET",
      `/auth/${provider}/callback?code=c&state=${url.searchParams.get("state")}`,
    );
    expect(response.headers.get("Location")).toBe("/games");
    const sent = fetched.mock.calls[0]![1]!.body as URLSearchParams;
    expect(sent.get("code_verifier")).toBeTruthy();
    expect((await me(browser)).organiser).toEqual({
      displayName: "Olive",
      email: null,
    });
  });

  it("rejects a callback that this browser did not start", async () => {
    const fetched = replyWith({ id: "1" });
    const browser = new Browser();
    await start(browser, "discord");
    for (const [who, query] of [
      [browser, "code=c&state=wrong"],
      [new Browser(), "code=c&state=any"],
    ] as const) {
      const response = await who.send("GET", `/auth/discord/callback?${query}`);
      expect(response.headers.get("Location")).toBe("/?sign-in=failed");
    }
    expect(fetched).not.toHaveBeenCalled();
  });

  it("fails politely when the provider refuses or sends no id", async () => {
    const browser = new Browser();
    const url = await start(browser, "discord");
    replyWith({});
    const response = await browser.send(
      "GET",
      `/auth/discord/callback?code=c&state=${url.searchParams.get("state")}`,
    );
    expect(response.headers.get("Location")).toBe("/?sign-in=failed");
    expect((await me(browser)).organiser).toBeNull();
  });

  it.each([
    [
      "the token request throws",
      () =>
        vi
          .spyOn(globalThis, "fetch")
          .mockRejectedValue(new TypeError("network down")),
    ],
    [
      "the token endpoint answers with an error",
      () =>
        vi
          .spyOn(globalThis, "fetch")
          .mockResolvedValue(new Response("no", { status: 400 })),
    ],
    [
      "the profile body is not JSON",
      () =>
        vi
          .spyOn(globalThis, "fetch")
          .mockImplementation(async (input) =>
            String(input).includes("token")
              ? Response.json({ access_token: "token" })
              : new Response("<html>"),
          ),
    ],
    ["the profile body is null", () => replyWith(null as unknown as object)],
  ])("fails politely when %s", async (_name, mock) => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const browser = new Browser();
    const url = await start(browser, "discord");
    mock();
    const response = await browser.send(
      "GET",
      `/auth/discord/callback?code=c&state=${url.searchParams.get("state")}`,
    );
    expect(response.headers.get("Location")).toBe("/?sign-in=failed");
    expect(browser.cookies.has("session")).toBe(false);
    expect((await me(browser)).organiser).toBeNull();
  });

  it("returns to the homepage when someone cancels at the provider", async () => {
    const browser = new Browser();
    const url = await start(browser, "google");
    const state = url.searchParams.get("state");
    const response = await browser.send(
      "GET",
      `/auth/google/callback?error=access_denied&state=${state}`,
    );
    expect(response.headers.get("Location")).toBe("/");
    expect(browser.cookies.has("oauth")).toBe(false);
  });

  it("sets cookies only for the API, over HTTPS, out of reach of scripts", async () => {
    const browser = new Browser();
    const started = await browser.send("GET", "/auth/discord/start");
    expect(started.headers.getSetCookie()).toEqual([
      expect.stringMatching(
        /^oauth=[^;]+; Max-Age=600; Path=\/api; HttpOnly; Secure; SameSite=Lax$/,
      ),
    ]);
    const state = new URL(started.headers.get("Location")!).searchParams.get(
      "state",
    );
    replyWith({ id: "cookies", username: "olive" });
    const callback = await browser.send(
      "GET",
      `/auth/discord/callback?code=c&state=${state}`,
    );
    const cookies = callback.headers.getSetCookie();
    expect(cookies).toContainEqual(
      expect.stringMatching(
        /^oauth=; Max-Age=0; Path=\/api; HttpOnly; Secure; SameSite=Lax$/,
      ),
    );
    expect(cookies).toContainEqual(
      expect.stringMatching(
        /^session=[^;]+; Max-Age=2592000; Path=\/api; HttpOnly; Secure; SameSite=Lax$/,
      ),
    );
    expect(browser.cookies.has("oauth")).toBe(false);
  });

  it("refuses a callback replayed after it has been used", async () => {
    const browser = new Browser();
    const url = await start(browser, "discord");
    replyWith({ id: "replay", username: "olive" });
    const path = `/auth/discord/callback?code=c&state=${url.searchParams.get("state")}`;
    expect((await browser.send("GET", path)).headers.get("Location")).toBe(
      "/games",
    );
    expect((await browser.send("GET", path)).headers.get("Location")).toBe(
      "/?sign-in=failed",
    );
  });

  it("refuses a sign-in started with one provider and finished at the other's address", async () => {
    const fetched = replyWith({ sub: "1" });
    const browser = new Browser();
    const url = await start(browser, "discord");
    const response = await browser.send(
      "GET",
      `/auth/google/callback?code=c&state=${url.searchParams.get("state")}`,
    );
    expect(response.headers.get("Location")).toBe("/?sign-in=failed");
    expect(fetched).not.toHaveBeenCalled();
  });

  it("ends the previous session when signing in again", async () => {
    const browser = await signedIn("again");
    const old = browser.cookies.get("session")!;
    const url = await start(browser, "discord");
    replyWith({ id: "again", username: "olive" });
    await browser.send(
      "GET",
      `/auth/discord/callback?code=c&state=${url.searchParams.get("state")}`,
    );
    expect(browser.cookies.get("session")).not.toBe(old);
    expect(await organiserFromToken(db, old, new Date())).toBeNull();
    expect((await me(browser)).organiser).not.toBeNull();
  });

  it("keeps one organiser per account, and ends sessions on time and on sign-out", async () => {
    const now = new Date("2026-06-01T00:00:00Z");
    const profile = { id: "same", name: "Olive" };
    const first = await signIn(db, env.DB, "discord", profile, now);
    const second = await signIn(
      db,
      env.DB,
      "discord",
      { ...profile, name: "Olivia" },
      now,
    );
    const google = await signIn(db, env.DB, "google", profile, now);
    const organiser = await organiserFromToken(db, first, now);
    expect(await organiserFromToken(db, second, now)).toEqual(organiser);
    expect(organiser!.displayName).toBe("Olive");
    expect((await organiserFromToken(db, google, now))!.id).not.toBe(
      organiser!.id,
    );
    expect(
      await organiserFromToken(
        db,
        first,
        new Date(now.getTime() + SESSION_SECONDS * 1000),
      ),
    ).toBeNull();

    const browser = new Browser();
    const token = await signIn(db, env.DB, "discord", profile, new Date());
    browser.cookies.set("session", token);
    await browser.ok("POST", "/auth/sign-out", {});
    expect(browser.cookies.has("session")).toBe(false);
    expect(await organiserFromToken(db, token, new Date())).toBeNull();
  });

  describe("keeping the organiser signed in", () => {
    const DAY = 24 * 60 * 60 * 1000;
    const sessionFor = async (browser: Browser) => {
      const rows = await db
        .selectFrom("organiser_session")
        .select(["token_hash", "expires_at"])
        .execute();
      const hash = await sha256(browser.cookies.get("session")!);
      return rows.find((r) => r.token_hash === hash)!;
    };
    const expireIn = async (browser: Browser, ms: number) => {
      const { token_hash } = await sessionFor(browser);
      await db
        .updateTable("organiser_session")
        .set({ expires_at: new Date(Date.now() + ms).toISOString() })
        .where("token_hash", "=", token_hash)
        .execute();
    };

    it("starts the 30 days again when the organiser comes back after a day or more", async () => {
      const browser = await signedIn();
      await expireIn(browser, 10 * DAY);
      const response = await browser.send("GET", "/auth/me");
      expect(response.headers.getSetCookie()).toContainEqual(
        expect.stringMatching(
          /^session=[^;]+; Max-Age=2592000; Path=\/api; HttpOnly; Secure; SameSite=Lax$/,
        ),
      );
      const left =
        new Date((await sessionFor(browser)).expires_at).getTime() - Date.now();
      expect(left).toBeGreaterThan(SESSION_SECONDS * 1000 - 60_000);
    });

    it("writes nothing when the session was extended within the last day", async () => {
      const browser = await signedIn();
      await expireIn(browser, SESSION_SECONDS * 1000 - DAY / 2);
      const before = (await sessionFor(browser)).expires_at;
      const response = await browser.send("GET", "/auth/me");
      expect(response.headers.getSetCookie()).toEqual([]);
      expect((await sessionFor(browser)).expires_at).toBe(before);
    });

    it("does not bring back a session that has run out", async () => {
      const browser = await signedIn();
      await expireIn(browser, -DAY);
      expect((await me(browser)).organiser).toBeNull();
    });
  });

  it("stores session tokens only as hashes", async () => {
    const token = await signIn(
      db,
      env.DB,
      "discord",
      { id: "hash", name: "Olive" },
      new Date(),
    );
    const rows = await db
      .selectFrom("organiser_session")
      .select("token_hash")
      .execute();
    expect(rows.map((r) => r.token_hash)).not.toContain(token);
  });
});

describe("the organiser’s email address", () => {
  const signInWith = async (provider: string, profile: object) => {
    const browser = new Browser();
    const url = await start(browser, provider);
    replyWith(profile);
    await browser.send(
      "GET",
      `/auth/${provider}/callback?code=c&state=${url.searchParams.get("state")}`,
    );
    vi.restoreAllMocks();
    return browser;
  };
  const emailOf = async (provider: "google" | "discord", id: string) =>
    (
      await db
        .selectFrom("organiser")
        .innerJoin(
          "organiser_identity",
          "organiser_identity.organiser_id",
          "organiser.id",
        )
        .select("organiser.email")
        .where("provider", "=", provider)
        .where("provider_user_id", "=", id)
        .executeTakeFirstOrThrow()
    ).email;

  it.each([
    [
      "google",
      {
        sub: "mail-g",
        name: "Olive",
        email: "olive@example.com",
        email_verified: true,
      },
    ],
    [
      "discord",
      {
        id: "mail-d",
        username: "olive",
        email: "olive@example.com",
        verified: true,
      },
    ],
  ] as const)(
    "stores the verified address %s gives",
    async (provider, profile) => {
      await signInWith(provider, profile);
      expect(
        await emailOf(provider, "sub" in profile ? profile.sub : profile.id),
      ).toBe("olive@example.com");
    },
  );

  it.each([
    [
      "google",
      {
        sub: "unverified-g",
        name: "Olive",
        email: "olive@example.com",
        email_verified: false,
      },
    ],
    [
      "discord",
      {
        id: "unverified-d",
        username: "olive",
        email: "olive@example.com",
        verified: false,
      },
    ],
    ["discord", { id: "none-d", username: "olive" }],
  ] as const)(
    "stores no address when %s has not verified one",
    async (provider, profile) => {
      await signInWith(provider, profile);
      expect(
        await emailOf(provider, "sub" in profile ? profile.sub : profile.id),
      ).toBeNull();
    },
  );

  it("keeps the address up to date at each sign-in", async () => {
    await signInWith("google", {
      sub: "moves",
      name: "Olive",
      email: "old@example.com",
      email_verified: true,
    });
    await signInWith("google", {
      sub: "moves",
      name: "Olive",
      email: "new@example.com",
      email_verified: true,
    });
    expect(await emailOf("google", "moves")).toBe("new@example.com");
  });

  it("shows the organiser their own address", async () => {
    const browser = await signInWith("google", {
      sub: "own",
      name: "Olive",
      email: "olive@example.com",
      email_verified: true,
    });
    expect((await me(browser)).organiser).toEqual({
      displayName: "Olive",
      email: "olive@example.com",
    });
  });
});

describe("changing the display name", () => {
  it("renames the organiser, trimming the name", async () => {
    const browser = await signedIn("rename");
    expect(
      await browser.ok("PUT", "/auth/me", { displayName: "  Ross  " }),
    ).toEqual({ organiser: { displayName: "Ross", email: null } });
    expect((await me(browser)).organiser).toEqual({
      displayName: "Ross",
      email: null,
    });
  });

  it("keeps the chosen name when the organiser signs in again", async () => {
    const browser = await signedIn("keeps-name");
    await browser.ok("PUT", "/auth/me", { displayName: "Ross" });
    const url = await start(browser, "discord");
    replyWith({
      id: "keeps-name",
      username: "ross",
      global_name: "Ross Taylor-Turner",
    });
    await browser.send(
      "GET",
      `/auth/discord/callback?code=c&state=${url.searchParams.get("state")}`,
    );
    expect((await me(browser)).organiser).toMatchObject({
      displayName: "Ross",
    });
  });

  it.each([
    ["   ", "Enter a name."],
    ["x".repeat(41), "A name can be at most 40 characters."],
  ])("refuses the name %j", async (displayName, error) => {
    const browser = await signedIn("bad-name");
    const refused = await browser.send("PUT", "/auth/me", { displayName });
    expect(refused.status).toBe(400);
    expect(await refused.json()).toEqual({ error, field: "displayName" });
    expect((await me(browser)).organiser).toMatchObject({
      displayName: "Olive",
    });
  });

  it("needs a signed-in organiser", async () => {
    expect(
      (await new Browser().send("PUT", "/auth/me", { displayName: "Ross" }))
        .status,
    ).toBe(403);
  });
});

describe("deleting an account", () => {
  const count = async (
    table:
      | "organiser"
      | "organiser_identity"
      | "organiser_session"
      | "game"
      | "player",
  ) => {
    const row = await db
      .selectFrom(table)
      .select((eb) => eb.fn.countAll<number>().as("n"))
      .executeTakeFirstOrThrow();
    return row.n;
  };

  it("deletes the organiser, their sessions and every game they created", async () => {
    const mine = await setUp();
    const theirs = await setUp();
    const before = {
      organisers: await count("organiser"),
      identities: await count("organiser_identity"),
      sessions: await count("organiser_session"),
      games: await count("game"),
      players: await count("player"),
    };
    expect(await mine.organiser.ok("DELETE", "/auth/me")).toEqual({ ok: true });
    expect(mine.organiser.cookies.has("session")).toBe(false);
    expect((await mine.players[0]!.browser.send("GET", mine.path)).status).toBe(
      404,
    );
    expect(await count("organiser")).toBe(before.organisers - 1);
    expect(await count("organiser_identity")).toBe(before.identities - 1);
    expect(await count("organiser_session")).toBe(before.sessions - 1);
    expect(await count("game")).toBe(before.games - 1);
    expect(await count("player")).toBe(before.players - 3);
    expect((await theirs.organiser.send("GET", theirs.path)).status).toBe(200);
  });

  it("ends the sessions the organiser has in other browsers", async () => {
    const [here, there] = [
      await signedIn("same-account"),
      await signedIn("same-account"),
    ];
    await here.ok("DELETE", "/auth/me");
    expect((await me(there)).organiser).toBeNull();
    expect((await there.send("POST", "/games", {})).status).toBe(403);
  });

  it("lets the same account sign in afresh afterwards, with no games", async () => {
    const first = await signedIn("returning");
    await first.ok("DELETE", "/auth/me");
    const again = await signedIn("returning");
    expect(await again.ok("GET", "/games")).toEqual({ games: [] });
  });

  it("needs a signed-in organiser", async () => {
    expect((await new Browser().send("DELETE", "/auth/me")).status).toBe(403);
  });
});

describe("every request", () => {
  it("refuses changes sent from another site", async () => {
    const browser = await signedIn();
    const response = await browser.send("POST", "/auth/sign-out", undefined, {
      Origin: "https://elsewhere.example",
      "Content-Type": "application/x-www-form-urlencoded",
    });
    expect(response.status).toBe(403);
    expect(response.headers.get("Cache-Control")).toBe("no-store");
    expect(response.headers.get("Referrer-Policy")).toBe("no-referrer");
    expect((await me(browser)).organiser).not.toBeNull();
  });

  it("never lets a response be cached or leak its address", async () => {
    const response = await new Browser().send("GET", "/auth/me");
    expect(response.headers.get("Cache-Control")).toBe("no-store");
    expect(response.headers.get("Referrer-Policy")).toBe("no-referrer");
  });

  it("answers an unknown address with 404", async () => {
    expect((await new Browser().send("GET", "/nope")).status).toBe(404);
  });
});
