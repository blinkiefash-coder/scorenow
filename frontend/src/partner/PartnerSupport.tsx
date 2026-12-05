import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react'
import { Dialog, SectionHead } from './PartnerUi'
import { downloadFile, escapeHtml, raiseTicket, toCsv } from './partnerHelpers'
import { useTickets, type Ticket } from './partnerHooks'
import { CallbackDialog } from './PartnerProfile'
import {
  FEEDBACK_TOPICS, RETENTION_POLICY, SCORENOW_EMAIL, SCORENOW_TEL, SCORENOW_WHATSAPP, SUPPORT_FAQ, TECH_IMPACT, TECH_PROBLEMS,
  TICKET_CATEGORIES, TRY_THESE_FIRST, inr,
} from './partnerContent'
import { formatDate, paiseToRupees, partnerFetch, type PartnerData } from './partnerApi'
import { STAGE_META, leadStage } from './partnerHelpers'
import type { WalletData } from './PartnerProfile'

type TicketDetail = Ticket & { comments: Array<{ id: string; authorType: 'customer' | 'admin'; authorName: string; message: string; createdAt: string }> }

const STATUS_LABEL: Record<Ticket['status'], [string, string]> = { open: ['Open', 'new'], in_progress: ['In progress', 'warn'], resolved: ['Resolved', 'ok'], closed: ['Closed', 'ok'] }
const ticketRef = (id: string) => `TK-${id.slice(0, 8).toUpperCase()}`

function TicketDialog({ token, id, onClose, onChanged }: { token: string; id: string; onClose: () => void; onChanged: () => void }) {
  const [ticket, setTicket] = useState<TicketDetail | null>(null)
  const [reply, setReply] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  useEffect(() => {
    void partnerFetch<{ ticket: TicketDetail }>(token, `/api/admin/portal/tickets/${id}`).then((r) => setTicket(r.ticket)).catch((err) => setError(err instanceof Error ? err.message : 'Unable to load this ticket.'))
  }, [token, id])
  const send = async (event: FormEvent) => {
    event.preventDefault()
    setBusy(true); setError('')
    try {
      const r = await partnerFetch<{ ticket: TicketDetail }>(token, `/api/admin/portal/tickets/${id}/comments`, { method: 'POST', body: JSON.stringify({ message: reply }) })
      setTicket(r.ticket); setReply(''); onChanged()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to send your reply.')
    } finally {
      setBusy(false)
    }
  }
  const steps = ['Open', 'In progress', 'Resolved']
  const current = ticket ? (ticket.status === 'open' ? 0 : ticket.status === 'in_progress' ? 1 : 2) : 0
  return (
    <Dialog title={ticket ? ticket.subject : 'Ticket'} size="mid" onClose={onClose}>
      {ticket && <>
        <p className="pw-hint" style={{ marginTop: -6 }}>{ticketRef(ticket.id)} · {ticket.category ?? 'Support'} · raised {formatDate(ticket.createdAt, true)}</p>
        <div className="pw-tabs" aria-label="Ticket progress">{steps.map((s, i) => <span key={s} className={`pw-pill ${i < current ? 'ok' : i === current ? 'new' : ''}`}>{s}</span>)}</div>
        <div className="pw-list">
          <div><span><b>You</b><small>{formatDate(ticket.createdAt, true)}</small><span style={{ whiteSpace: 'pre-wrap', display: 'block', marginTop: 4 }}>{ticket.message}</span></span></div>
          {ticket.comments.map((c) => <div key={c.id}><span><b>{c.authorType === 'admin' ? 'Scorenow team' : 'You'}</b><small>{formatDate(c.createdAt, true)}</small><span style={{ whiteSpace: 'pre-wrap', display: 'block', marginTop: 4 }}>{c.message}</span></span></div>)}
        </div>
        <form onSubmit={(event) => void send(event)}>
          <label className="pw-fld">Add a reply<textarea value={reply} onChange={(e) => setReply(e.target.value)} maxLength={4000} placeholder="Add more detail or answer the team’s question" /></label>
          <p className="pw-err" role="alert">{error}</p>
          <div className="pw-dact"><button type="button" onClick={onClose}>Close</button><button type="submit" className="pri" disabled={busy || reply.trim().length < 2}>{busy ? 'Sending…' : 'Send reply'}</button></div>
        </form>
      </>}
      {!ticket && <p className="pw-hint">{error || 'Loading…'}</p>}
    </Dialog>
  )
}

function TicketList({ tickets, onOpen, empty }: { tickets: Ticket[]; onOpen: (id: string) => void; empty: string }) {
  if (!tickets.length) return <p className="pw-empty">{empty}</p>
  return <div>{tickets.map((t) => {
    const [label, pill] = STATUS_LABEL[t.status]
    return <button key={t.id} type="button" className="pw-tk" style={{ width: '100%', textAlign: 'left', border: 0, borderRadius: 0, background: 'none', borderBottom: '1px solid var(--line)' }} onClick={() => onOpen(t.id)}>
      <span><b>{t.subject}</b><small>{ticketRef(t.id)} · {t.category ?? 'Support'} · {formatDate(t.createdAt)}</small></span>
      <span className={`pw-pill ${pill}`}>{label}</span>
    </button>
  })}</div>
}

