import { describe, expect, it } from 'vitest'
import { ApiError, answer } from './api.ts'
import { copy } from './copy.ts'

describe('answer', () => {
  it('falls back to the site’s wording when the refusal has no message', async () => {
    const error = await answer(Promise.resolve(Response.json({}, { status: 500 }))).then(
      () => null,
      (caught: unknown) => caught,
    )
    expect(error).toBeInstanceOf(ApiError)
    expect((error as ApiError).message).toBe(copy.site.wentWrong)
    expect((error as ApiError).status).toBe(500)
  })

  it('says the site could not be reached when the request never gets an answer', async () => {
    const error = await answer(Promise.reject(new TypeError('Failed to fetch'))).then(
      () => null,
      (caught: unknown) => caught,
    )
    expect(error).toBeInstanceOf(ApiError)
    expect((error as ApiError).message).toBe(copy.site.offline)
    expect((error as ApiError).status).toBe(0)
  })

  it('fails when a successful answer is not readable', async () => {
    const error = await answer(Promise.resolve(new Response('<html>', { status: 200 }))).then(
      () => null,
      (caught: unknown) => caught,
    )
    expect(error).toBeInstanceOf(ApiError)
    expect((error as ApiError).message).toBe(copy.site.wentWrong)
  })

  it('accepts a successful answer with no body', async () => {
    expect(await answer(Promise.resolve(new Response(null, { status: 204 })))).toBeUndefined()
  })
})
