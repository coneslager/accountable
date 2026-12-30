// The two sidebar icons in the chosen mockup that Lucide doesn't have.
import type { ReactNode } from 'react'

interface Props {
  size?: number
  strokeWidth?: number
}

function Icon({ size = 18, strokeWidth = 1.8, children }: Props & { children: ReactNode }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {children}
    </svg>
  )
}

export function OrganizationIcon(props: Props) {
  return (
    <Icon {...props}>
      <path d="M3 21h18M5 21V7l7-4 7 4v14M9 10h2M13 10h2M9 14h2M13 14h2" />
    </Icon>
  )
}

export function PipelineIcon(props: Props) {
  return (
    <Icon {...props}>
      <rect x="3" y="3" width="5" height="18" rx="1" />
      <rect x="10" y="3" width="5" height="12" rx="1" />
      <rect x="17" y="3" width="4" height="8" rx="1" />
    </Icon>
  )
}
