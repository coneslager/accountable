import { screen } from '@testing-library/react'
import { StageBadge } from '../src/components/Badges'
import { STAGE_COLOR, STAGE_TEXT } from '../src/lib/stages'
import type { StageKey } from '../src/lib/types'
import { renderWithApp } from './test-utils'

const rgb = (hex: string) => {
  const n = parseInt(hex.slice(1), 16)
  return `rgb(${n >> 16}, ${(n >> 8) & 255}, ${n & 255})`
}

describe('StageBadge colors (look and feel)', () => {
  const expected: Record<StageKey, [string, string, string]> = {
    new: ['New', '#06D6A0', '#073B4C'],
    qualified: ['Qualified', '#FFC145', '#073B4C'],
    proposal: ['Proposal', '#F78C6B', '#073B4C'],
    negotiation: ['Negotiation', '#118AB2', '#FFFFFF'],
    won: ['Won', '#073B4C', '#FFFFFF'],
    lost: ['Lost', '#CDD8DB', '#073B4C'],
  }
  it.each(Object.entries(expected))('%s', (stage, [label, bg, fg]) => {
    renderWithApp(<StageBadge stage={stage as StageKey} />)
    const badge = screen.getByTestId('stage-badge')
    expect(badge).toHaveTextContent(label)
    expect(badge).toHaveStyle({ background: rgb(bg), color: rgb(fg) })
    expect(STAGE_COLOR[stage as StageKey]).toBe(bg)
    expect(STAGE_TEXT[stage as StageKey]).toBe(fg)
  })
  it('Won has white text on Midnight', () => {
    expect(STAGE_COLOR.won).toBe('#073B4C')
    expect(STAGE_TEXT.won).toBe('#FFFFFF')
  })
})
