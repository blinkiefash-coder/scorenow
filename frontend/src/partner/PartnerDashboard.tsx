import { useMemo, useState } from 'react'
import { inr } from './partnerContent'
import { formatDate, paiseToRupees, type Lead, type PartnerData } from './partnerApi'
import { STAGE_META, leadStage, type StageKey } from './partnerHelpers'

type Range = 30 | 90 | 365
type KpiFilter = 'all' | 'progress' | 'approved' | null

const DAY = 86_400_000
const leadTime = (lead: Lead) => new Date(lead.received.length === 10 ? `${lead.received}T00:00:00` : lead.received).getTime()
const pct = (part: number, whole: number) => (whole ? Math.round((part / whole) * 1000) / 10 : 0)

function delta(current: number, previous: number) {
  if (!previous) return current ? { text: 'New this period', cls: 'up' } : { text: 'No change', cls: '' }
  const change = Math.round(((current - previous) / previous) * 100)
  return { text: `${change >= 0 ? '+' : ''}${change}% vs previous`, cls: change >= 0 ? 'up' : 'dn' }
}

function Gauge({ value }: { value: number }) {
  const angle = Math.PI * (1 - value / 100)
  const x = 100 + 80 * Math.cos(angle)
  const y = 100 - 80 * Math.sin(angle)
  const colour = value >= 80 ? 'var(--ok)' : value >= 60 ? 'var(--gold)' : 'var(--bad)'
  return (
    <svg className="pw-chart pw-gauge" viewBox="0 0 200 120" role="img" aria-label={`Partner score ${value} out of 100`}>
      <path d="M20 100 A80 80 0 0 1 180 100" fill="none" stroke="var(--line)" strokeWidth="16" strokeLinecap="round" />
      {value > 0 && <path d={`M20 100 A80 80 0 0 1 ${x.toFixed(1)} ${y.toFixed(1)}`} fill="none" stroke={colour} strokeWidth="16" strokeLinecap="round" />}
      <text x="100" y="92" textAnchor="middle" style={{ fontSize: 38, fontWeight: 700, fill: 'var(--ink)' }}>{value}</text>
      <text x="100" y="112" textAnchor="middle">out of 100</text>
    </svg>
  )
}

function LineChart({ labels, series }: { labels: string[]; series: Array<{ name: string; colour: string; values: number[] }> }) {
  const max = Math.max(4, ...series.flatMap((s) => s.values))
  const top = Math.ceil(max / 4) * 4
  const w = 520, h = 220, left = 34, bottom = 24, right = 12, topPad = 10
  const xs = labels.map((_, i) => left + (labels.length === 1 ? 0 : (i * (w - left - right)) / (labels.length - 1)))
  const y = (v: number) => topPad + (h - topPad - bottom) * (1 - v / top)
  return (
    <>
      <svg className="pw-chart" viewBox={`0 0 ${w} ${h}`} role="img" aria-label="Leads and approvals trend">
        {[0, 1, 2, 3, 4].map((i) => <g key={i}><line x1={left} x2={w - right} y1={y((top / 4) * i)} y2={y((top / 4) * i)} stroke="var(--line)" /><text x={left - 6} y={y((top / 4) * i) + 4} textAnchor="end">{(top / 4) * i}</text></g>)}
        {series.map((s, si) => <g key={s.name}>
          {si === 0 && <path d={`M${xs[0]} ${y(0)} ${s.values.map((v, i) => `L${xs[i]} ${y(v)}`).join(' ')} L${xs[xs.length - 1]} ${y(0)} Z`} fill={s.colour} opacity=".08" />}
          <polyline points={s.values.map((v, i) => `${xs[i]},${y(v)}`).join(' ')} fill="none" stroke={s.colour} strokeWidth="2.5" />
          {s.values.map((v, i) => <circle key={i} cx={xs[i]} cy={y(v)} r="3.5" fill={s.colour}><title>{`${labels[i]}: ${v} ${s.name.toLowerCase()}`}</title></circle>)}
        </g>)}
        {labels.map((label, i) => (labels.length <= 13 || i % 2 === 0) && <text key={label + i} x={xs[i]} y={h - 6} textAnchor="middle">{label}</text>)}
      </svg>
      <div className="pw-legend">{series.map((s) => <span key={s.name}><i style={{ background: s.colour }} />{s.name}</span>)}</div>
    </>
  )
}

