import { describe, expect, it } from 'vitest'
import { when } from './format'

describe('when', () => {
  it('keeps "8:20 am" together so "am" never sits alone on a line', () => {
    const text = when('2026-12-19T01:20:00Z', true, 'en')
    expect(text).toMatch(/8:20\u00a0am$/)
  })
})
