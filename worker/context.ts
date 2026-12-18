import type { Context } from "hono";
import { deleteCookie, getCookie, setCookie } from "hono/cookie";
import { createMiddleware } from "hono/factory";
import {
  type Organiser,
  SESSION_SECONDS,
  useSession,
} from "./auth/sessions.ts";
import { createDb, type Db } from "./db/client.ts";
import type { Actor } from "./draft/game.ts";
import { type Game, GameError } from "./draft/model.ts";
import type { Env } from "./env.ts";

export interface AppEnv {
  Bindings: Env;
  Variables: {
    db: Db;
    organiser: Organiser | null;
    game?: Game;
    actor?: Actor;
  };
}
export type Ctx = Context<AppEnv>;

const SESSION_COOKIE = "session";

export const cookieOptions = {
  httpOnly: true,
  secure: true,
  sameSite: "Lax",
  path: "/api",
} as const;

export const withContext = createMiddleware<AppEnv>(async (c, next) => {
  const db = createDb(c.env.DB);
  c.set("db", db);
  const token = sessionToken(c);
  const session = token ? await useSession(db, token, new Date()) : null;
  c.set("organiser", session?.organiser ?? null);
  if (token && session?.extended) setSession(c, token);
  await next();
});

export function sessionToken(c: Ctx): string | undefined {
  return getCookie(c, SESSION_COOKIE);
}

export function setSession(c: Ctx, token: string): void {
  setCookie(c, SESSION_COOKIE, token, {
    ...cookieOptions,
    maxAge: SESSION_SECONDS,
  });
}

export function clearSession(c: Ctx): string | undefined {
  return deleteCookie(c, SESSION_COOKIE, cookieOptions);
}

export function requireOrganiser(c: Ctx): Organiser {
  const organiser = c.get("organiser");
  if (!organiser)
    throw new GameError("forbidden", "Sign in to organise games.");
  return organiser;
}