export function PartnerSupport({ token, onBack, onToast }: { token: string; onBack: () => void; onToast: (t: string) => void }) {
  const [tab, setTab] = useState<'overview' | 'analytics' | 'technical'>('overview')
  const { tickets, error, reload } = useTickets(token)
  const [openId, setOpenId] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [formError, setFormError] = useState('')
  const [rating, setRating] = useState(0)
  const [callback, setCallback] = useState(false)
  const [months, setMonths] = useState(3)
  const list = useMemo(() => tickets ?? [], [tickets])

  const submitTicket = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const formEl = event.currentTarget
    const form = new FormData(formEl)
    setBusy(true); setFormError('')
    try {
      await raiseTicket(token, { category: String(form.get('category')), priority: String(form.get('priority')).toLowerCase(), subject: String(form.get('subject')), message: String(form.get('message')) })
      formEl.reset(); reload(); onToast('Ticket raised. Our team replies within 1 working day.')
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Unable to raise this ticket.')
    } finally {
      setBusy(false)
    }
  }
  const submitFeedback = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const formEl = event.currentTarget
    const form = new FormData(formEl)
    if (!rating) { onToast('Choose a star rating first.'); return }
    try {
      await partnerFetch(token, '/api/admin/portal/feedback', { method: 'POST', body: JSON.stringify({ rating, topic: form.get('topic'), comments: form.get('comments') }) })
      formEl.reset(); setRating(0); onToast('Thank you for your feedback.')
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Unable to send your feedback.')
    }
  }
  const submitTech = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const formEl = event.currentTarget
    const form = new FormData(formEl)
    const details = form.get('details') === 'on' ? `\n\nTechnical details:\nPage: ${window.location.pathname}\nBrowser: ${navigator.userAgent}\nScreen: ${window.innerWidth}×${window.innerHeight}\nTime: ${new Date().toISOString()}` : ''
    setBusy(true); setFormError('')
    try {
      await raiseTicket(token, {
        category: 'Technical issue', priority: form.get('impact') === 'I cannot work' ? 'high' : form.get('impact') === 'Small issue' ? 'low' : 'normal',
        subject: `${form.get('problem')}: ${String(form.get('where')).slice(0, 90)}`,
        message: `Where: ${form.get('where')}\nProblem: ${form.get('problem')}\nImpact: ${form.get('impact')}\n\nWhat happened:\n${form.get('what')}\n\nSteps to repeat:\n${String(form.get('steps') || '—')}\nBest number to call: ${String(form.get('phone') || '—')}${details}`,
      })
      formEl.reset(); reload(); onToast('Sent to technical support.')
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Unable to send this report.')
    } finally {
      setBusy(false)
    }
  }

  const counts = { open: list.filter((t) => t.status === 'open').length, progress: list.filter((t) => t.status === 'in_progress').length, resolved: list.filter((t) => t.status === 'resolved' || t.status === 'closed').length }
  const analytics = useMemo(() => {
    const since = new Date(); since.setDate(1); since.setMonth(since.getMonth() - (months - 1)); since.setHours(0, 0, 0, 0)
    const inRange = list.filter((t) => new Date(t.createdAt) >= since)
    const perMonth = Array.from({ length: months }, (_, i) => { const d = new Date(since); d.setMonth(since.getMonth() + i); return { label: d.toLocaleString('en-IN', { month: 'short' }), value: inRange.filter((t) => { const c = new Date(t.createdAt); return c.getMonth() === d.getMonth() && c.getFullYear() === d.getFullYear() }).length } })
    const byCategory = new Map<string, { count: number; hours: number[] }>()
    inRange.forEach((t) => {
      const key = t.category ?? 'Other'
      const row = byCategory.get(key) ?? { count: 0, hours: [] }
      row.count += 1
      if (t.firstReplyAt) row.hours.push((new Date(t.firstReplyAt).getTime() - new Date(t.createdAt).getTime()) / 3_600_000)
      byCategory.set(key, row)
    })
    return { inRange, perMonth, byCategory: [...byCategory.entries()].sort((a, b) => b[1].count - a[1].count) }
  }, [list, months])
  const maxMonth = Math.max(1, ...analytics.perMonth.map((m) => m.value))
  const maxCat = Math.max(1, ...analytics.byCategory.map(([, v]) => v.count))
  const tech = list.filter((t) => t.category === 'Technical issue')

  const talk = (
    <div className="pw-actions">
      <a className="pw-btn" href={SCORENOW_TEL}>Call</a>
      <a className="pw-btn" href={SCORENOW_WHATSAPP} target="_blank" rel="noreferrer">WhatsApp</a>
      <a className="pw-btn" href={`mailto:${SCORENOW_EMAIL}`}>Email support</a>
      <button type="button" className="pri" onClick={() => setCallback(true)}>Request a callback</button>
    </div>
  )

  return (
    <>
      <SectionHead title="Feedback & Support" subtitle="Raise a query, track your tickets or tell us how we can improve." onBack={onBack} />
      <div className="pw-tabs" role="tablist">
        {([['overview', 'Overview'], ['analytics', 'Analytics'], ['technical', 'Technical support']] as const).map(([key, label]) => <button key={key} type="button" role="tab" aria-selected={tab === key} className={tab === key ? 'on' : ''} onClick={() => setTab(key)}>{label}</button>)}
      </div>
      {error && <p className="pw-notice error" role="alert">{error}</p>}

      {tab === 'overview' && <>
        <section className="pw-kpis">
          {[['Total tickets', list.length], ['Open', counts.open], ['In progress', counts.progress], ['Resolved', counts.resolved]].map(([label, value]) => <div key={label} className="pw-card pw-kpi" style={{ cursor: 'default' }}><small>{label}</small><strong>{value}</strong></div>)}
        </section>
        <section className="pw-sgrid">
          <div className="pw-card">
            <h2>Raise a support ticket</h2><p className="pw-hint">Our team replies within 1 working day.</p>
            <form onSubmit={(event) => void submitTicket(event)}>
              <div className="pw-row2">
                <label className="pw-fld">Category<select name="category">{TICKET_CATEGORIES.map((c) => <option key={c}>{c}</option>)}</select></label>
                <label className="pw-fld">Priority<select name="priority" defaultValue="Normal">{['Normal', 'High', 'Low'].map((p) => <option key={p}>{p}</option>)}</select></label>
              </div>
              <label className="pw-fld">Subject<input name="subject" required minLength={3} maxLength={140} placeholder="Short summary of the problem" /></label>
              <label className="pw-fld">Describe the issue<textarea name="message" required minLength={5} maxLength={4000} placeholder="Include the customer name or application ID if it is about a lead" /></label>
              <p className="pw-hint">Need to share documents? Mention it here and the team will ask for them by email or WhatsApp.</p>
              <p className="pw-err" role="alert">{formError}</p>
              <button type="submit" className="pri" disabled={busy}>{busy ? 'Submitting…' : 'Submit ticket'}</button>
            </form>
          </div>
          <div className="pw-card">
            <h2>My tickets</h2><p className="pw-hint">Your recent requests and their status.</p>
            {tickets ? <TicketList tickets={list.slice(0, 12)} onOpen={setOpenId} empty="No tickets yet." /> : <p className="pw-empty">Loading…</p>}
          </div>
          <div className="pw-card">
            <h2>Share your feedback</h2><p className="pw-hint">Tell us what works and what does not.</p>
            <form onSubmit={(event) => void submitFeedback(event)}>
              <span className="pw-fld" style={{ marginBottom: 0 }}>Overall experience</span>
              <div className="pw-stars" role="radiogroup" aria-label="Overall experience">{[1, 2, 3, 4, 5].map((n) => <button key={n} type="button" role="radio" aria-checked={rating === n} aria-label={`${n} star${n > 1 ? 's' : ''}`} className={n <= rating ? 'on' : ''} onClick={() => setRating(n)}>★</button>)}</div>
              <label className="pw-fld">Feedback about<select name="topic">{FEEDBACK_TOPICS.map((t) => <option key={t}>{t}</option>)}</select></label>
              <label className="pw-fld">Your comments<textarea name="comments" maxLength={2000} placeholder="What can we do better?" /></label>
              <button type="submit" className="pri">Send feedback</button>
            </form>
          </div>
          <div className="pw-card">
            <h2>Talk to us</h2><p className="pw-hint">Every day, 10 am to 7 pm.</p>
            <b>Scorenow partner desk</b>
            {talk}
            <h2 style={{ marginTop: 22 }}>Frequently asked questions</h2>
            <div className="pw-faq">{SUPPORT_FAQ.map((f) => <details key={f.q}><summary>{f.q}</summary><p>{f.a}</p></details>)}</div>
          </div>
        </section>
      </>}

      {tab === 'analytics' && <>
        <div className="pw-head" style={{ marginBottom: 12 }}><p>How your support requests are handled.</p>
          <select aria-label="Period" value={months} onChange={(e) => setMonths(Number(e.target.value))}><option value={3}>Last 3 months</option><option value={6}>Last 6 months</option></select></div>
        <section className="pw-kpis">
          {[['Tickets raised', analytics.inRange.length], ['Resolved', analytics.inRange.filter((t) => t.status === 'resolved' || t.status === 'closed').length], ['Still open', analytics.inRange.filter((t) => t.status === 'open' || t.status === 'in_progress').length]].map(([label, value]) => <div key={label} className="pw-card pw-kpi" style={{ cursor: 'default' }}><small>{label}</small><strong>{value}</strong></div>)}
        </section>
        <section className="pw-sgrid">
          <div className="pw-card"><h2>Tickets raised per month</h2><p className="pw-hint">How many requests you sent each month.</p>
            {analytics.perMonth.map((m) => <div className="pw-agent" key={m.label}><span>{m.label}</span><div className="pw-bar" style={{ flex: 1 }}><div style={{ width: `${(m.value / maxMonth) * 100}%` }} /></div><b>{m.value}</b></div>)}</div>
          <div className="pw-card"><h2>Status split</h2><p className="pw-hint">Where your tickets stand now.</p>
            {(['open', 'in_progress', 'resolved', 'closed'] as const).map((s) => { const n = analytics.inRange.filter((t) => t.status === s).length; return <div className="pw-agent" key={s}><span>{STATUS_LABEL[s][0]}</span><div className="pw-bar" style={{ flex: 1 }}><div style={{ width: `${analytics.inRange.length ? (n / analytics.inRange.length) * 100 : 0}%` }} /></div><b>{n}</b></div> })}</div>
          <div className="pw-card"><h2>Tickets by category</h2><p className="pw-hint">What you ask about most.</p>
            {analytics.byCategory.length ? analytics.byCategory.map(([cat, v]) => <div className="pw-agent" key={cat}><span title={cat}>{cat}</span><div className="pw-bar" style={{ flex: 1 }}><div style={{ width: `${(v.count / maxCat) * 100}%` }} /></div><b>{v.count}</b></div>) : <p className="pw-empty">No tickets in this period.</p>}</div>
          <div className="pw-card"><h2>Response speed</h2><p className="pw-hint">Average hours to first reply by category. First reply target is 24 hours.</p>
            {analytics.byCategory.filter(([, v]) => v.hours.length).length ? analytics.byCategory.filter(([, v]) => v.hours.length).map(([cat, v]) => { const avg = Math.round(v.hours.reduce((a, b) => a + b, 0) / v.hours.length); return <div className="pw-agent" key={cat}><span title={cat}>{cat}</span><div className="pw-bar" style={{ flex: 1 }}><div style={{ width: `${Math.min(100, (avg / 48) * 100)}%`, background: avg <= 24 ? 'var(--ok)' : 'var(--warn)' }} /></div><b>{avg}h</b></div> }) : <p className="pw-empty">No replies yet in this period.</p>}</div>
        </section>
      </>}

      {tab === 'technical' && <section className="pw-sgrid">
        <div className="pw-card">
          <h2>Report an error</h2><p className="pw-hint">Tell us about any problem in the website or the dashboard. Our technical team looks at it first.</p>
          <form onSubmit={(event) => void submitTech(event)}>
            <label className="pw-fld">Where did it happen? *<input name="where" required maxLength={140} placeholder="e.g. Refer a customer, upload step" /></label>
            <div className="pw-row2">
              <label className="pw-fld">What kind of problem?<select name="problem">{TECH_PROBLEMS.map((p) => <option key={p}>{p}</option>)}</select></label>
              <label className="pw-fld">How badly does it affect your work?<select name="impact" defaultValue="Partly blocked">{TECH_IMPACT.map((p) => <option key={p}>{p}</option>)}</select></label>
            </div>
            <label className="pw-fld">What happened? *<textarea name="what" required minLength={5} maxLength={2000} /></label>
            <label className="pw-fld">Steps to repeat it (optional)<textarea name="steps" maxLength={1500} /></label>
            <label className="pw-fld">Best number to call (optional)<input name="phone" inputMode="tel" maxLength={15} /></label>
            <label className="pw-hint" style={{ display: 'flex', gap: 8, alignItems: 'flex-start' }}><input type="checkbox" name="details" defaultChecked /> Send technical details with this report so we can find the cause faster. No passwords or customer data are included.</label>
            <p className="pw-err" role="alert">{formError}</p>
            <button type="submit" className="pri" disabled={busy}>{busy ? 'Sending…' : 'Send to technical support'}</button>
          </form>
        </div>
        <div>
          <div className="pw-card" style={{ marginBottom: 16 }}><h2>Try these first</h2><p className="pw-hint">Most problems clear with one of these.</p><ol style={{ margin: 0, paddingLeft: 20, fontSize: 13, lineHeight: 1.7 }}>{TRY_THESE_FIRST.map((t) => <li key={t}>{t}</li>)}</ol></div>
          <div className="pw-card" style={{ marginBottom: 16 }}><h2>Urgent? Talk to us</h2><p className="pw-hint">If you cannot work at all, call or message us. Every day, 10 am to 7 pm.</p>
            <div className="pw-actions"><a className="pw-btn" href={SCORENOW_TEL}>Call</a><a className="pw-btn" href={SCORENOW_WHATSAPP} target="_blank" rel="noreferrer">WhatsApp</a><a className="pw-btn" href={`mailto:${SCORENOW_EMAIL}?subject=Technical%20issue`}>Email</a></div></div>
          <div className="pw-card"><h2>My technical reports</h2><p className="pw-hint">Status of the errors you reported.</p><TicketList tickets={tech} onOpen={setOpenId} empty="No technical reports yet." /></div>
        </div>
      </section>}

      {openId && <TicketDialog token={token} id={openId} onClose={() => setOpenId(null)} onChanged={reload} />}
      {callback && <CallbackDialog token={token} onClose={() => setCallback(false)} onDone={(text) => { setCallback(false); reload(); onToast(text) }} />}
    </>
  )
}

