import { type Db, runBatch } from "../db/client.ts";
import { randomToken, sha256 } from "./crypto.ts";
import type { Profile, ProviderName } from "./providers.ts";

export const SESSION_SECONDS = 30 * 24 * 60 * 60;
const EXTEND_AFTER_SECONDS = 24 * 60 * 60;

export interface Organiser {
  id: string;
  displayName: string;
  email: string | null;
}

export async function signIn(
  db: Db,
  d1: D1Database,
  provider: ProviderName,
  profile: Profile,
  now: Date,
): Promise<string> {
  const identity = () =>
    db
      .selectFrom("organiser_identity")
      .select("organiser_id")
      .where("provider", "=", provider)
      .where("provider_user_id", "=", profile.id)
      .executeTakeFirst();

  const email = profile.email ?? null;
  let organiserId = (await identity())?.organiser_id;
  if (organiserId) {
    await db
      .updateTable("organiser")
      .set({ email })
      .where("id", "=", organiserId)
      .execute();
  } else {
    organiserId = crypto.randomUUID();
    try {
      await runBatch(d1, [
        db
          .insertInto("organiser")
          .values({
            id: organiserId,
            display_name: profile.name,
            email,
            created_at: now.toISOString(),
          }),
        db
          .insertInto("organiser_identity")
          .values({
            provider,
            provider_user_id: profile.id,
            organiser_id: organiserId,
          }),
      ]);
    } catch (error) {
      const existing = await identity();
      if (!existing) throw error;
      organiserId = existing.organiser_id;
    }
  }

  const token = randomToken();
  const expires = new Date(now.getTime() + SESSION_SECONDS * 1000);
  await runBatch(d1, [
    db
      .deleteFrom("organiser_session")
      .where("expires_at", "<=", now.toISOString()),
    db
      .insertInto("organiser_session")
      .values({
        token_hash: await sha256(token),
        organiser_id: organiserId,
        expires_at: expires.toISOString(),
      }),
  ]);
  return token;
}

export async function organiserFromToken(
  db: Db,
  token: string,
  now: Date,
): Promise<Organiser | null> {
  return (await findSession(db, token, now))?.organiser ?? null;
}

export async function useSession(
  db: Db,
  token: string,
  now: Date,
): Promise<{ organiser: Organiser; extended: boolean } | null> {
  const session = await findSession(db, token, now);
  if (!session) return null;
  const fresh = new Date(now.getTime() + SESSION_SECONDS * 1000);
  if (
    fresh.getTime() - session.expiresAt.getTime() <
    EXTEND_AFTER_SECONDS * 1000
  ) {
    return { organiser: session.organiser, extended: false };
  }
  await db
    .updateTable("organiser_session")
    .set({ expires_at: fresh.toISOString() })
    .where("token_hash", "=", session.tokenHash)
    .execute();
  return { organiser: session.organiser, extended: true };
}

async function findSession(db: Db, token: string, now: Date) {
  const tokenHash = await sha256(token);
  const row = await db
    .selectFrom("organiser_session")
    .innerJoin("organiser", "organiser.id", "organiser_session.organiser_id")
    .select([
      "organiser.id",
      "organiser.display_name as displayName",
      "organiser.email",
      "organiser_session.expires_at",
    ])
    .where("token_hash", "=", tokenHash)
    .where("expires_at", ">", now.toISOString())
    .executeTakeFirst();
  if (!row) return null;
  const { expires_at, ...organiser } = row;
  return { organiser, tokenHash, expiresAt: new Date(expires_at) };
}

export async function signOut(db: Db, token: string): Promise<void> {
  await db
    .deleteFrom("organiser_session")
    .where("token_hash", "=", await sha256(token))
    .execute();
}

export async function renameOrganiser(
  db: Db,
  organiserId: string,
  displayName: string,
): Promise<void> {
  await db
    .updateTable("organiser")
    .set({ display_name: displayName })
    .where("id", "=", organiserId)
    .execute();
}

export async function deleteOrganiser(
  db: Db,
  organiserId: string,
): Promise<void> {
  await db.deleteFrom("organiser").where("id", "=", organiserId).execute();
}
