import { useCallback, useEffect, useState, type FormEvent } from 'react'

const apiUrl = import.meta.env.VITE_API_URL || 'http://localhost:3000'

export type Checklist = {
  documentsVerified?: boolean; creditScoreChecked?: boolean; creditScore?: number | null
  customerContacted?: boolean; contactChannel?: string | null
} | null

export type CaseEvent = {
  id: string; event_type: string; application_status: string | null; visibility: string; remark: string | null
  actor_email: string; actor_role?: string; created_at: string; details?: { channel?: string; taskId?: number } | null
}

export const CONTACT_LABELS: Record<string, string> = { call: 'Phone call', whatsapp: 'WhatsApp', email: 'Email', visit: 'In person', note: 'Note' }

const when = (value: string | null) => value ? new Date(value).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' }) : '—'
const rupees = (value: string) => `₹${Number(value).toLocaleString('en-IN', { minimumFractionDigits: 0, maximumFractionDigits: 2 })}`
const titleCase = (value: string) => value.replaceAll('_', ' ').replace(/\b\w/g, (letter) => letter.toUpperCase())

const ROLE_LABELS: Record<string, string> = {
  owner: 'Super Admin', manager: 'Admin', agent: 'Agent', legal_team: 'Legal team', partner: 'Partner', system: 'System', customer: 'Customer',
}

const eventTitle = (event: CaseEvent) => {
  if (event.event_type === 'customer_contact') return `Contacted customer · ${CONTACT_LABELS[event.details?.channel || 'note'] || 'Note'}`
  if (event.event_type === 'verification_comment') return 'Work note'
  if (event.application_status) return titleCase(event.application_status)
  return titleCase(event.event_type)
}

const eventTone = (event: CaseEvent) => {
  if (event.event_type === 'customer_contact') return 'contact'
  if (event.event_type === 'verification_comment') return 'note'
  if (/reject/.test(`${event.application_status}${event.event_type}`)) return 'bad'
  if (/approved|completed|closed/.test(`${event.application_status}${event.event_type}`)) return 'good'
  return 'step'
}

export function nextStep(status: string, role: 'owner' | 'manager', openTasks: number, submittedTasks: number) {
  const mine = (owner: boolean) => (role === 'owner') === owner
  switch (status) {
    case 'submitted': return { who: 'Super Admin', text: 'Review the documents, then approve for processing or return for correction.', mine: mine(true) }
    case 'under_review': return { who: 'Super Admin', text: 'Finish the review and approve, return or reject.', mine: mine(true) }
    case 'correction_required': return { who: 'Partner', text: 'Waiting for the partner to correct and resubmit the application.', mine: false }
    case 'approved_for_processing': return { who: 'Super Admin', text: 'Assign this application to an Admin.', mine: mine(true) }
    case 'verification_assigned':
    case 'verification_in_progress':
      return submittedTasks
        ? { who: 'Admin', text: 'An agent has submitted findings. Review and approve them.', mine: mine(false) }
        : { who: 'Admin', text: openTasks ? 'Agent / legal team is working on verification. Admin reviews when they submit.' : 'Assign a verification task to an agent or the legal team.', mine: mine(false) }
    case 'verification_completed': return { who: 'Admin', text: 'Verification is approved. Send the case to the Super Admin for final review.', mine: mine(false) }
    case 'final_review': return { who: 'Super Admin', text: 'Final decision pending: approve, reject or return for correction.', mine: mine(true) }
    case 'approved': return { who: 'Done', text: 'This application is approved.', mine: false }
    case 'rejected': return { who: 'Done', text: 'This application was rejected.', mine: false }
    default: return { who: '', text: 'No action needed right now.', mine: false }
  }
}

export function ChecklistView({ checklist }: { checklist: Checklist }) {
  if (!checklist) return <p className="case-muted">No checklist submitted yet.</p>
  const item = (done: boolean | undefined, label: string, extra?: string | null) =>
    <li className={done ? 'done' : 'todo'}><span aria-hidden="true">{done ? '✓' : '–'}</span>{label}{extra ? <b>{extra}</b> : null}</li>
  return <ul className="case-checklist">
    {item(checklist.documentsVerified, 'Documents verified')}
    {item(checklist.creditScoreChecked, 'Credit score checked', checklist.creditScoreChecked && checklist.creditScore ? `Score ${checklist.creditScore}` : null)}
    {item(checklist.customerContacted, 'Customer contacted', checklist.customerContacted && checklist.contactChannel ? CONTACT_LABELS[checklist.contactChannel] || checklist.contactChannel : null)}
  </ul>
}

export function CaseTimeline({ events }: { events: CaseEvent[] }) {
  if (!events.length) return <p className="case-muted">Nothing has happened on this case yet.</p>
  return <ol className="case-timeline">{events.map((event) => <li key={event.id} className={`case-event ${eventTone(event)}`}>
    <div className="case-event-head"><strong>{eventTitle(event)}</strong><time>{when(event.created_at)}</time></div>
    <small>{ROLE_LABELS[event.actor_role || ''] || 'Team'} · {event.actor_email}{event.visibility === 'customer' ? ' · visible to customer' : ''}</small>
    {event.remark && <p>{event.remark}</p>}
  </li>)}</ol>
}