type Session = { current: boolean; ipAddress: string | null; userAgent: string | null; signedInAt: string; expiresAt: string }
type Activity = { id: string; actor_email: string; actor_role: string; event: string; target_email: string | null; details: Record<string, unknown> | null; created_at: string }
const describeAgent = (ua: string | null) => {
  if (!ua) return { device: 'Unknown device', browser: 'Unknown browser' }
  const device = /iPhone|iPad/.test(ua) ? 'iPhone / iPad' : /Android/.test(ua) ? 'Android' : /Mac OS X/.test(ua) ? 'Mac' : /Windows/.test(ua) ? 'Windows PC' : /Linux/.test(ua) ? 'Linux' : 'Other device'
  const browser = /Edg\//.test(ua) ? 'Edge' : /Chrome\//.test(ua) ? 'Chrome' : /Firefox\//.test(ua) ? 'Firefox' : /Safari\//.test(ua) ? 'Safari' : 'Browser'
  return { device, browser }
}

export function PartnerSecurity({ token, onBack, onToast }: { token: string; onBack: () => void; onToast: (t: string) => void }) {
  const [tab, setTab] = useState<'access' | 'data' | 'consent' | 'logs' | 'retention' | 'grievances'>('access')
  const [sessions, setSessions] = useState<Session[] | null>(null)
  const [activity, setActivity] = useState<Activity[] | null>(null)
  const [logQuery, setLogQuery] = useState('')
  const { tickets, reload } = useTickets(token)
  const [busy, setBusy] = useState(false)
  const loadSessions = useCallback(() => { void partnerFetch<{ sessions: Session[] }>(token, '/api/admin/portal/sessions').then((r) => setSessions(r.sessions)).catch(() => setSessions([])) }, [token])
  useEffect(() => { loadSessions() }, [loadSessions])
  useEffect(() => { if (tab === 'logs' && !activity) void partnerFetch<{ activity: Activity[] }>(token, '/api/admin/portal/activity').then((r) => setActivity(r.activity)).catch(() => setActivity([])) }, [tab, activity, token])
  const signOutOthers = async () => {
    setBusy(true)
    try {
      const r = await partnerFetch<{ revoked: number }>(token, '/api/admin/portal/sessions/revoke-others', { method: 'POST' })
      onToast(r.revoked ? `Signed out ${r.revoked} other device${r.revoked === 1 ? '' : 's'}.` : 'No other devices were signed in.')
      loadSessions()
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Unable to sign out other devices.')
    } finally {
      setBusy(false)
    }
  }
  const logRows = (activity ?? []).filter((a) => !logQuery.trim() || JSON.stringify(a).toLowerCase().includes(logQuery.trim().toLowerCase()))
  const grievances = (tickets ?? []).filter((t) => t.category === 'Grievance')
  const submitGrievance = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const formEl = event.currentTarget
    const form = new FormData(formEl)
    try {
      await raiseTicket(token, { category: 'Grievance', priority: 'high', subject: `Grievance: ${form.get('category')} – ${form.get('customer')}`, message: `Customer: ${form.get('customer')}\nCategory: ${form.get('category')}\n\n${form.get('what')}` })
      formEl.reset(); reload(); onToast('Grievance registered. Target: resolved within 7 days.')
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Unable to register this grievance.')
    }
  }
  const tabs = [['access', 'Access & sign-in'], ['data', 'PAN & documents'], ['consent', 'Consent'], ['logs', 'Logs'], ['retention', 'Retention'], ['grievances', 'Grievances']] as const
  return (
    <>
      <SectionHead title="Security & Compliance" subtitle="Access, consent, audit and data-protection controls." onBack={onBack} />
      <div className="pw-tabs" role="tablist">{tabs.map(([key, label]) => <button key={key} type="button" role="tab" aria-selected={tab === key} className={tab === key ? 'on' : ''} onClick={() => setTab(key)}>{label}</button>)}</div>
      {tab === 'access' && <section className="pw-sgrid">
        <div className="pw-card"><h2>Role-based access</h2><p className="pw-hint">Your role is set by the Scorenow Super Admin and enforced on the server for every request.</p>
          <div className="pw-list"><div><span>Your role</span><b>Partner</b></div><div><span>See your own leads, customers and agents</span><span className="up">✓</span></div><div><span>See other partners’ data</span><span className="dn">✕</span></div><div><span>Change commission amounts</span><span className="dn">✕</span></div></div></div>
        <div className="pw-card"><h2>Two-step sign-in</h2><p className="pw-hint">Every sign-in to the partner portal needs your password and your 6-digit security PIN, so a stolen password alone is not enough.</p>
          <div className="pw-list"><div><span>Password</span><span className="pw-pill ok">On</span></div><div><span>6-digit security PIN</span><span className="pw-pill ok">On</span></div></div>
          <p className="pw-hint">Forgot either one? Ask the Scorenow team to reset it from Feedback &amp; Support.</p></div>
        <div className="pw-card" style={{ gridColumn: '1 / -1' }}><h2>Login activity</h2>
          {sessions?.length ? <div className="pw-tablewrap"><table className="pw-table"><thead><tr><th>Device</th><th>Browser</th><th>Network</th><th>Signed in</th></tr></thead>
            <tbody>{sessions.map((s, i) => { const d = describeAgent(s.userAgent); return <tr key={i}><td>{d.device}{s.current && <small>This device</small>}</td><td>{d.browser}</td><td>{s.ipAddress ?? '—'}</td><td>{formatDate(s.signedInAt, true)}</td></tr> })}</tbody></table></div>
            : <p className="pw-empty">{sessions ? 'No active sessions.' : 'Loading…'}</p>}
          <div className="pw-actions"><button type="button" className="pri" disabled={busy || (sessions?.length ?? 0) < 2} onClick={() => void signOutOthers()}>Sign out other devices</button></div></div>
      </section>}
      {tab === 'data' && <section className="pw-sgrid">
        <div className="pw-card"><h2>PAN masking</h2><p className="pw-hint">PANs are shown masked, for example XXXXXX234F, in partner screens. Full PANs are only used for bureau checks and are never shown in reports or downloads.</p></div>
        <div className="pw-card"><h2>Secure document storage</h2><p className="pw-hint">Customer and KYC documents are kept in private storage with no public links. They can only be opened by signed-in Scorenow staff, and every download is recorded in the audit log.</p></div>
        <div className="pw-card"><h2>In transit</h2><p className="pw-hint">All traffic between your browser and Scorenow uses HTTPS (TLS). Never send documents to customers or colleagues over unofficial channels.</p></div>
      </section>}
      {tab === 'consent' && <section className="pw-card"><h2>Customer consent</h2>
        <p className="pw-hint">Consent is recorded per application. Before you refer a customer, tell them what you are collecting and why, and tick the consent box only after they agree. If a customer withdraws consent, raise a ticket so the team can stop processing their data.</p>
        <div className="pw-actions"><button type="button" onClick={() => { setTab('grievances') }}>Report a consent problem</button></div></section>}
      {tab === 'logs' && <section className="pw-card"><h2>Activity logs</h2>
        <div className="pw-lsbar"><input className="pw-search" type="search" value={logQuery} onChange={(e) => setLogQuery(e.target.value)} placeholder="Search the log" aria-label="Search the log" />
          <button type="button" className="pw-btn" disabled={!logRows.length} onClick={() => downloadFile('scorenow-activity-log.csv', toCsv([['Time', 'Who', 'Role', 'Action', 'Detail'], ...logRows.map((a) => [formatDate(a.created_at, true), a.actor_email, a.actor_role, a.event.replace(/_/g, ' '), a.target_email ?? ''])]), 'text/csv')}>Export CSV</button></div>
        {logRows.length ? <div className="pw-tablewrap"><table className="pw-table"><thead><tr><th>Time</th><th>Who</th><th>Action</th><th>Detail</th></tr></thead>
          <tbody>{logRows.map((a) => <tr key={a.id}><td>{formatDate(a.created_at, true)}</td><td>{a.actor_email}<small>{a.actor_role}</small></td><td>{a.event.replace(/_/g, ' ')}</td><td>{a.target_email && a.target_email !== a.actor_email ? a.target_email : '—'}</td></tr>)}</tbody></table></div>
          : <p className="pw-empty">{activity ? 'No activity recorded yet.' : 'Loading…'}</p>}</section>}
      {tab === 'retention' && <section className="pw-card"><h2>Retention policy</h2><p className="pw-hint">Starting values only. Confirm the periods with your compliance advisor.</p>
        <div className="pw-tablewrap"><table className="pw-table" style={{ minWidth: 0 }}><thead><tr><th>Data</th><th>Keep for</th></tr></thead><tbody>{RETENTION_POLICY.map(([d, k]) => <tr key={d}><td>{d}</td><td>{k}</td></tr>)}</tbody></table></div>
        <p className="pw-hint">To request deletion of a customer’s data, raise a ticket with the customer’s name and the reason.</p></section>}
      {tab === 'grievances' && <section className="pw-sgrid">
        <div className="pw-card"><h2>Raise a grievance</h2>
          <form onSubmit={(event) => void submitGrievance(event)}>
            <label className="pw-fld">Customer name<input name="customer" required maxLength={100} /></label>
            <label className="pw-fld">Category<select name="category">{['Delay in service', 'Wrong information', 'Fees or charges', 'Data privacy', 'Behaviour of staff', 'Other'].map((c) => <option key={c}>{c}</option>)}</select></label>
            <label className="pw-fld">What happened?<textarea name="what" required minLength={5} maxLength={3000} /></label>
            <p className="pw-hint">Target: resolve within 7 days. Overdue cases can be escalated.</p>
            <button type="submit" className="pri">Submit grievance</button>
          </form></div>
        <div className="pw-card"><h2>Grievance register</h2>
          {grievances.length ? <div className="pw-tablewrap"><table className="pw-table" style={{ minWidth: 0 }}><thead><tr><th>ID</th><th>Subject</th><th>Status</th><th>Due</th></tr></thead>
            <tbody>{grievances.map((g) => { const due = new Date(new Date(g.createdAt).getTime() + 7 * 86_400_000); return <tr key={g.id}><td>{ticketRef(g.id)}</td><td>{g.subject}</td><td><span className={`pw-pill ${STATUS_LABEL[g.status][1]}`}>{STATUS_LABEL[g.status][0]}</span></td><td className={due < new Date() && g.status !== 'resolved' && g.status !== 'closed' ? 'dn' : ''}>{formatDate(due.toISOString())}</td></tr> })}</tbody></table></div>
            : <p className="pw-empty">No grievances raised.</p>}</div>
      </section>}
    </>
  )
}

