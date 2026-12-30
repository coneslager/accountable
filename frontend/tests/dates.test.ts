import { formatDate, formatLongDate, formatWhen, isLate, isOverdue, monthLabel, monthLabelLong } from '../src/lib/dates'

const TODAY = '2026-12-23'

describe('late rule (R34)', () => {
  it('open and past due is late', () => {
    expect(isLate('new', '2026-12-22', TODAY)).toBe(true)
    expect(isLate('negotiation', '2026-01-01', TODAY)).toBe(true)
  })
  it('won, lost, today, future and no date are not late', () => {
    expect(isLate('won', '2026-12-01', TODAY)).toBe(false)
    expect(isLate('lost', '2026-12-01', TODAY)).toBe(false)
    expect(isLate('new', TODAY, TODAY)).toBe(false)
    expect(isLate('new', '2027-01-01', TODAY)).toBe(false)
    expect(isLate('new', null, TODAY)).toBe(false)
  })
})

describe('overdue follow-ups', () => {
  it('is before today only', () => {
    expect(isOverdue('2026-12-22', TODAY)).toBe(true)
    expect(isOverdue('2026-12-23', TODAY)).toBe(false)
    expect(isOverdue('2026-12-24', TODAY)).toBe(false)
  })
})

describe('date display', () => {
  it('drops the year in the current year', () => {
    expect(formatDate('2026-12-09', TODAY)).toBe('9 Dec')
    expect(formatDate('2027-01-30', TODAY)).toBe('30 Jan 2027')
    expect(formatDate(null, TODAY)).toBe('')
  })
  it('writes the long date', () => {
    expect(formatLongDate('2026-12-23')).toBe('Wednesday, 23 December')
  })
  it('shows today, yesterday and older times in local time', () => {
    const local = (y: number, m: number, d: number, h: number, min: number) =>
      new Date(y, m - 1, d, h, min).toISOString()
    expect(formatWhen(local(2026, 12, 23, 9, 14), TODAY)).toBe('Today, 09:14')
    expect(formatWhen(local(2026, 12, 22, 16, 0), TODAY)).toBe('Yesterday, 16:00')
    expect(formatWhen(local(2026, 12, 15, 11, 5), TODAY)).toBe('15 Dec, 11:05')
  })
})

describe('month labels for the 12-month charts', () => {
  it('uses short month names', () => {
    expect(['2025-07', '2025-12', '2026-01', '2026-06'].map((k) => monthLabel(k))).toEqual(['Jul', 'Dec', 'Jan', 'Jun'])
  })
  it('has long labels with the year, for tooltips and the range under the chart title', () => {
    expect(monthLabelLong('2026-06')).toBe('June 2026')
    expect(monthLabelLong('2025-07')).toBe('July 2025')
  })
})
