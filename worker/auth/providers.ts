import type { Env } from '../env.ts'

export type ProviderName = 'google' | 'discord'

interface Provider {
  authorizeUrl: string
  tokenUrl: string
  profileUrl: string
  scope: string
  credentials(env: Env): { id: string; secret: string }
  profile(body: Record<string, unknown>): { id: unknown; name: unknown; email: unknown }
}

export interface Profile {
  id: string
  name: string
  email?: string | null
}

export const providers: Record<ProviderName, Provider> = {
  google: {
    authorizeUrl: 'https://accounts.google.com/o/oauth2/v2/auth',
    tokenUrl: 'https://oauth2.googleapis.com/token',
    profileUrl: 'https://openidconnect.googleapis.com/v1/userinfo',
    scope: 'openid profile email',
    credentials: (env) => ({ id: env.GOOGLE_CLIENT_ID, secret: env.GOOGLE_CLIENT_SECRET }),
    profile: (body) => ({ id: body.sub, name: body.name, email: body.email_verified === true ? body.email : null }),
  },
  discord: {
    authorizeUrl: 'https://discord.com/oauth2/authorize',
    tokenUrl: 'https://discord.com/api/oauth2/token',
    profileUrl: 'https://discord.com/api/users/@me',
    scope: 'identify email',
    credentials: (env) => ({ id: env.DISCORD_CLIENT_ID, secret: env.DISCORD_CLIENT_SECRET }),
    profile: (body) => ({ id: body.id, name: body.global_name ?? body.username, email: body.verified === true ? body.email : null }),
  },
}

export function authorizeUrl(
  provider: Provider,
  env: Env,
  redirectUri: string,
  state: string,
  challenge: string,
): string {
  const url = new URL(provider.authorizeUrl)
  url.search = new URLSearchParams({
    response_type: 'code',
    client_id: provider.credentials(env).id,
    redirect_uri: redirectUri,
    scope: provider.scope,
    state,
    code_challenge: challenge,
    code_challenge_method: 'S256',
  }).toString()
  return url.href
}

export async function fetchProfile(
  provider: Provider,
  env: Env,
  redirectUri: string,
  code: string,
  verifier: string,
): Promise<Profile | null> {
  try {
    return await exchangeCode(provider, env, redirectUri, code, verifier)
  } catch (error) {
    console.error('Sign-in with the provider failed:', error instanceof Error ? error.name : 'unknown error')
    return null
  }
}

async function exchangeCode(
  provider: Provider,
  env: Env,
  redirectUri: string,
  code: string,
  verifier: string,
): Promise<Profile | null> {
  const { id, secret } = provider.credentials(env)
  const tokenResponse = await fetch(provider.tokenUrl, {
    method: 'POST',
    body: new URLSearchParams({
      grant_type: 'authorization_code',
      client_id: id,
      client_secret: secret,
      redirect_uri: redirectUri,
      code,
      code_verifier: verifier,
    }),
  })
  if (!tokenResponse.ok) return null
  const { access_token: token } = await tokenResponse.json<{ access_token?: string }>()
  if (!token) return null
  const profileResponse = await fetch(provider.profileUrl, { headers: { Authorization: `Bearer ${token}` } })
  if (!profileResponse.ok) return null
  const body: unknown = await profileResponse.json()
  if (typeof body !== 'object' || body === null || Array.isArray(body)) return null
  const profile = provider.profile(body as Record<string, unknown>)
  if (typeof profile.id !== 'string' || !profile.id) return null
  return {
    id: profile.id,
    name: typeof profile.name === 'string' && profile.name ? profile.name : 'Organiser',
    email: typeof profile.email === 'string' && profile.email ? profile.email : null,
  }
}
