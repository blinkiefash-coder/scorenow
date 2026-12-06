import { useEffect, useState } from 'react'

const apiUrl = import.meta.env.VITE_API_URL || 'http://localhost:3000'

type Status = 'requested' | 'contacted' | 'in_progress' | 'completed' | 'closed'
type Kind = 'build_score' | 'eligibility' | 'callback'
type CustomerRequest = {
  id: string; kind: Kind; title: string; status: Status; staffNote: string | null
  details: Record<string, string | null>; createdAt: string; updatedAt: string; updatedBy: string | null; leadId: string | null
  events: { status: Status; note: string | null; at: string }[]
  customer: { name: string; mobile: string; email: string | null }
}
type Notice = { tone: 'info' | 'error'; text: string }

const STATUS_LABELS: Record<Status, string> = {
  requested: 'New request', contacted: 'Contacted', in_progress: 'In progress', completed: 'Completed', closed: 'Closed',
}
const STATUS_CLASS: Record<Status, string> = {
  requested: 'pending', contacted: 'pending', in_progress: 'pending', completed: 'completed', closed: 'failed',
}
const KIND_LABELS: Record<Kind, string> = { build_score: 'Build Score call', eligibility: 'Eligibility check', callback: 'Callback (Neha)' }
const FILTERS: Array<{ value: Status | ''; label: string }> = [
  { value: '', label: 'All' }, { value: 'requested', label: 'New' }, { value: 'contacted', label: 'Contacted' },
  { value: 'in_progress', label: 'In progress' }, { value: 'completed', label: 'Completed' }, { value: 'closed', label: 'Closed' },
]
const DETAIL_LABELS: Record<string, string> = {
  preferredTimeLabel: 'Preferred call time', note: 'Customer note', categoryLabel: 'Product type', provider: 'Lender / bank',
  name: 'Product', concern: 'Concern', scoreRange: 'Score range', mobile: 'Call on',
}

const formatDate = (value: string | null) => value ? new Date(value).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' }) : '—'
const readError = async (response: Response, fallback: string) => {
  const result = await response.json().catch(() => ({})) as { message?: string }
  return result.message || fallback
}