type ReportKind = 'all' | 'leads' | 'commission' | 'wallet' | 'tickets'
type ReportRow = { date: string; customer: string; cells: Array<string | number>; amount?: number }
const REPORT_COLUMNS: Record<Exclude<ReportKind, 'all'>, { title: string; columns: string[] }> = {
  leads: { title: 'Customers', columns: ['Date added', 'Customer name', 'Case ID', 'Mobile', 'Product', 'Stage'] },
  commission: { title: 'Commission', columns: ['Date', 'Customer name', 'Reference', 'Detail', 'Amount (Rs)', 'Status'] },
  wallet: { title: 'Wallet', columns: ['Date', 'Customer name', 'Details', 'Amount (Rs)'] },
  tickets: { title: 'Tickets', columns: ['Date', 'Customer name', 'Ticket ID', 'Subject', 'Category', 'Status'] },
}

export function PartnerReports({ token, data, wallet, onBack }: { token: string; data: PartnerData; wallet: WalletData | null; onBack: () => void }) {
  const [kind, setKind] = useState<ReportKind>('all')
  const [period, setPeriod] = useState<'all' | 'range' | 'month'>('all')
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')
  const [month, setMonth] = useState(() => new Date().toISOString().slice(0, 7))
  const [summarise, setSummarise] = useState<'date' | 'month'>('month')
  const [customer, setCustomer] = useState('')
  const { tickets } = useTickets(token)

  const tables = useMemo(() => {
    const day = (iso: string) => iso.slice(0, 10)
    const inPeriod = (iso: string) => period === 'all' ? true : period === 'month' ? iso.slice(0, 7) === month : (!from || day(iso) >= from) && (!to || day(iso) <= to)
    const q = customer.trim().toLowerCase()
    const byName = (name: string) => !q || (name !== '-' && name.toLowerCase().includes(q))
    const names = new Map((data.portal?.customers ?? []).map((c) => [c.id, c.full_name]))
    const build: Record<Exclude<ReportKind, 'all'>, ReportRow[]> = {
      leads: (data.leads?.leads ?? []).map((l) => ({ date: l.received, customer: l.name, cells: [formatDate(l.received), l.name, `SN-${l.id}`, l.phone, l.product, l.partnerStage ?? STAGE_META[leadStage(l)].label] })),
      commission: (data.portal?.commissions ?? []).map((c) => { const name = (c.user_id && names.get(c.user_id)) || '-'; const amount = paiseToRupees(c.amount_paise); return { date: c.created_at, customer: name, amount, cells: [formatDate(c.created_at), name, `COM-${c.id}`, c.note || 'Commission on approved case', amount, c.status] } }),
      wallet: (wallet?.transactions ?? []).filter((t) => t.status === 'completed').map((t) => { const amount = Number(t.amountPaise) / 100; return { date: t.createdAt, customer: '-', amount, cells: [formatDate(t.createdAt), '-', t.description, amount] } }),
      tickets: (tickets ?? []).map((t) => ({ date: t.createdAt, customer: '-', cells: [formatDate(t.createdAt), '-', ticketRef(t.id), t.subject, t.category ?? 'Support', STATUS_LABEL[t.status][0]] })),
    }
    const kinds = kind === 'all' ? (Object.keys(build) as Array<Exclude<ReportKind, 'all'>>) : [kind]
    return kinds.map((k) => ({ key: k, ...REPORT_COLUMNS[k], rows: build[k].filter((r) => inPeriod(r.date) && byName(r.customer)).sort((a, b) => b.date.localeCompare(a.date)) }))
  }, [data, wallet, tickets, kind, period, from, to, month, customer])

  const summary = useMemo(() => tables.flatMap((t) => {
    const groups = new Map<string, { records: number; amount: number }>()
    t.rows.forEach((r) => { const key = summarise === 'month' ? r.date.slice(0, 7) : r.date.slice(0, 10); const g = groups.get(key) ?? { records: 0, amount: 0 }; g.records += 1; g.amount += r.amount ?? 0; groups.set(key, g) })
    return [...groups.entries()].sort((a, b) => b[0].localeCompare(a[0])).map(([key, g]) => [t.title, key, g.records, t.key === 'commission' || t.key === 'wallet' ? g.amount : '—'] as Array<string | number>)
  }), [tables, summarise])

  const summaryColumns = ['Report', summarise === 'month' ? 'Month' : 'Date', 'Records', 'Net amount (Rs)']
  const excel = () => {
    const rows: Array<Array<unknown>> = [['Summary'], summaryColumns, ...summary, []]
    tables.forEach((t) => { rows.push([t.title], t.columns, ...t.rows.map((r) => r.cells), []) })
    downloadFile(`scorenow-partner-report-${new Date().toISOString().slice(0, 10)}.csv`, `\ufeff${toCsv(rows)}`, 'text/csv;charset=utf-8')
  }
  const pdf = () => {
    const table = (title: string, columns: string[], rows: Array<Array<unknown>>) => `<h2>${escapeHtml(title)}</h2><table><thead><tr>${columns.map((c) => `<th>${escapeHtml(c)}</th>`).join('')}</tr></thead><tbody>${rows.map((r) => `<tr>${r.map((c) => `<td>${escapeHtml(typeof c === 'number' ? c.toLocaleString('en-IN') : c)}</td>`).join('')}</tr>`).join('') || `<tr><td colspan="${columns.length}">No records</td></tr>`}</tbody></table>`
    const win = window.open('', '_blank')
    if (!win) return
    win.document.write(`<!doctype html><title>Scorenow partner report</title><style>body{font:12px system-ui,sans-serif;margin:24px;color:#0f1b33}h1{font-size:18px}h2{font-size:14px;margin:18px 0 6px}table{width:100%;border-collapse:collapse}th,td{border:1px solid #dfe4ee;padding:5px 6px;text-align:left}th{background:#f3f5f9}</style><h1>Scorenow partner report</h1><p>Generated ${escapeHtml(new Date().toLocaleString('en-IN'))}</p>${table('Summary', summaryColumns, summary)}${tables.map((t) => table(t.title, t.columns, t.rows.map((r) => r.cells))).join('')}<script>window.onload=()=>window.print()</scr' + 'ipt>`)
    win.document.close()
  }

  return (
    <>
      <SectionHead title="Reports" subtitle="Date-wise and month-wise reports with customer names." onBack={onBack} />
      <section className="pw-card" style={{ marginBottom: 16 }}>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(190px,1fr))', gap: '0 16px' }}>
          <label className="pw-fld">Report<select value={kind} onChange={(e) => setKind(e.target.value as ReportKind)}><option value="all">All reports</option><option value="leads">Customers</option><option value="commission">Commission</option><option value="wallet">Wallet</option><option value="tickets">Tickets</option></select></label>
          <label className="pw-fld">Period<select value={period} onChange={(e) => setPeriod(e.target.value as typeof period)}><option value="all">All dates</option><option value="range">Date-wise (from and to)</option><option value="month">Month-wise (one month)</option></select></label>
          {period === 'range' && <><label className="pw-fld">From date<input type="date" value={from} onChange={(e) => setFrom(e.target.value)} /></label><label className="pw-fld">To date<input type="date" value={to} onChange={(e) => setTo(e.target.value)} /></label></>}
          {period === 'month' && <label className="pw-fld">Month<input type="month" value={month} onChange={(e) => setMonth(e.target.value)} /></label>}
          <label className="pw-fld">Summarise<select value={summarise} onChange={(e) => setSummarise(e.target.value as typeof summarise)}><option value="date">Date-wise</option><option value="month">Month-wise</option></select></label>
          <label className="pw-fld">Customer name<input type="search" value={customer} onChange={(e) => setCustomer(e.target.value)} placeholder="Search by name" /></label>
        </div>
        <div className="pw-actions"><button type="button" className="pri" onClick={excel}>Download Excel</button><button type="button" onClick={pdf}>Download PDF</button></div>
        <p className="pw-hint">Excel downloads as a CSV file that opens in Excel or Google Sheets. Records without a customer name show “-” and are left out when you search by name.</p>
      </section>
      <section className="pw-card" style={{ marginBottom: 16 }}><h2>Summary</h2>
        {summary.length ? <div className="pw-tablewrap"><table className="pw-table" style={{ minWidth: 0 }}><thead><tr>{summaryColumns.map((c) => <th key={c}>{c}</th>)}</tr></thead><tbody>{summary.map((r, i) => <tr key={i}>{r.map((c, j) => <td key={j}>{typeof c === 'number' && j === 3 ? inr(c) : c}</td>)}</tr>)}</tbody></table></div> : <p className="pw-empty">No records for these filters.</p>}
      </section>
      {tables.map((t) => <section key={t.key} className="pw-card" style={{ marginBottom: 16 }}><h2>{t.title} ({t.rows.length})</h2>
        {t.rows.length ? <div className="pw-tablewrap"><table className="pw-table"><thead><tr>{t.columns.map((c) => <th key={c}>{c}</th>)}</tr></thead><tbody>{t.rows.slice(0, 200).map((r, i) => <tr key={i}>{r.cells.map((c, j) => <td key={j}>{typeof c === 'number' ? inr(c) : c}</td>)}</tr>)}</tbody></table></div> : <p className="pw-empty">No records.</p>}
      </section>)}
    </>
  )
}