function Donut({ parts, total, unit }: { parts: Array<{ label: string; value: number; colour: string }>; total: number; unit: string }) {
  const r = 70, c = 2 * Math.PI * r
  const lengths = parts.map((part) => (total ? (part.value / total) * c : 0))
  const offsets = lengths.map((_, i) => lengths.slice(0, i).reduce((s, l) => s + l, 0))
  return (
    <>
      <svg className="pw-chart" viewBox="0 0 200 200" style={{ maxWidth: 220, margin: '0 auto' }} role="img" aria-label="Leads by product">
        <circle cx="100" cy="100" r={r} fill="none" stroke="var(--line)" strokeWidth="26" />
        {parts.map((part, i) => <circle key={part.label} cx="100" cy="100" r={r} fill="none" stroke={part.colour} strokeWidth="26" strokeDasharray={`${lengths[i]} ${c - lengths[i]}`} strokeDashoffset={-offsets[i]} transform="rotate(-90 100 100)"><title>{`${part.label}: ${pct(part.value, total)}%`}</title></circle>)}
        <text x="100" y="100" textAnchor="middle" style={{ fontSize: 30, fontWeight: 700, fill: 'var(--ink)' }}>{total}</text>
        <text x="100" y="120" textAnchor="middle">{unit}</text>
      </svg>
      <div className="pw-legend">{parts.map((part) => <span key={part.label}><i style={{ background: part.colour }} />{part.label} {pct(part.value, total)}%</span>)}</div>
    </>
  )
}

function Bars({ items }: { items: Array<{ label: string; value: number }> }) {
  const max = Math.max(1, ...items.map((i) => i.value))
  const w = 320, h = 200, gap = 12, barW = (w - gap * (items.length + 1)) / Math.max(items.length, 1)
  return (
    <svg className="pw-chart" viewBox={`0 0 ${w} ${h}`} role="img" aria-label="Commission earned per month">
      {items.map((item, i) => {
        const bh = Math.max(2, (item.value / max) * (h - 50))
        const x = gap + i * (barW + gap)
        return <g key={item.label}>
          <rect x={x} y={h - 24 - bh} width={barW} height={bh} rx="8" fill="var(--p1)"><title>{`${item.label}: ${inr(item.value)}`}</title></rect>
          <text x={x + barW / 2} y={h - 8} textAnchor="middle">{item.label}</text>
          <text x={x + barW / 2} y={h - 30 - bh} textAnchor="middle">{item.value >= 1000 ? `${Math.round(item.value / 100) / 10}k` : Math.round(item.value)}</text>
        </g>
      })}
    </svg>
  )
}

const bucketLabels = (range: Range, now: number) => {
  if (range === 365) {
    return Array.from({ length: 12 }, (_, i) => {
      const d = new Date(now); d.setDate(1); d.setMonth(d.getMonth() - (11 - i))
      return { label: d.toLocaleString('en-IN', { month: 'short' }), start: d.getTime(), end: new Date(d.getFullYear(), d.getMonth() + 1, 1).getTime() }
    })
  }
  const weeks = range === 30 ? 5 : 13
  return Array.from({ length: weeks }, (_, i) => {
    const end = now - (weeks - 1 - i) * 7 * DAY
    return { label: `W${i + 1}`, start: end - 7 * DAY, end }
  })
}

