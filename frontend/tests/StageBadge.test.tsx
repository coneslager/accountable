import { screen } from '@testing-library/react'
import { StageBadge } from '../src/components/Badges'
import type { StageKey } from '../src/lib/types'
import { renderWithApp } from './test-utils'

describe('StageBadge colors (look and feel)', () => {
  const labels: Record<StageKey, string> = {
    new: 'New',
    qualified: 'Qualified',
    proposal: 'Proposal',
    negotiation: 'Negotiation',
    won: 'Won',
    lost: 'Lost',
  }
  it.each(Object.entries(labels))('%s uses its fill and text tokens', (stage, label) => {
    renderWithApp(<StageBadge stage={stage as StageKey} />)
    const badge = screen.getByTestId('stage-badge')
    expect(badge).toHaveTextContent(label)
    expect(badge.style.background).toBe(`var(--color-stage-${stage})`)
    expect(badge.style.color).toBe(`var(--color-stage-${stage}-text)`)
  })
})
