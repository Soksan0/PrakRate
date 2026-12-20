import { describe, expect, it } from 'vitest'
import { MAX_AMOUNT, amountToParam, caretAfterFormat, formatAmountInput, parseAmount, parseAmountParam } from './amount'

describe('formatAmountInput: typed commas are ignored, thousands are grouped for display', () => {
  it('groups every three digits', () => {
    expect(formatAmountInput('10000')).toBe('10,000')
    expect(formatAmountInput('1000000')).toBe('1,000,000')
    expect(formatAmountInput('999')).toBe('999')
  })
  it('ignores a typed comma instead of treating it as a decimal', () => {
    expect(formatAmountInput('1,5')).toBe('15')
  })
  it('keeps pasted grouped numbers as they are', () => {
    expect(formatAmountInput('1,000')).toBe('1,000')
    expect(formatAmountInput('12,345,678')).toBe('12,345,678')
  })
  it('keeps the dot for decimals, including while it is the last character', () => {
    expect(formatAmountInput('100.')).toBe('100.')
    expect(formatAmountInput('1234.5678')).toBe('1,234.5678')
    expect(formatAmountInput('.5')).toBe('0.5')
  })
  it('keeps only the first dot', () => expect(formatAmountInput('1.2.3')).toBe('1.23'))
  it('drops letters, symbols and non-ASCII digits', () => {
    expect(formatAmountInput('abc')).toBe('')
    expect(formatAmountInput('٣٠٠')).toBe('')
    expect(formatAmountInput('<img onerror=1>')).toBe('1')
    expect(formatAmountInput('1e5')).toBe('15')
  })
  it('removes leading zeros but keeps a lone zero', () => {
    expect(formatAmountInput('0012')).toBe('12')
    expect(formatAmountInput('0')).toBe('0')
    expect(formatAmountInput('0.50')).toBe('0.50')
  })
})

describe('parseAmount', () => {
  it('reads grouped text as a number', () => {
    expect(parseAmount('10,000')).toBe(10000)
    expect(parseAmount('1,234.5')).toBe(1234.5)
  })
  it('returns 0 for empty or dot-only text', () => {
    expect(parseAmount('')).toBe(0)
    expect(parseAmount('.')).toBe(0)
  })
  it('allows up to the limit and nothing above it', () => {
    expect(MAX_AMOUNT).toBe(1e12)
    expect(parseAmount('1,000,000,000,000')).toBe(1e12)
    expect(parseAmount('99999999999999999999')).toBeGreaterThan(MAX_AMOUNT)
  })
})

describe('caretAfterFormat: the cursor keeps the same number of digits after it', () => {
  it('stays at the end when typing at the end', () => expect(caretAfterFormat('1,000', 0)).toBe(5))
  it('stays after the typed digit when typing in the middle', () => expect(caretAfterFormat('150,000', 4)).toBe(2))
  it('stays after the dot when a leading zero was added ("." becomes "0.")', () => expect(caretAfterFormat('0.', 0)).toBe(2))
  it('is 0 when every digit is after the cursor', () => expect(caretAfterFormat('12', 2)).toBe(0))
})

describe('long input', () => {
  it('is cut to a length the page can handle, quickly', () => {
    const t0 = performance.now()
    const out = formatAmountInput('9'.repeat(200_000))
    expect(performance.now() - t0).toBeLessThan(200)
    expect(out.replace(/,/g, '').length).toBeLessThanOrEqual(30)
  })
  it('still reads as larger than the limit', () => {
    expect(parseAmount(formatAmountInput('9'.repeat(200_000)))).toBeGreaterThan(MAX_AMOUNT)
  })
})

describe('amount in the address bar', () => {
  it('reads plain decimals and old exponent links', () => {
    expect(parseAmountParam('100')).toBe(100)
    expect(parseAmountParam('1.5')).toBe(1.5)
    expect(parseAmountParam('.5')).toBe(0.5)
    expect(parseAmountParam('1e-7')).toBe(1e-7)
    expect(parseAmountParam(' 25 ')).toBe(25)
  })
  it('does not read hex, signs, words or nothing as numbers', () => {
    for (const t of ['0x10', '-5', '+5', 'abc', '', '1,5', 'Infinity', 'NaN', '1_000']) expect(parseAmountParam(t), t).toBeNull()
    expect(parseAmountParam(null)).toBeNull()
  })
  it('writes amounts without an exponent', () => {
    expect(amountToParam(100)).toBe('100')
    expect(amountToParam(0.5)).toBe('0.5')
    expect(amountToParam(1234.56)).toBe('1234.56')
    expect(amountToParam(1e-7)).toBe('0.0000001')
    expect(amountToParam(1e12)).toBe('1000000000000')
  })
})
