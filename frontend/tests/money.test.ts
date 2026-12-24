import { centsToDollarsText, formatMoney, formatMoneyCompact, parseDollarsToCents } from '../src/lib/money'

describe('formatMoney', () => {
  it('shows whole dollars from US$1,000 up', () => {
    expect(formatMoney(1250000)).toBe('US$12,500')
    expect(formatMoney(100000)).toBe('US$1,000')
    expect(formatMoney(12000000)).toBe('US$120,000')
  })
  it('shows two decimals under US$1,000', () => {
    expect(formatMoney(95000)).toBe('US$950.00')
    expect(formatMoney(99999)).toBe('US$999.99')
    expect(formatMoney(5)).toBe('US$0.05')
  })
  it('shows zero plainly', () => {
    expect(formatMoney(0)).toBe('US$0')
  })
  it('handles negative differences and signs', () => {
    expect(formatMoney(-450000)).toBe('-US$4,500')
    expect(formatMoney(2600000, { signed: true })).toBe('+US$26,000')
    expect(formatMoney(-2600000, { signed: true })).toBe('-US$26,000')
    expect(formatMoney(0, { signed: true })).toBe('US$0')
  })
})

describe('formatMoneyCompact', () => {
  it('uses k and M for chart labels', () => {
    expect(formatMoneyCompact(0)).toBe('US$0')
    expect(formatMoneyCompact(80000)).toBe('US$800')
    expect(formatMoneyCompact(1250000)).toBe('US$12.5k')
    expect(formatMoneyCompact(2000000)).toBe('US$20k')
    expect(formatMoneyCompact(150000000)).toBe('US$1.5M')
    expect(formatMoneyCompact(-1250000)).toBe('-US$12.5k')
  })
})

describe('dollar input', () => {
  it('parses what people type', () => {
    expect(parseDollarsToCents('12500')).toBe(1250000)
    expect(parseDollarsToCents('US$12,500.50')).toBe(1250050)
    expect(parseDollarsToCents(' 0 ')).toBe(0)
    expect(parseDollarsToCents('abc')).toBeNull()
    expect(parseDollarsToCents('')).toBeNull()
  })
  it('writes cents back as text', () => {
    expect(centsToDollarsText(1250000)).toBe('12500')
    expect(centsToDollarsText(1250050)).toBe('12500.50')
  })
})