export function PartnerDashboard({ data, onOpenLeads, onOpen }: { data: PartnerData; onOpenLeads: () => void; onOpen: (section: string) => void }) {
  const [range, setRange] = useState<Range>(30)
  const [query, setQuery] = useState('')
  const [kpiFilter, setKpiFilter] = useState<KpiFilter>(null)
  const [now] = useState(() => Date.now())
  const leads = useMemo(() => data.leads?.leads ?? [], [data.leads])
  const portal = data.portal

  const stats = useMemo(() => {
    const inPeriod = leads.filter((lead) => leadTime(lead) >= now - range * DAY)
    const previous = leads.filter((lead) => leadTime(lead) < now - range * DAY && leadTime(lead) >= now - 2 * range * DAY)
    const count = (list: Lead[], test: (l: Lead) => boolean) => list.filter(test).length
    const isOpen = (l: Lead) => l.status !== 'converted' && l.status !== 'lost'
    const approved = count(inPeriod, (l) => l.status === 'converted')
    const prevApproved = count(previous, (l) => l.status === 'converted')
    const open = leads.filter(isOpen)
    const conversion = pct(approved, inPeriod.length)
    const docsStuck = open.filter((l) => leadStage(l) === 'docs').length
    const overdue = open.filter((l) => l.due).length
    const agents = portal?.agents ?? []
    const activeAgents = agents.filter((a) => Number(a.interactions_30d) > 0).length
    const parts = [
      { label: 'Lead conversion', value: Math.min(100, Math.round(conversion * 2)) },
      { label: 'Document readiness', value: open.length ? Math.round(100 - (docsStuck / open.length) * 100) : 100 },
      { label: 'Follow-ups on time', value: open.length ? Math.round(100 - (overdue / open.length) * 100) : 100 },
      ...(agents.length ? [{ label: 'Agent activity', value: Math.round((activeAgents / agents.length) * 100) }] : []),
    ]
    const score = leads.length ? Math.round(parts.reduce((s, p) => s + p.value, 0) / parts.length) : 0
    const buckets = bucketLabels(range, now)
    const trend = {
      labels: buckets.map((b) => b.label),
      leads: buckets.map((b) => leads.filter((l) => leadTime(l) >= b.start && leadTime(l) < b.end).length),
      approved: buckets.map((b) => leads.filter((l) => l.status === 'converted' && leadTime(l) >= b.start && leadTime(l) < b.end).length),
    }
    const stages = (['new', 'docs', 'review', 'approved'] as StageKey[]).map((key) => ({ key, value: inPeriod.filter((l) => leadStage(l) === key).length }))
    const productCounts = new Map<string, number>()
    inPeriod.forEach((l) => productCounts.set(l.product, (productCounts.get(l.product) ?? 0) + 1))
    const palette = ['var(--p1)', 'var(--p2)', 'var(--p3)', 'var(--p4)', '#16a06a']
    const products = [...productCounts.entries()].sort((a, b) => b[1] - a[1])
    const productParts = [...products.slice(0, 4), ...(products.length > 4 ? [['Other', products.slice(4).reduce((s, p) => s + p[1], 0)] as [string, number]] : [])]
      .map(([label, value], i) => ({ label, value, colour: palette[i] }))
    const months = Array.from({ length: 6 }, (_, i) => { const d = new Date(now); d.setDate(1); d.setMonth(d.getMonth() - (5 - i)); return d })
    const earnings = months.map((m) => ({
      label: m.toLocaleString('en-IN', { month: 'short' }),
      value: (portal?.commissions ?? []).filter((c) => { const d = new Date(c.created_at); return d.getMonth() === m.getMonth() && d.getFullYear() === m.getFullYear() }).reduce((s, c) => s + paiseToRupees(c.amount_paise), 0),
    }))
    return {
      inPeriod, total: inPeriod.length, totalDelta: delta(inPeriod.length, previous.length),
      progress: count(inPeriod, isOpen), progressDelta: delta(count(inPeriod, isOpen), count(previous, isOpen)),
      approved, approvedDelta: delta(approved, prevApproved),
      conversion, conversionDelta: (() => { const prev = pct(prevApproved, previous.length); const d = Math.round((conversion - prev) * 10) / 10; return previous.length ? { text: `${d >= 0 ? '+' : ''}${d}% vs previous`, cls: d >= 0 ? 'up' : 'dn' } : { text: 'Approved ÷ total leads', cls: '' } })(),
      parts, score, trend, stages, productParts, earnings,
    }
  }, [leads, portal, range, now])

  const pending = paiseToRupees(portal?.earnings.pending_paise)
  const tier = stats.score >= 80 ? 'Gold rating' : stats.score >= 60 ? 'Silver rating' : 'Needs attention'
  const agents = (portal?.agents ?? []).map((a) => ({ name: a.full_name || a.email, value: Number(a.assigned_customers) || 0 })).sort((a, b) => b.value - a.value).slice(0, 6)
  const agentMax = Math.max(1, ...agents.map((a) => a.value))
  const stageMax = Math.max(1, ...stats.stages.map((s) => s.value))
  const stageColour: Record<StageKey, string> = { new: '#2563eb', docs: '#b45309', review: '#7c3aed', approved: '#0b8577', rejected: '#d8464f' }

  const q = query.trim().toLowerCase()
  const rows = stats.inPeriod
    .filter((l) => kpiFilter === 'progress' ? l.status !== 'converted' && l.status !== 'lost' : kpiFilter === 'approved' ? l.status === 'converted' : true)
    .filter((l) => !q || `sn-${l.id} ${l.name} ${l.phone} ${l.product} ${l.email ?? ''}`.toLowerCase().includes(q))
    .slice(0, 50)

  const kpis: Array<{ key: KpiFilter | 'earn'; label: string; value: string; d: { text: string; cls: string }; go: string }> = [
    { key: 'all', label: 'Total leads', value: String(stats.total), d: stats.totalDelta, go: 'View cases →' },
    { key: 'progress', label: 'In progress', value: String(stats.progress), d: stats.progressDelta, go: 'View cases →' },
    { key: 'approved', label: 'Approved', value: String(stats.approved), d: stats.approvedDelta, go: 'View cases →' },
    { key: null, label: 'Conversion', value: `${stats.conversion}%`, d: stats.conversionDelta, go: 'View cases →' },
    { key: 'earn', label: 'Pending earnings', value: inr(pending), d: { text: `${inr(paiseToRupees(portal?.earnings.paid_paise))} paid so far`, cls: '' }, go: 'Open earnings →' },
  ]

  return (
    <>
      <div className="pw-head">
        <div><h1>Lead dashboard</h1><p>Track referrals from first contact to payout.</p></div>
        <div className="pw-tools">
          <select aria-label="Period" value={range} onChange={(e) => setRange(Number(e.target.value) as Range)}>
            <option value={30}>Last 30 days</option><option value={90}>Last 90 days</option><option value={365}>Last 12 months</option>
          </select>
        </div>
      </div>
      {data.error && <p className="pw-notice error" role="alert">{data.error}</p>}
      {data.loading && !data.leads && <p className="pw-empty">Loading your leads…</p>}

      <section className="pw-kpis" aria-label="Key figures">
        {kpis.map((k) => (
          <button key={k.label} type="button" className={`pw-card pw-kpi${kpiFilter && k.key === kpiFilter ? ' sel' : ''}`}
            onClick={() => { if (k.key === 'earn') onOpen('accounts'); else { setKpiFilter(k.key === kpiFilter ? null : (k.key ?? 'all')); document.getElementById('pw-recent')?.scrollIntoView({ behavior: 'smooth' }) } }}>
            <small>{k.label}</small><strong>{k.value}</strong><em className={k.d.cls}>{k.d.text}</em><span className="pw-kgo">{k.go}</span>
          </button>
        ))}
      </section>

      <section className="pw-card pw-score">
        <Gauge value={stats.score} />
        <div className="pw-sbody">
          <h2>Partner performance score</h2>
          <p className="pw-tier">{leads.length ? <>Rating: <b>{tier}</b> · based on all your leads</> : 'Add your first lead to start your score.'}</p>
          {stats.parts.map((part) => (
            <div className="pw-part" key={part.label}><span>{part.label}</span><div className="pw-bar"><div style={{ width: `${part.value}%`, background: part.value >= 70 ? 'var(--ok)' : 'var(--gold)' }} /></div><b>{part.value}</b></div>
          ))}
        </div>
      </section>

      <section className="pw-grid">
        <div className="pw-card pw-c7">
          <h2>Leads and approvals over time</h2>
          <LineChart labels={stats.trend.labels} series={[{ name: 'New leads', colour: '#2563eb', values: stats.trend.leads }, { name: 'Approved', colour: '#0b8577', values: stats.trend.approved }]} />
        </div>
        <div className="pw-card pw-c5">
          <h2>Pipeline by stage</h2>
          {stats.stages.map((s) => (
            <div key={s.key} style={{ display: 'flex', alignItems: 'center', gap: 12, margin: '14px 0' }}>
              <div style={{ width: `${Math.max(40, (s.value / stageMax) * 82)}%`, background: stageColour[s.key], color: '#fff', borderRadius: 10, padding: '12px 16px', fontWeight: 600, whiteSpace: 'nowrap' }}>{STAGE_META[s.key].label}</div>
              <b>{s.value}</b>
            </div>
          ))}
        </div>
      </section>

      <section className="pw-grid">
        <div className="pw-card pw-c4">
          <h2>Leads by product</h2>
          {stats.total ? <Donut parts={stats.productParts} total={stats.total} unit="leads" /> : <p className="pw-empty">No leads in this period.</p>}
        </div>
        <div className="pw-card pw-c4">
          <h2>Agent performance</h2>
          {agents.length ? <>
            {agents.map((a) => <div className="pw-agent" key={a.name}><span title={a.name}>{a.name}</span><div className="pw-bar" style={{ flex: 1 }}><div style={{ width: `${(a.value / agentMax) * 100}%` }} /></div><b>{a.value}</b></div>)}
            <p className="pw-hint">Customers handled by each agent</p>
          </> : <p className="pw-empty">No agents yet. <button type="button" className="pw-lnk" onClick={() => onOpen('agents')}>Add an agent</button></p>}
        </div>
        <div className="pw-card pw-c4">
          <h2>Earnings per month (₹)</h2>
          <Bars items={stats.earnings} />
        </div>
      </section>

      <section className="pw-card" id="pw-recent">
        <h2>Recent leads</h2>
        <div className="pw-lsbar">
          <input className="pw-search" type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search by case ID, name, product or mobile" aria-label="Search leads by case ID, name, product or mobile number" />
          <button type="button" className="pw-btn" onClick={onOpenLeads}>Open lead desk</button>
        </div>
        {kpiFilter && kpiFilter !== 'all' && <div className="pw-kfilt">Showing {kpiFilter === 'progress' ? 'leads in progress' : 'approved leads'} <button type="button" className="pw-lnk" onClick={() => setKpiFilter(null)}>Show all</button></div>}
        {rows.length ? <div className="pw-tablewrap"><table className="pw-table">
          <thead><tr><th>Customer</th><th>Product</th><th>Stage</th><th>Next follow-up</th><th>CMR rank</th><th>Live status &amp; ETA</th></tr></thead>
          <tbody>{rows.map((lead) => {
            const stage = leadStage(lead)
            const meta = STAGE_META[stage]
            return <tr key={lead.id}>
              <td><button type="button" className="pw-nmb" onClick={onOpenLeads}>{lead.name}</button><small>SN-{lead.id} · {lead.phone}</small></td>
              <td>{lead.product}</td>
              <td><span className={`pw-pill ${meta.pill}`}>{lead.partnerStage && stage !== 'approved' && stage !== 'rejected' ? lead.partnerStage : meta.label}</span></td>
              <td>{stage === 'approved' || stage === 'rejected' ? '—' : <span className={lead.due ? 'dn' : ''}>{formatDate(lead.nextCall)}{lead.due ? ' · due' : ''}</span>}</td>
              <td>{lead.cmrRank ? `Current CMR ${lead.cmrRank}` : '—'}</td>
              <td><span className="pw-lv"><i className="pw-dot" style={stage === 'rejected' ? { background: 'var(--muted)', animation: 'none' } : undefined} />{meta.owner}</span>
                <span className="pw-eta">{lead.disputeEta ? `Bureau reply by ${formatDate(lead.disputeEta)}` : meta.next}</span></td>
            </tr>
          })}</tbody>
        </table></div> : <p className="pw-empty">{leads.length ? 'No leads match this search.' : 'No leads yet. Use Refer a customer or the lead desk to add your first lead.'}</p>}
        <p className="pw-hint">CMR rank (CIBIL MSME Rank) runs from 1, the lowest risk, to 10, the highest risk. Rank is shown for business customers only.</p>
      </section>
    </>
  )
}
