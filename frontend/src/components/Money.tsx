import { formatMoney } from '../lib/money'

export function Money({ cents, signed, className = '' }: { cents: number; signed?: boolean; className?: string }) {
  return <span className={`num ${className}`}>{formatMoney(cents, { signed })}</span>
}