export function ContactForm({ busy, onSubmit }: { busy: boolean; onSubmit: (channel: string, outcome: string) => Promise<boolean> }) {
  const [channel, setChannel] = useState('call')
  const [outcome, setOutcome] = useState('')
  const submit = async (event: FormEvent) => {
    event.preventDefault()
    if (await onSubmit(channel, outcome.trim())) setOutcome('')
  }
  return <form className="case-contact" onSubmit={(event) => void submit(event)}>
    <strong>Log a customer contact</strong>
    <div>
      <select value={channel} onChange={(event) => setChannel(event.target.value)} aria-label="How you contacted the customer">
        {Object.entries(CONTACT_LABELS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
      </select>
      <input value={outcome} onChange={(event) => setOutcome(event.target.value)} maxLength={1000} placeholder="What did you discuss? e.g. Confirmed address, asked for updated PAN" aria-label="What was discussed" />
      <button className="button button-primary" type="submit" disabled={busy || outcome.trim().length < 3}>Save</button>
    </div>
  </form>
}

type Billing = {
  summary: { billed: string; received: string; pending: string }
  invoices: { id: string; number: string; bill_type: string; gst_rate: string; total: string; net_paid: string; balance: string; status: string; due_date: string; issue_date: string }[]
}

export function CasePayments({ token, userId, name, email, mobile, canBill }: {
  token: string; userId: string; name: string; email: string; mobile: string; canBill: boolean
}) {
  const [billing, setBilling] = useState<Billing | null>(null)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [open, setOpen] = useState(false)
  const [busy, setBusy] = useState(false)
  const [form, setForm] = useState({ total: '', billType: 'non_gst', gstRate: '18', paidNow: '', method: 'upi', description: 'Credit score improvement service' })
  const headers = { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` }

  const load = useCallback(async () => {
    try {
      const response = await fetch(`${apiUrl}/api/admin/crm/applications/${userId}/billing`, { headers: { Authorization: `Bearer ${token}` } })
      const body = await response.json().catch(() => ({}))
      if (!response.ok) throw new Error(body.message || 'Unable to load payments.')
      setBilling(body)
      setError('')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load payments.')
    }
  }, [token, userId])
  useEffect(() => { void load() }, [load])

  const create = async (event: FormEvent) => {
    event.preventDefault()
    setBusy(true); setError(''); setNotice('')
    try {
      const due = new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10)
      const response = await fetch(`${apiUrl}/api/admin/finance/invoices`, {
        method: 'POST', headers,
        body: JSON.stringify({
          customerName: name, customerEmail: email, customerMobile: mobile, description: form.description, total: form.total,
          billType: form.billType, gstRate: form.gstRate, supplyType: 'intra', dueDate: due,
          paidNow: form.paidNow || undefined, method: form.method,
        }),
      })
      const body = await response.json().catch(() => ({}))
      if (!response.ok) throw new Error(body.message || 'Unable to save the bill.')
      setNotice(`Bill ${body.number} saved.`)
      setForm({ ...form, total: '', paidNow: '' })
      setOpen(false)
      await load()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save the bill.')
    } finally {
      setBusy(false)
    }
  }

  const set = (key: keyof typeof form) => (event: { target: { value: string } }) => setForm({ ...form, [key]: event.target.value })
  return <div className="case-payments">
    {error && <p className="dashboard-notice error" role="alert">{error}</p>}
    {notice && <p className="dashboard-notice" role="status">{notice}</p>}
    {billing && <>
      <div className="case-money">
        <div><span>Billed</span><strong>{rupees(billing.summary.billed)}</strong></div>
        <div><span>Received</span><strong className="ok">{rupees(billing.summary.received)}</strong></div>
        <div><span>Pending</span><strong className={Number(billing.summary.pending) > 0 ? 'due' : 'ok'}>{rupees(billing.summary.pending)}</strong></div>
      </div>
      {billing.invoices.length
        ? <ul className="case-invoices">{billing.invoices.map((invoice) => <li key={invoice.id}>
          <div><strong>{invoice.number}</strong><small>{invoice.bill_type === 'gst' ? `GST bill · ${invoice.gst_rate}%` : 'Non-GST bill'} · issued {invoice.issue_date} · due {invoice.due_date}</small></div>
          <div className="right"><strong>{rupees(invoice.total)}</strong><small>Paid {rupees(invoice.net_paid)} · Due {rupees(invoice.balance)}</small></div>
          <em className={`case-pill ${invoice.status}`}>{titleCase(invoice.status)}</em>
        </li>)}</ul>
        : <p className="case-muted">No bill or payment has been recorded for this customer yet.</p>}
    </>}
    {canBill && !open && <button type="button" className="button button-primary" onClick={() => setOpen(true)}>+ Add bill / payment</button>}
    {canBill && open && <form className="case-bill-form" onSubmit={(event) => void create(event)}>
      <label>Service<input value={form.description} onChange={set('description')} maxLength={500} /></label>
      <label>Amount (₹){form.billType === 'gst' ? ' before GST' : ''}<input value={form.total} onChange={set('total')} inputMode="decimal" required placeholder="5000" /></label>
      <label>Bill type<select value={form.billType} onChange={set('billType')}><option value="non_gst">Non-GST</option><option value="gst">GST</option></select></label>
      {form.billType === 'gst' && <label>GST rate<select value={form.gstRate} onChange={set('gstRate')}>{['0', '5', '12', '18', '28'].map((rate) => <option key={rate} value={rate}>{rate}%</option>)}</select></label>}
      <label>Received now (₹)<input value={form.paidNow} onChange={set('paidNow')} inputMode="decimal" placeholder="0" /></label>
      <label>Method<select value={form.method} onChange={set('method')}>{['upi', 'cash', 'bank_transfer', 'card', 'cheque'].map((method) => <option key={method} value={method}>{titleCase(method)}</option>)}</select></label>
      <div className="case-bill-actions"><button type="submit" className="button button-primary" disabled={busy || !form.total}>Save</button><button type="button" className="button button-outline" onClick={() => setOpen(false)}>Cancel</button></div>
    </form>}
  </div>
}
