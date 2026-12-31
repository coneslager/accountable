import { useState } from 'react'
import { Area, AreaChart, Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { Link } from 'react-router-dom'
import { Plus } from 'lucide-react'
import { errorMessage } from '../api/client'
import { useDashboard, useSetDone } from '../api/hooks'
import { useAppMeta } from '../components/MetaContext'
import { PageHeader } from '../components/PageHeader'
import { LoadingPanel, QueryBoundary } from '../components/states'
import { Timeline } from '../components/Timeline'
import { ActivityDrawer } from '../forms/ActivityForm'
import { formatDate, monthLabel, monthLabelLong, monthName } from '../lib/dates'
import { formatMoney, formatMoneyCompact } from '../lib/money'
import { STAGE_COLOR } from '../lib/stages'
import type { Dashboard as DashboardData, FollowUp } from '../lib/types'

const axis = { fontSize: 11, fill: 'var(--color-ink)', opacity: 0.7 }
const tooltipStyle = {
  background: 'var(--color-panel)',
  borderRadius: 8,
  border: 'none',
  boxShadow: '0 8px 24px var(--color-shadow-tooltip)',
  fontSize: 12,
}

function lastMonthName(today: string) {
  const [y, m] = today.split('-').map(Number)
  const prev = m === 1 ? `${y - 1}-12` : `${y}-${String(m - 1).padStart(2, '0')}`
  return monthName(prev)
}

function greeting(): string {
  const h = new Date().getHours()
  return h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening'
}

function summaryLine(d: DashboardData): string {
  const { revenue_won_cents: now, revenue_won_last_cents: last } = d.kpis
  const prev = lastMonthName(d.today)
  const rel = now > last ? `ahead of ${prev}` : now < last ? `behind ${prev}` : `level with ${prev}`
  return `${greeting()}. Sales this month are ${rel}.`
}

function Kpi({ label, children, note }: { label: string; children: React.ReactNode; note: React.ReactNode }) {
  return (
    <div className="panel" data-testid="kpi">
      <div className="text-[12.5px] font-medium opacity-70">{label}</div>
      <div className="num my-1.5 text-[21px] font-semibold tracking-[-0.02em] xl:text-[27px]">{children}</div>
      <div className="text-xs">{note}</div>
    </div>
  )
}

function countDiff(now: number, last: number, prev: string) {
  const diff = now - last
  if (diff === 0) return `Same as ${prev}`
  const n = Math.abs(diff)
  return `${n} ${diff > 0 ? 'more' : 'fewer'} than ${prev}`
}

function FollowUpRow({ f }: { f: FollowUp }) {
  const { today } = useAppMeta()
  const setDone = useSetDone()
  const to = f.deal_id ? `/deals/${f.deal_id}` : `/contacts/${f.contact_id}`
  const where = f.deal_name ? `${f.deal_name}${f.organization_name ? `, ${f.organization_name}` : ''}` : f.contact_name
  return (
    <li
      className="grid grid-cols-[18px_1fr] items-center gap-x-3 gap-y-1 py-[9px] min-[1400px]:grid-cols-[18px_1fr_auto]"
      data-testid="follow-up"
    >
      <input
        type="checkbox"
        className={`h-[18px] w-[18px] cursor-pointer appearance-none rounded-md hover:ring-2 hover:ring-inset ${f.overdue ? 'bg-raspberry/25 hover:ring-raspberry' : 'bg-track hover:ring-sea'}`}
        checked={false}
        onChange={() => setDone.mutate({ id: f.id, done: true })}
        aria-label={`Mark done: ${f.description}`}
      />
      <div className="min-w-0">
        <b className="block text-[13px] font-semibold break-words">{f.description}</b>
        <Link to={to} className="block text-xs text-link hover:underline">
          {where}
        </Link>
      </div>
      <span
        className={`num col-start-2 justify-self-start text-[11px] whitespace-nowrap min-[1400px]:col-start-3 ${f.overdue ? 'rounded-md bg-raspberry/15 px-[7px] py-0.5 font-semibold' : ''}`}
      >
        {f.overdue ? 'Overdue · ' : ''}
        {formatDate(f.follow_up_date, today)}
      </span>
      {setDone.isError && (
        <p role="alert" className="col-span-full rounded-lg bg-raspberry/15 px-3 py-2 text-xs">
          Not marked done. {errorMessage(setDone.error)}
        </p>
      )}
    </li>
  )
}

function Charts({ d }: { d: DashboardData }) {
  const data = d.months.map((m) => ({ ...m, label: monthLabel(m.month), long: monthLabelLong(m.month) }))
  return (
    <div className="mb-4 grid grid-cols-[1.35fr_1fr] gap-4">
      <section className="panel">
        <h2 className="mb-0.5 text-[15px] font-semibold">Revenue won by month</h2>
        <p className="mb-3 text-xs opacity-65">
          {data[0].long} to {data[data.length - 1].long}, by close date
        </p>
        <div
          role="img"
          aria-label="Line chart of revenue won per month"
          data-testid="revenue-chart"
          className="h-[230px]"
        >
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={data} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
              <defs>
                <linearGradient id="revFill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0" stopColor="var(--color-sea)" stopOpacity={0.28} />
                  <stop offset="1" stopColor="var(--color-sea)" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid stroke="var(--color-grid)" vertical={false} />
              <XAxis dataKey="label" tick={axis} tickLine={false} axisLine={false} interval={0} tickMargin={8} />
              <YAxis
                tick={{ ...axis, fontFamily: 'JetBrains Mono' }}
                tickLine={false}
                axisLine={false}
                width={64}
                tickFormatter={(v: number) => (v === 0 ? '0' : formatMoneyCompact(v))}
              />
              <Tooltip
                contentStyle={tooltipStyle}
                cursor={{ stroke: 'var(--color-cursor-line)' }}
                labelFormatter={(_l, p) => p?.[0]?.payload?.long ?? ''}
                formatter={(v) => [formatMoney(Number(v)), 'Revenue won']}
              />
              <Area
                type="linear"
                dataKey="revenue_cents"
                stroke="var(--color-sea)"
                strokeWidth={3}
                fill="url(#revFill)"
                dot={({ key, cx, cy, index }) => {
                  const latest = index === data.length - 1
                  return (
                    <circle
                      key={key}
                      cx={cx}
                      cy={cy}
                      r={latest ? 5.5 : 3.5}
                      fill={latest ? 'var(--color-sea)' : 'var(--color-panel)'}
                      stroke="var(--color-sea)"
                      strokeWidth={2.5}
                    />
                  )
                }}
                activeDot={{ r: 5.5, stroke: 'var(--color-panel)' }}
                isAnimationActive={false}
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
        <table className="sr-only" data-testid="revenue-table">
          <caption>Revenue won by month</caption>
          <tbody>
            {data.map((m) => (
              <tr key={m.month}>
                <th>{m.month}</th>
                <td>{m.revenue_cents}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
      <section className="panel">
        <h2 className="mb-0.5 text-[15px] font-semibold">Deals won and lost</h2>
        <p className="mb-3 text-xs opacity-65">
          Count by month, {data[0].long} to {data[data.length - 1].long}
        </p>
        <div
          role="img"
          aria-label="Bar chart of deals won and lost per month"
          data-testid="won-lost-chart"
          className="h-[230px]"
        >
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={data} margin={{ top: 8, right: 4, left: 0, bottom: 0 }} barGap={2}>
              <CartesianGrid stroke="var(--color-grid)" vertical={false} />
              <XAxis dataKey="label" tick={axis} tickLine={false} axisLine={false} tickMargin={8} />
              <YAxis
                tick={{ ...axis, fontFamily: 'JetBrains Mono' }}
                tickLine={false}
                axisLine={false}
                width={28}
                allowDecimals={false}
              />
              <Tooltip
                contentStyle={tooltipStyle}
                cursor={{ fill: 'var(--color-cursor)', stroke: 'var(--color-cursor-line)' }}
                labelFormatter={(_l, p) => p?.[0]?.payload?.long ?? ''}
              />
              <Bar
                dataKey="won"
                name="Won"
                fill="var(--color-sea)"
                radius={[3, 3, 0, 0]}
                maxBarSize={12}
                isAnimationActive={false}
              />
              <Bar
                dataKey="lost"
                name="Lost"
                fill="var(--color-coral)"
                radius={[3, 3, 0, 0]}
                maxBarSize={12}
                isAnimationActive={false}
              />
            </BarChart>
          </ResponsiveContainer>
        </div>
        <div className="mt-1.5 flex gap-3.5 text-xs">
          <span>
            <i className="mr-1.5 inline-block h-2.5 w-2.5 rounded-[3px] bg-sea" />
            Won
          </span>
          <span>
            <i className="mr-1.5 inline-block h-2.5 w-2.5 rounded-[3px] bg-coral" />
            Lost
          </span>
        </div>
        <table className="sr-only" data-testid="won-lost-table">
          <caption>Deals won and lost by month</caption>
          <tbody>
            {data.map((m) => (
              <tr key={m.month}>
                <th>{m.month}</th>
                <td>{m.won}</td>
                <td>{m.lost}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
    </div>
  )
}

function Body({ d }: { d: DashboardData }) {
  const { today } = useAppMeta()
  const [logging, setLogging] = useState(false)
  const prev = lastMonthName(d.today)
  const k = d.kpis
  const diff = k.revenue_won_cents - k.revenue_won_last_cents
  const upcoming = d.follow_ups.length - d.overdue_count
  return (
    <>
      <div className="mb-4 grid grid-cols-4 gap-4">
        <Kpi
          label="Revenue won this month"
          note={
            diff === 0 ? (
              `Same as ${prev}`
            ) : (
              <>
                <b className={`font-semibold ${diff > 0 ? 'text-sea-text' : ''}`}>
                  {formatMoney(diff, { signed: true })}
                </b>{' '}
                on {prev}
              </>
            )
          }
        >
          <span data-testid="kpi-revenue">{formatMoney(k.revenue_won_cents)}</span>
        </Kpi>
        <Kpi label="Deals won this month" note={countDiff(k.deals_won, k.deals_won_last, prev)}>
          <span data-testid="kpi-won">{k.deals_won}</span>
        </Kpi>
        <Kpi label="Open pipeline" note={`${k.open_count} open ${k.open_count === 1 ? 'deal' : 'deals'}`}>
          <span data-testid="kpi-open">{formatMoney(k.open_value_cents)}</span>
        </Kpi>
        <Kpi label="Expected revenue" note="Value times probability of close">
          <span data-testid="kpi-expected">{formatMoney(k.expected_cents)}</span>
        </Kpi>
      </div>
      <Charts d={d} />
      <div className="grid grid-cols-2 gap-4 xl:grid-cols-3">
        <section className="panel col-span-2 xl:col-span-1" data-testid="funnel">
          <h2 className="mb-0.5 text-[15px] font-semibold">Sales funnel</h2>
          <p className="mb-3 text-xs opacity-65">Value of deals at each stage or later</p>
          {d.funnel.map((f) => (
            <div
              key={f.stage}
              className="mb-2.5 grid grid-cols-[104px_1fr] items-center gap-2.5"
              data-testid={`funnel-${f.stage}`}
            >
              <div>
                <b className="block text-[13px] font-semibold">{f.label}</b>
                <span className="num block text-xs font-semibold whitespace-nowrap">{formatMoney(f.value_cents)}</span>
                <span className="num text-[11px] opacity-65">
                  {f.count} {f.count === 1 ? 'deal' : 'deals'}
                </span>
              </div>
              <div className="h-[30px] rounded-lg bg-inset">
                <div
                  data-testid="funnel-bar"
                  className="h-[30px] rounded-lg"
                  style={{ width: `${f.share * 100}%`, background: STAGE_COLOR[f.stage] }}
                />
              </div>
            </div>
          ))}
        </section>
        <section className="panel" data-testid="follow-ups">
          <h2 className="mb-0.5 text-[15px] font-semibold">Follow-ups</h2>
          <p className="mb-2 text-xs opacity-65">
            {d.overdue_count} overdue, {upcoming} coming up
          </p>
          {d.follow_ups.length ? (
            <ul>
              {d.follow_ups.map((f) => (
                <FollowUpRow key={f.id} f={f} />
              ))}
            </ul>
          ) : (
            <div className="py-3">
              <p className="muted">Nothing to follow up. Log an activity with a follow-up date to see it here.</p>
              <button type="button" className="btn btn-secondary mt-3" onClick={() => setLogging(true)}>
                <Plus size={16} /> Add follow-up
              </button>
            </div>
          )}
        </section>
        <section className="panel" data-testid="recent-activity">
          <h2 className="mb-0.5 text-[15px] font-semibold">Recent activity</h2>
          <p className="mb-2 text-xs opacity-65">Latest {d.recent_activity.length} entries</p>
          <Timeline
            activities={d.recent_activity}
            showTarget
            compact
            emptyText="No activity yet."
            onAdd={() => setLogging(true)}
          />
        </section>
      </div>
      <span hidden data-today={today} />
      {logging && <ActivityDrawer onClose={() => setLogging(false)} />}
    </>
  )
}

export function Dashboard() {
  const q = useDashboard()
  return (
    <>
      <PageHeader title="Dashboard" accent={q.data ? summaryLine(q.data) : undefined} />
      <QueryBoundary query={q} rows={8}>
        {q.data ? <Body d={q.data} /> : <LoadingPanel />}
      </QueryBoundary>
    </>
  )
}
