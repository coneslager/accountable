const whole = new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 })
const cents2 = new Intl.NumberFormat('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })

/** US$12,500 above US$1,000, two decimals below. `signed` adds a + for gains. */
export function formatMoney(cents: number, opts: { signed?: boolean } = {}): string {
  const dollars = Math.abs(cents) / 100
  const body = dollars >= 1000 ? whole.format(Math.round(dollars)) : dollars === 0 ? '0' : cents2.format(dollars)
  const sign = cents < 0 ? '-' : opts.signed && cents > 0 ? '+' : ''
  return `${sign}US$${body}`
}

/** Short labels for chart axes: US$12.5k, US$1.2M. */
export function formatMoneyCompact(cents: number): string {
  const dollars = Math.abs(cents) / 100
  const sign = cents < 0 ? '-' : ''
  const trim = (n: number) => n.toFixed(1).replace(/\.0$/, '')
  if (dollars >= 1_000_000) return `${sign}US$${trim(dollars / 1_000_000)}M`
  if (dollars >= 1000) return `${sign}US$${trim(dollars / 1000)}k`
  return `${sign}US$${whole.format(Math.round(dollars))}`
}

/** What someone types into a dollar box, as whole cents. Returns null if it isn't a number. */
export function parseDollarsToCents(text: string): number | null {
  const cleaned = text.replace(/[US$,\s]/gi, '')
  if (cleaned === '' || !/^-?\d*\.?\d+$/.test(cleaned)) return null
  return Math.round(Number(cleaned) * 100)
}

export function centsToDollarsText(cents: number): string {
  return cents % 100 === 0 ? String(cents / 100) : (cents / 100).toFixed(2)
}