// Requests customers send from the app and website; staff update the status the customer sees in "My requests".
export function CustomerRequests({ token, refreshKey }: { token: string; refreshKey: number }) {
  const [filter, setFilter] = useState<Status | ''>('')
  const [kind, setKind] = useState<Kind | ''>('')
  const [query, setQuery] = useState('')
  const [requests, setRequests] = useState<CustomerRequest[]>([])
  const [counts, setCounts] = useState<Partial<Record<Status, number>>>({})
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState('')
  const [selected, setSelected] = useState<CustomerRequest | null>(null)
  const [nextStatus, setNextStatus] = useState<Status>('contacted')
  const [note, setNote] = useState('')
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState<Notice | null>(null)
  const [reload, setReload] = useState(0)

  useEffect(() => {
    const controller = new AbortController()
    const params = new URLSearchParams({ status: filter, kind, q: query.trim() })
    const timer = window.setTimeout(() => {
      fetch(`${apiUrl}/api/admin/customer-requests?${params}`, { headers: { Authorization: `Bearer ${token}` }, signal: controller.signal })
        .then(async (response) => {
          if (!response.ok) throw new Error(await readError(response, 'Unable to load customer requests.'))
          return response.json() as Promise<{ requests: CustomerRequest[]; counts: Partial<Record<Status, number>> }>
        })
        .then((result) => {
          setRequests(result.requests)
          setCounts(result.counts)
          setLoadError('')
          setSelected((current) => current ? result.requests.find((item) => item.id === current.id) ?? null : null)
        })
        .catch((error: unknown) => {
          if (!controller.signal.aborted) setLoadError(error instanceof Error ? error.message : 'Unable to load customer requests.')
        })
        .finally(() => { if (!controller.signal.aborted) setLoading(false) })
    }, query ? 300 : 0)
    return () => { controller.abort(); window.clearTimeout(timer) }
  }, [token, filter, kind, query, refreshKey, reload])

  const open = (request: CustomerRequest) => {
    setSelected(request)
    setNotice(null)
    setNote('')
    const order: Status[] = ['requested', 'contacted', 'in_progress', 'completed']
    const next = order[order.indexOf(request.status) + 1]
    setNextStatus(next ?? request.status)
  }

  const save = async () => {
    if (!selected) return
    setBusy(true)
    setNotice(null)
    try {
      const response = await fetch(`${apiUrl}/api/admin/customer-requests/${selected.id}`, {
        method: 'PATCH',
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: nextStatus, note: note.trim() }),
      })
      if (!response.ok) throw new Error(await readError(response, 'Unable to update this request.'))
      setNotice({ tone: 'info', text: `Marked ${STATUS_LABELS[nextStatus]}. The customer sees this update in the app.` })
      setNote('')
      setReload((value) => value + 1)
    } catch (error) {
      setNotice({ tone: 'error', text: error instanceof Error ? error.message : 'Unable to update this request.' })
    } finally {
      setBusy(false)
    }
  }

  const openCount = (counts.requested ?? 0) + (counts.contacted ?? 0) + (counts.in_progress ?? 0)

  return <>
    <div className="admin-heading"><span>CUSTOMER REQUESTS</span><h1>Customer requests</h1><p>Build Score calls, eligibility checks and callbacks sent from the app and website. Update the status here; customers track it in My requests.</p></div>
    {notice && <p className={`dashboard-notice ${notice.tone}`} role="status">{notice.text}</p>}

    <section className="customer-requests-summary" aria-label="Request summary">
      <article className="dashboard-card"><strong>{openCount}</strong><small>Open requests</small></article>
      <article className="dashboard-card"><strong>{counts.requested ?? 0}</strong><small>New, not contacted</small></article>
      <article className="dashboard-card"><strong>{counts.completed ?? 0}</strong><small>Completed</small></article>
    </section>

    <article className="dashboard-card admin-activity-card">
      <div className="dashboard-card-heading">
        <strong>Requests</strong>
        <div className="partner-onboarding-filters" role="tablist" aria-label="Filter by status">
          {FILTERS.map((option) => <button key={option.label} type="button" role="tab" aria-selected={filter === option.value} className={filter === option.value ? 'active' : ''} onClick={() => { if (filter !== option.value) setLoading(true); setFilter(option.value) }}>{option.label}</button>)}
        </div>
      </div>
      <div className="customer-requests-tools">
        <input type="search" placeholder="Search name, mobile or request" value={query} onChange={(event) => setQuery(event.target.value)} aria-label="Search requests" />
        <select value={kind} onChange={(event) => { setLoading(true); setKind(event.target.value as Kind | '') }} aria-label="Filter by type">
          <option value="">All types</option>
          {(Object.keys(KIND_LABELS) as Kind[]).map((value) => <option key={value} value={value}>{KIND_LABELS[value]}</option>)}
        </select>
      </div>
      {loadError && <p className="dashboard-notice error" role="alert">{loadError}</p>}
      {loading
        ? <p className="admin-activity-empty">Loading requests…</p>
        : requests.length
        ? <div className="admin-table-wrap"><table className="admin-activity-table"><thead><tr><th>Customer</th><th>Request</th><th>Received</th><th>Status</th><th>Action</th></tr></thead><tbody>
            {requests.map((request) => <tr key={request.id} className={selected?.id === request.id ? 'is-selected' : undefined}>
              <td><strong>{request.customer.name}</strong><small>{request.customer.mobile}{request.customer.email ? ` · ${request.customer.email}` : ''}</small></td>
              <td><strong>{request.title}</strong><small>{KIND_LABELS[request.kind]}</small></td>
              <td>{formatDate(request.createdAt)}</td>
              <td><span className={`admin-status ${STATUS_CLASS[request.status]}`}>{STATUS_LABELS[request.status]}</span></td>
              <td><button className="button button-outline" type="button" onClick={() => open(request)}>Open</button></td>
            </tr>)}
          </tbody></table></div>
        : <p className="admin-activity-empty">No requests match these filters.</p>}
    </article>

    {selected && <article className="dashboard-card admin-activity-card partner-onboarding-detail">
      <div className="dashboard-card-heading">
        <strong>{selected.title}</strong>
        <span className={`admin-status ${STATUS_CLASS[selected.status]}`}>{STATUS_LABELS[selected.status]}</span>
      </div>
      <h3>Customer</h3>
      <div className="partner-onboarding-grid">
        <div className="partner-onboarding-field"><span>Name</span><strong>{selected.customer.name}</strong></div>
        <div className="partner-onboarding-field"><span>Mobile</span><strong><a href={`tel:+91${selected.customer.mobile}`}>{selected.customer.mobile}</a></strong></div>
        <div className="partner-onboarding-field"><span>Email</span><strong>{selected.customer.email || '—'}</strong></div>
        <div className="partner-onboarding-field"><span>Request type</span><strong>{KIND_LABELS[selected.kind]}</strong></div>
      </div>
      <h3>Details</h3>
      <div className="partner-onboarding-grid">
        {Object.entries(DETAIL_LABELS).filter(([key]) => selected.details[key]).map(([key, label]) =>
          <div key={key} className="partner-onboarding-field"><span>{label}</span><strong>{selected.details[key]}</strong></div>)}
        <div className="partner-onboarding-field"><span>Received</span><strong>{formatDate(selected.createdAt)}</strong></div>
      </div>
      <h3>Timeline</h3>
      <ol className="customer-requests-timeline">
        {selected.events.map((event, index) => <li key={index}>
          <strong>{STATUS_LABELS[event.status]}</strong>
          <small>{formatDate(event.at)}</small>
          {event.note && <p>{event.note}</p>}
        </li>)}
      </ol>
      <div className="partner-onboarding-actions">
        <label>New status
          <select value={nextStatus} onChange={(event) => setNextStatus(event.target.value as Status)}>
            {(Object.keys(STATUS_LABELS) as Status[]).map((value) => <option key={value} value={value}>{STATUS_LABELS[value]}</option>)}
          </select>
        </label>
        <label>Note for the customer (optional)<textarea value={note} onChange={(event) => setNote(event.target.value)} maxLength={1000} rows={3} placeholder="e.g. Called you today. We will share your dispute plan by Friday." /></label>
        <div>
          <button className="button button-outline" type="button" disabled={busy} onClick={() => setSelected(null)}>Close</button>
          <button className="button button-primary" type="button" disabled={busy || (nextStatus === selected.status && !note.trim())} onClick={() => void save()}>{busy ? 'Saving…' : 'Update request'}</button>
        </div>
      </div>
    </article>}
  </>
}
