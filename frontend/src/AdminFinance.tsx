import { useCallback, useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react'
import './AdminCrm.css'
import './AdminFinance.css'

const apiUrl = import.meta.env.VITE_API_URL || 'http://localhost:3000'

export type FinancePage = 'finOverview' | 'finCustomers' | 'finTransactions' | 'finDues' | 'finPayroll' | 'finCommissions' | 'finExpenses' | 'finVendors' | 'finReconciliation' | 'finInvoices' | 'finReports' | 'finBudgets' | 'finSettings'

type Row = Record<string, any> // eslint-disable-line @typescript-eslint/no-explicit-any

const call = async <T,>(token: string, path: string, method = 'GET', body?: unknown): Promise<T> => {
  const response = await fetch(`${apiUrl}/api/admin/finance${path}`, {
    method, headers: { Authorization: `Bearer ${token}`, ...(body ? { 'Content-Type': 'application/json' } : {}) }, body: body ? JSON.stringify(body) : undefined,
  })
  if (!response.ok) throw new Error(((await response.json().catch(() => ({}))) as { message?: string }).message || 'Request failed.')
  return response.json() as Promise<T>
}
const download = async (token: string, path: string, name: string) => {
  const response = await fetch(`${apiUrl}/api/admin/finance${path}`, { headers: { Authorization: `Bearer ${token}` } })
  if (!response.ok) throw new Error('Export failed.')
  const url = URL.createObjectURL(await response.blob())
  const link = document.createElement('a')
  link.href = url; link.download = name; link.click()
  URL.revokeObjectURL(url)
}

const viewBill = async (token: string, id: string) => {
  const tab = window.open('', '_blank')
  try {
    const response = await fetch(`${apiUrl}/api/admin/finance/invoices/${id}/bill`, { headers: { Authorization: `Bearer ${token}` } })
    if (!response.ok) throw new Error('Could not open the bill.')
    tab?.document.write(await response.text()); tab?.document.close()
  } catch { tab?.close() }
}
const rupees = (value: string | number | null | undefined) => `₹${Number(value ?? 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
const when = (value: string | null | undefined) => value ? new Date(value).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' }) : '—'
const day = (value: string | null | undefined) => value ? new Date(value).toLocaleDateString('en-IN', { dateStyle: 'medium' }) : '—'
const label = (value: string) => value.replaceAll('_', ' ').replace(/^\w/, (c) => c.toUpperCase())
const message = (error: unknown) => error instanceof Error ? error.message : 'Something went wrong.'

const TITLES: Record<FinancePage, [string, string]> = {
  finOverview: ['Finance Overview', 'Money in, money out and what needs your attention. Figures come from real payments, payroll, commissions and expenses.'],
  finCustomers: ['Customer Ledger', 'Who has been billed, how much they have paid and how much is still pending.'],
  finTransactions: ['Transactions', 'Every money movement in one searchable list.'],
  finDues: ['Outstanding Dues', 'Invoices that still have a balance. Reminders only ever quote the remaining balance.'],
  finPayroll: ['Payroll & Salaries', 'Read-only view of payroll prepared in People & HR.'],
  finCommissions: ['Commissions', 'Partner and agent commissions waiting to be paid or already paid.'],
  finExpenses: ['Expenses', 'Submit, verify, approve and pay expenses. You cannot approve your own request.'],
  finVendors: ['Vendor Payments', 'Vendor bills, approvals, payments and ageing.'],
  finReconciliation: ['Reconciliation', 'Match gateway payments with bank credits.'],
  finInvoices: ['Invoices & Tax', 'Create invoices, record payments, credit notes and refunds.'],
  finReports: ['Financial Reports', 'Download reports as CSV. Every export is logged.'],
  finBudgets: ['Budget Management', 'Monthly budget per category against actual spend.'],
  finSettings: ['Finance Settings', 'Reminder rules, approval limits and which channels are really connected.'],
}

const statusTone = (status: string) => ['paid', 'success', 'matched', 'approved', 'sent', 'delivered'].includes(status) ? 'ok'
  : ['overdue', 'failed', 'payment_failed', 'disputed', 'rejected', 'short', 'excess', 'written_off'].includes(status) ? 'bad'
    : ['partially_paid', 'payment_pending', 'pending', 'refund_pending', 'on_hold', 'submitted', 'verified', 'awaiting_second_approval', 'unmatched', 'queued'].includes(status) ? 'warn' : ''
const Chip = ({ value }: { value: string }) => <span className={`fin-chip ${statusTone(value)}`}>{label(value)}</span>

const Dialog = ({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) => (
  <div className="fin-dialog" role="dialog" aria-modal="true" aria-label={title} onClick={(event) => { if (event.target === event.currentTarget) onClose() }}>
    <div><h2 style={{ marginTop: 0 }}>{title}</h2>{children}</div>
  </div>
)

type CustomerHit = { name: string; email: string | null; mobile: string | null; gstin: string | null; source: 'customer' | 'billed' }

// Customer name box: suggests existing customers (and people already billed), but any new name can still be typed.
const CustomerPicker = ({ token, name, required, defaultValue }: { token: string; name: string; required?: boolean; defaultValue?: string }) => {
  const [text, setText] = useState(defaultValue ?? '')
  const [hits, setHits] = useState<CustomerHit[]>([])
  const [open, setOpen] = useState(false)
  const [picked, setPicked] = useState(false)
  const box = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!open) return
    let live = true
    const timer = setTimeout(() => {
      call<{ customers: CustomerHit[] }>(token, `/customer-lookup?q=${encodeURIComponent(text.trim())}`).then((result) => { if (live) setHits(result.customers) }).catch(() => { if (live) setHits([]) })
    }, 200)
    return () => { live = false; clearTimeout(timer) }
  }, [token, text, open])
  const choose = (hit: CustomerHit) => {
    setText(hit.name); setPicked(true); setOpen(false)
    const form = box.current?.closest('form')
    const fill = (field: string, value: string | null) => {
      const input = form?.elements.namedItem(field)
      if (input instanceof HTMLInputElement && value) input.value = value
    }
    fill('customerEmail', hit.email); fill('customerMobile', hit.mobile); fill('customerGstin', hit.gstin)
  }
  // Editing the name after picking someone must not leave that person's contact details behind.
  const clearFilled = () => {
    if (!picked) return
    const form = box.current?.closest('form')
    for (const field of ['customerEmail', 'customerMobile', 'customerGstin']) {
      const input = form?.elements.namedItem(field)
      if (input instanceof HTMLInputElement) input.value = ''
    }
  }
  const exact = hits.some((hit) => hit.name.toLowerCase() === text.trim().toLowerCase())
  return (
    <div className="fin-picker" ref={box} onBlur={(event) => { if (!box.current?.contains(event.relatedTarget as Node | null)) setOpen(false) }}>
      <input name={name} value={text} required={required} autoComplete="off" placeholder="Type a name or pick an existing customer"
        onFocus={() => setOpen(true)} onChange={(event) => { clearFilled(); setText(event.target.value); setPicked(false); setOpen(true) }} />
      {picked && <small className="fin-picked">Existing customer — details filled in</small>}
      {!picked && text.trim().length >= 2 && !exact && !open && <small className="fin-picked new">New customer — will be added with this bill</small>}
      {open && <ul className="fin-picker-list" role="listbox">
        {hits.map((hit) => <li key={`${hit.name}${hit.email}${hit.mobile}`}><button type="button" role="option" aria-selected="false" onMouseDown={(event) => event.preventDefault()} onClick={() => choose(hit)}>
          <b>{hit.name}</b><span>{[hit.email, hit.mobile].filter(Boolean).join(' · ') || 'No contact saved'}</span><em>{hit.source === 'billed' ? 'In ledger' : 'ScoreNow customer'}</em>
        </button></li>)}
        {text.trim().length >= 2 && !exact && <li><button type="button" className="fin-picker-new" onMouseDown={(event) => event.preventDefault()} onClick={() => setOpen(false)}>+ Add “{text.trim()}” as a new customer</button></li>}
        {!hits.length && text.trim().length < 2 && <li className="fin-picker-empty">No customers yet — type a name to add one.</li>}
      </ul>}
    </div>
  )
}

// Small form dialog used for every "enter a few values then confirm" action.
const FormDialog = ({ title, fields, submit, onDone, onClose, confirmText = 'Confirm', token = '' }: {
  title: string; fields: { name: string; label: string; type?: string; options?: (string | { value: string; label: string })[]; required?: boolean; wide?: boolean; value?: string }[]
  submit: (values: Row) => Promise<unknown>; onDone: () => void; onClose: () => void; confirmText?: string; token?: string
}) => {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const onSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const values = Object.fromEntries(new FormData(event.currentTarget).entries())
    setBusy(true); setError('')
    try { await submit(values); onDone(); onClose() } catch (err) { setError(message(err)); setBusy(false) }
  }
  return (
    <Dialog title={title} onClose={onClose}>
      <form className="fin-form" onSubmit={onSubmit}>
        {fields.map((field) => (
          <label key={field.name} className={field.wide ? 'wide' : ''}>{field.label}
            {field.type === 'customer' ? <CustomerPicker token={token} name={field.name} required={field.required} defaultValue={field.value} />
              : field.options ? <select name={field.name} defaultValue={field.value ?? ''} required={field.required}>{!field.value && <option value="">Select…</option>}{field.options.map((o) => typeof o === 'string' ? <option key={o} value={o}>{label(o)}</option> : <option key={o.value} value={o.value}>{o.label}</option>)}</select>
              : field.type === 'textarea' ? <textarea name={field.name} rows={3} required={field.required} defaultValue={field.value} />
                : <input name={field.name} type={field.type ?? 'text'} required={field.required} defaultValue={field.value} step={field.type === 'number' ? '0.01' : undefined} />}
          </label>
        ))}
        {error && <p className="fin-error wide" role="alert">{error}</p>}
        <div className="wide fin-row-actions"><button className="crm-btn" disabled={busy}>{busy ? 'Working…' : confirmText}</button><button type="button" className="crm-btn ghost" onClick={onClose}>Cancel</button></div>
      </form>
    </Dialog>
  )
}

const useLoad = <T,>(token: string, path: string | null) => {
  const [data, setData] = useState<T | null>(null)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)
  const [tick, setTick] = useState(0)
  useEffect(() => {
    if (path === null) return
    let live = true
    setLoading(true)
    call<T>(token, path).then((result) => { if (live) { setData(result); setError('') } }).catch((err) => { if (live) setError(message(err)) }).finally(() => { if (live) setLoading(false) })
    return () => { live = false }
  }, [token, path, tick])
  return { data, error, loading, reload: useCallback(() => setTick((n) => n + 1), []) }
}

const State = ({ loading, error, data, retry }: { loading: boolean; error: string; data: unknown; retry: () => void }) => {
  if (data) return error ? <p className="fin-error" role="alert">{error}</p> : null
  if (loading) return <div className="crm-empty">Loading…</div>
  return <div className="crm-empty"><p className="fin-error">{error || 'Could not load this page.'}</p><button className="crm-btn sm" onClick={retry}>Try again</button></div>
}

const Table = ({ head, children, empty }: { head: string[]; children: ReactNode[]; empty: string }) => (
  children.length ? <div className="fin-scroll"><table className="crm-table"><thead><tr>{head.map((h) => <th key={h}>{h}</th>)}</tr></thead><tbody>{children}</tbody></table></div> : <div className="crm-empty">{empty}</div>
)

const Kpi = ({ title, value, note, gold }: { title: string; value: string; note?: string; gold?: boolean }) => (
  <div className={`crm-kpi ${gold ? 'gold' : ''}`}><small>{title}</small><b>{value}</b>{note && <small>{note}</small>}</div>
)

// ---------------- Overview ----------------
const Overview = ({ token, go }: { token: string; go: (page: FinancePage) => void }) => {
  const [period, setPeriod] = useState('month')
  const { data, error, loading, reload } = useLoad<Row>(token, `/overview?period=${period}`)
  const max = Math.max(1, ...(data?.trend ?? []).flatMap((t: Row) => [Number(t.revenue), Number(t.expense)]))
  return <>
    <div className="fin-filters">
      <select value={period} onChange={(e) => setPeriod(e.target.value)} aria-label="Period"><option value="month">This month</option><option value="quarter">This quarter</option><option value="year">This year</option></select>
      <button className="crm-btn ghost sm" onClick={reload}>Refresh</button>
      {data && <span className="fin-note">{data.from} to {data.to} · updated {when(data.generatedAt)}</span>}
    </div>
    <State loading={loading} error={error} data={data} retry={reload} />
    {data && <>
      {data.alerts.map((a: Row) => <div key={a.text} className={`fin-alert ${a.tone}`}><span>{a.text}</span><button className="crm-btn ghost sm" onClick={() => go(a.section)}>Open</button></div>)}
      <div className="fin-kpis">
        <Kpi gold title="Gross collections" value={rupees(data.kpis.grossCollections)} note={data.notes.grossCollections} />
        <Kpi title="Net collections" value={rupees(data.kpis.netCollections)} note="After refunds" />
        <Kpi title="Recognised revenue" value={rupees(data.kpis.recognisedRevenue)} note={data.notes.recognisedRevenue} />
        <Kpi title="Expenses paid" value={rupees(data.kpis.expenses)} note="Operating, payroll, commissions, vendors" />
        <Kpi gold title="Net profit / loss" value={rupees(data.kpis.netProfit)} />
        <Kpi title="Outstanding dues" value={rupees(data.kpis.outstandingDues)} />
        <Kpi title="Payroll payable" value={rupees(data.kpis.payrollPayable)} />
        <Kpi title="Commission payable" value={rupees(data.kpis.commissionPayable)} />
        <Kpi title="Refunds pending" value={rupees(data.kpis.refundsPending)} />
        <Kpi title="Bank reconciled" value={data.kpis.reconciledBank ? rupees(data.kpis.reconciledBank) : 'Not available'} note={data.notes.reconciledBank} />
      </div>
      <div className="crm-row">
        <div className="crm-card"><h2>Last 6 months</h2><div className="fin-bars">{data.trend.map((t: Row) => <div key={t.month}><div className="fin-bar"><span>{t.month}</span><span className="track"><i style={{ width: `${(Number(t.revenue) / max) * 100}%` }} /></span><span>{rupees(t.revenue)}</span></div><div className="fin-bar"><span /><span className="track"><i className="out" style={{ width: `${(Number(t.expense) / max) * 100}%` }} /></span><span>{rupees(t.expense)}</span></div></div>)}</div><p className="fin-note">Blue = money in (ex GST), gold = money out.</p></div>
        <div className="crm-card"><h2>Needs your action</h2>
          {data.approvals.length ? data.approvals.map((a: Row) => <p key={a.kind}><b>{a.n}</b> {a.kind.toLowerCase()}</p>) : <p className="fin-note">Nothing is waiting for approval.</p>}
          <h2 style={{ marginTop: 14 }}>Upcoming payables</h2>
          {data.upcoming.length ? data.upcoming.map((u: Row, i: number) => <p key={i}>{u.kind}: {u.label} · {rupees(u.amount)} · {day(u.due)}</p>) : <p className="fin-note">No payables due soon.</p>}
        </div>
      </div>
      <div className="crm-row">
        <div className="crm-card"><h2>Revenue by plan</h2>{data.revenueBreakdown.length ? data.revenueBreakdown.map((r: Row) => <p key={r.label}>{label(r.label)}: <b>{rupees(r.amount)}</b></p>) : <p className="fin-note">No revenue in this period.</p>}</div>
        <div className="crm-card"><h2>Expenses by type</h2>{data.expenseBreakdown.length ? data.expenseBreakdown.map((r: Row) => <p key={r.label}>{r.label}: <b>{rupees(r.amount)}</b></p>) : <p className="fin-note">No expenses paid in this period.</p>}</div>
      </div>
      <div className="crm-card"><h2>Collection status</h2>
        <Table head={['Status', 'Invoices', 'Balance']} empty="No invoices yet. Create one under Invoices & Tax.">{Object.entries<Row>(data.collection).map(([status, v]) => <tr key={status}><td><Chip value={status} /></td><td>{v.count}</td><td>{rupees(v.amount)}</td></tr>)}</Table></div>
      <div className="crm-card"><h2>Recent transactions</h2>
        <Table head={['Date', 'Party', 'Type', 'Amount', 'Status']} empty="No transactions yet.">{data.recent.map((t: Row) => <tr key={t.txn_id}><td>{when(t.occurred_at)}</td><td>{t.party}</td><td>{label(t.type)}</td><td>{t.direction === 'outflow' ? '−' : '+'}{rupees(t.amount)}</td><td><Chip value={t.status} /></td></tr>)}</Table></div>
    </>}
  </>
}

// ---------------- Transactions ----------------
const Transactions = ({ token }: { token: string }) => {
  const [f, setF] = useState({ q: '', type: '', status: '', from: '', to: '', page: 1 })
  const qs = new URLSearchParams(Object.entries(f).filter(([, v]) => v !== '' && v !== 1).map(([k, v]) => [k, String(v)])).toString()
  const { data, error, loading, reload } = useLoad<Row>(token, `/transactions?${qs}&page=${f.page}`)
  const set = (patch: Partial<typeof f>) => setF({ ...f, page: 1, ...patch })
  const [msg, setMsg] = useState('')
  return <>
    <div className="fin-filters">
      <input placeholder="Search name, reference, invoice" value={f.q} onChange={(e) => set({ q: e.target.value })} aria-label="Search" />
      <select value={f.type} onChange={(e) => set({ type: e.target.value })} aria-label="Type"><option value="">All types</option>{['customer_receipt', 'invoice_payment', 'refund', 'payroll', 'commission_payout', 'expense', 'vendor_payment'].map((t) => <option key={t} value={t}>{label(t)}</option>)}</select>
      <select value={f.status} onChange={(e) => set({ status: e.target.value })} aria-label="Status"><option value="">All statuses</option><option value="success">Success</option><option value="pending">Pending</option><option value="failed">Failed</option></select>
      <input type="date" value={f.from} onChange={(e) => set({ from: e.target.value })} aria-label="From" /><input type="date" value={f.to} onChange={(e) => set({ to: e.target.value })} aria-label="To" />
      <button className="crm-btn ghost sm" onClick={() => download(token, `/transactions/export?${qs}`, 'transactions.csv').catch((err) => setMsg(message(err)))}>Export CSV</button>
    </div>
    {msg && <p className="fin-error">{msg}</p>}
    <State loading={loading} error={error} data={data} retry={reload} />
    {data && <div className="crm-card">
      <p className="fin-note">{data.total} transactions · money in {rupees(data.inflow)} · money out {rupees(data.outflow)} (successful only)</p>
      <Table head={['Txn ID', 'Date', 'Party', 'Type', 'Amount', 'Method', 'Reference', 'Status']} empty="No transactions match these filters.">{data.transactions.map((t: Row) => <tr key={t.txn_id}><td>{t.txn_id}</td><td>{when(t.occurred_at)}</td><td>{t.party}<small>{t.source_ref}</small></td><td>{label(t.type)}</td><td>{t.direction === 'outflow' ? '−' : '+'}{rupees(t.amount)}</td><td>{t.method || '—'}</td><td>{t.reference || '—'}</td><td><Chip value={t.status} /></td></tr>)}</Table>
      <div className="crm-pages"><button className="crm-btn ghost sm" disabled={f.page <= 1} onClick={() => setF({ ...f, page: f.page - 1 })}>Previous</button>Page {f.page} of {Math.max(1, Math.ceil(data.total / data.pageSize))}<button className="crm-btn ghost sm" disabled={f.page * data.pageSize >= data.total} onClick={() => setF({ ...f, page: f.page + 1 })}>Next</button></div>
    </div>}
  </>
}

// ---------------- Invoices / Dues ----------------
const InvoiceDrawer = ({ token, id, onClose, onChange }: { token: string; id: string; onClose: () => void; onChange: () => void }) => {
  const { data, error, loading, reload } = useLoad<Row>(token, `/invoices/${id}`)
  const [dialog, setDialog] = useState<string | null>(null)
  const [reminder, setReminder] = useState<Row | null>(null)
  const [note, setNote] = useState('')
  const refresh = () => { reload(); onChange() }
  const inv = data?.invoice
  const openReminder = async (template = '') => { try { setReminder(await call<Row>(token, `/invoices/${id}/reminder-preview?template=${template}`)) ; setNote('') } catch (err) { setNote(message(err)) } }
  const send = async (channel: string) => {
    try { await call(token, `/invoices/${id}/reminders`, 'POST', { channel, template: reminder?.templateKey }); setNote(`Reminder sent by ${label(channel)}.`); setReminder(null); refresh() } catch (err) { setNote(message(err)) }
  }
  const payFields = [{ name: 'amount', label: 'Amount (₹)', type: 'number', required: true }, { name: 'method', label: 'Method', options: ['bank_transfer', 'upi', 'cash', 'cheque', 'gateway', 'card'], required: true }, { name: 'status', label: 'Status', options: ['success', 'pending', 'failed'], value: 'success', required: true }, { name: 'reference', label: 'Reference / UTR' }, { name: 'proofNote', label: 'Proof note', wide: true }]
  return <div className="fin-drawer-back" onClick={(e) => { if (e.target === e.currentTarget) onClose() }}><aside className="fin-drawer crm" aria-label="Invoice details">
    <div className="fin-row-actions" style={{ justifyContent: 'space-between' }}><h2 style={{ margin: 0 }}>{inv?.number ?? 'Invoice'}</h2><button className="crm-btn ghost sm" onClick={onClose}>Close</button></div>
    <State loading={loading} error={error} data={data} retry={reload} />
    {inv && <>
      <p><b>{inv.customer_name}</b> {inv.customer_email && `· ${inv.customer_email}`} {inv.customer_mobile && `· ${inv.customer_mobile}`}</p>
      <p><span className="fin-chip">{inv.bill_type === 'gst' ? `GST bill · ${Number(inv.gst_rate)}% · GST ${rupees(inv.tax_amount)}` : 'Non-GST bill'}</span> <Chip value={inv.status} /> Due {day(inv.due_date)}</p>
      <div className="fin-kpis"><Kpi title="Original invoice total" value={rupees(inv.total)} /><Kpi title="Paid (net of refunds)" value={rupees(inv.net_paid)} /><Kpi gold title="Outstanding balance" value={rupees(inv.balance)} /></div>
      <div className="fin-progress"><i style={{ width: `${Math.min(100, inv.paid_percent)}%` }} /></div>
      {inv.status === 'payment_pending' && <p className="fin-note">A payment is awaiting confirmation. It does not reduce the balance until it succeeds.</p>}
      {note && <p className={note.startsWith('Reminder sent') ? 'fin-ok' : 'fin-error'}>{note}</p>}
      <div className="fin-row-actions">
        <button className="crm-btn sm" onClick={() => setDialog('pay')}>Record payment</button>
        <button className="crm-btn ghost sm" onClick={() => viewBill(token, id)}>View / print bill</button>
        <button className="crm-btn ghost sm" onClick={() => openReminder()}>Send reminder</button>
        <button className="crm-btn ghost sm" onClick={() => setDialog('credit')}>Credit note</button>
        <button className="crm-btn ghost sm" onClick={() => setDialog('refund')}>Refund</button>
        <button className="crm-btn ghost sm" onClick={() => setDialog('extend')}>Extend due date</button>
        <button className="crm-btn ghost sm" onClick={() => setDialog('follow')}>Follow-up / hold</button>
      </div>
      <h3>Payments &amp; refunds</h3>
      <Table head={['When', 'Type', 'Amount', 'Method', 'Reference', 'Status', '']} empty="No payments yet.">{data.payments.map((p: Row) => <tr key={p.id}><td>{when(p.received_at)}</td><td>{label(p.kind)}</td><td>{rupees(p.allocated)}</td><td>{p.method}</td><td>{p.reference || p.proof_note || '—'}</td><td><Chip value={p.status} /></td><td>{p.status === 'pending' && <span className="fin-row-actions"><button className="crm-btn sm" onClick={() => call(token, `/invoices/${id}/payments/${p.id}/status`, 'POST', { status: 'success' }).then(refresh).catch((err) => setNote(message(err)))}>Confirm</button><button className="crm-btn ghost sm" onClick={() => call(token, `/invoices/${id}/payments/${p.id}/status`, 'POST', { status: 'failed' }).then(refresh).catch((err) => setNote(message(err)))}>Failed</button></span>}</td></tr>)}</Table>
      {data.adjustments.length > 0 && <><h3>Credit notes</h3>{data.adjustments.map((a: Row) => <p key={a.id}>{rupees(a.amount)} · {a.reason} · {when(a.created_at)}</p>)}</>}
      <h3>Reminder history</h3>
      <Table head={['When', 'Channel', 'Balance quoted', 'Status', 'Detail']} empty="No reminders sent.">{data.communications.map((c: Row) => <tr key={c.id}><td>{when(c.created_at)}</td><td>{label(c.channel)}</td><td>{rupees(c.balance_snapshot)}</td><td><Chip value={c.status} /></td><td>{c.detail}</td></tr>)}</Table>
    </>}
    {reminder && <Dialog title="Reminder preview" onClose={() => setReminder(null)}>
      <p className="fin-note">To {reminder.recipient.name}{reminder.recipient.email ? ` · ${reminder.recipient.email}` : ''}. Balance quoted: <b>{rupees(reminder.balance)}</b> (invoice total {rupees(reminder.invoice.total)}, paid {rupees(reminder.invoice.paid)}).</p>
      <label className="fin-form"><select value={reminder.templateKey} onChange={(e) => openReminder(e.target.value)} aria-label="Template">{reminder.templates.map((t: Row) => <option key={t.key} value={t.key}>{t.label}</option>)}</select></label>
      <div className="fin-msg">{reminder.message}</div>
      {!reminder.eligibility.ok && <p className="fin-error">{reminder.eligibility.reason}</p>}
      {note && <p className="fin-error">{note}</p>}
      <div className="fin-row-actions" style={{ marginTop: 10 }}>{Object.entries<Row>(reminder.channels).map(([key, ch]) => <button key={key} className="crm-btn sm" disabled={!ch.configured || !reminder.eligibility.ok} title={ch.note} onClick={() => send(key)}>{ch.configured ? `Send ${ch.label}` : `${ch.label}: not configured`}</button>)}</div>
      <p className="fin-note">The balance is re-checked on the server the moment you send. Nothing is marked sent unless the channel accepted it.</p>
    </Dialog>}
    {dialog === 'pay' && <FormDialog title="Record payment" fields={payFields} confirmText="Record payment" onClose={() => setDialog(null)} onDone={refresh}
      submit={(v) => call(token, `/invoices/${id}/payments`, 'POST', { ...v, idempotencyKey: crypto.randomUUID() })} />}
    {dialog === 'credit' && <FormDialog title="Credit note" fields={[{ name: 'amount', label: 'Amount (₹)', type: 'number', required: true }, { name: 'reason', label: 'Reason', required: true, wide: true }]} onClose={() => setDialog(null)} onDone={refresh} submit={(v) => call(token, `/invoices/${id}/adjustments`, 'POST', v)} />}
    {dialog === 'refund' && <FormDialog title="Request refund" fields={[{ name: 'amount', label: 'Refund amount (₹)', type: 'number', required: true }, { name: 'reason', label: 'Reason', required: true, wide: true }]} onClose={() => setDialog(null)} onDone={refresh} confirmText="Request refund" submit={(v) => call(token, `/invoices/${id}/refunds`, 'POST', v)} />}
    {dialog === 'extend' && <FormDialog title="Extend due date" fields={[{ name: 'dueDate', label: 'New due date', type: 'date', required: true }, { name: 'reason', label: 'Reason', required: true, wide: true }]} onClose={() => setDialog(null)} onDone={refresh} submit={(v) => call(token, `/invoices/${id}/extend-due`, 'POST', v)} />}
    {dialog === 'follow' && inv && <FormDialog title="Follow-up and hold" fields={[{ name: 'owner', label: 'Follow-up owner', value: inv.follow_up_owner ?? '' }, { name: 'nextFollowUp', label: 'Next follow-up', type: 'date', value: inv.next_follow_up ?? '' }, { name: 'hold', label: 'Hold (stops reminders)', options: ['', 'disputed', 'on_hold', 'written_off', 'closed'], value: inv.hold ?? '' }]} onClose={() => setDialog(null)} onDone={refresh} submit={(v) => call(token, `/invoices/${id}/follow-up`, 'POST', { ...v, optedOut: inv.reminders_opted_out })} />}
  </aside></div>
}

const Invoices = ({ token, dues }: { token: string; dues: boolean }) => {
  const [q, setQ] = useState('')
  const [status, setStatus] = useState('')
  const [open, setOpen] = useState<string | null>(null)
  const [creating, setCreating] = useState(false)
  const [picked, setPicked] = useState<string[]>([])
  const [bulk, setBulk] = useState('')
  const { data, error, loading, reload } = useLoad<Row>(token, `/invoices?${new URLSearchParams({ q, status, ...(dues ? { dues: '1' } : {}) })}`)
  const sendBulk = async () => {
    if (!picked.length || !window.confirm(`Send an in-app reminder to ${picked.length} customer(s)? Each balance is re-checked first.`)) return
    try { const r = await call<Row>(token, '/reminders/bulk', 'POST', { invoiceIds: picked, channel: 'in_app' }); setBulk(`${r.results.filter((x: Row) => x.ok).length} sent. ${r.results.filter((x: Row) => !x.ok).map((x: Row) => x.message).join(' | ')}`); setPicked([]); reload() } catch (err) { setBulk(message(err)) }
  }
  return <>
    <div className="fin-filters">
      <input placeholder="Search invoice, customer, email, mobile" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search" />
      <select value={status} onChange={(e) => setStatus(e.target.value)} aria-label="Status"><option value="">All statuses</option>{['unpaid', 'partially_paid', 'overdue', 'payment_pending', 'payment_failed', 'paid', 'refund_pending', 'partially_refunded', 'refunded', 'disputed', 'on_hold', 'written_off', 'closed'].map((s) => <option key={s} value={s}>{label(s)}</option>)}</select>
      {!dues && <button className="crm-btn sm" onClick={() => setCreating(true)}>New invoice</button>}
      {dues && <button className="crm-btn ghost sm" disabled={!picked.length} onClick={sendBulk}>Remind selected ({picked.length})</button>}
    </div>
    {bulk && <p className="fin-note">{bulk}</p>}
    <State loading={loading} error={error} data={data} retry={reload} />
    {data && <>
      <div className="fin-kpis"><Kpi title={dues ? 'Total outstanding' : 'Invoices shown'} value={dues ? rupees(data.summary.outstanding) : String(data.summary.count)} />{Object.entries<string>(data.summary.ageing).map(([bucket, amount]) => <Kpi key={bucket} title={bucket === 'current' ? 'Not yet due' : `${bucket} days overdue`} value={rupees(amount)} />)}</div>
      <div className="crm-card"><Table head={dues ? ['', 'Invoice', 'Customer', 'Due', 'Total', 'Balance', 'Status'] : ['Invoice', 'Customer', 'Due', 'Total', 'Balance', 'Status']} empty={dues ? 'No outstanding dues. 🎉' : 'No invoices yet. Use “New invoice” to create one.'}>
        {data.invoices.map((i: Row) => <tr key={i.id}>
          {dues && <td><input type="checkbox" aria-label={`Select ${i.number}`} checked={picked.includes(i.id)} onChange={(e) => setPicked(e.target.checked ? [...picked, i.id] : picked.filter((p) => p !== i.id))} /></td>}
          <td><button className="crm-open" onClick={() => setOpen(i.id)}>{i.number}</button></td><td>{i.customer_name}<small>{i.customer_email || i.customer_mobile || ''}</small></td><td>{day(i.due_date)}</td><td>{rupees(i.total)}</td><td><b>{rupees(i.balance)}</b></td><td><Chip value={i.status} /></td></tr>)}
      </Table></div>
    </>}
    {open && <InvoiceDrawer token={token} id={open} onClose={() => setOpen(null)} onChange={reload} />}
    {creating && <FormDialog title="New invoice" token={token} confirmText="Create invoice" onClose={() => setCreating(false)} onDone={reload}
      fields={[{ name: 'customerName', label: 'Customer name', type: 'customer', required: true, wide: true }, { name: 'customerEmail', label: 'Customer email (links their ScoreNow account)', type: 'email' }, { name: 'customerMobile', label: 'Mobile' }, { name: 'billType', label: 'Bill type', options: [{ value: 'non_gst', label: 'Non-GST bill' }, { value: 'gst', label: 'GST bill (tax invoice)' }], value: 'non_gst', required: true }, { name: 'gstRate', label: 'GST rate % (GST bills)', options: [{ value: '18', label: '18%' }, { value: '12', label: '12%' }, { value: '5', label: '5%' }, { value: '28', label: '28%' }, { value: '0', label: '0%' }], value: '18' }, { name: 'supplyType', label: 'Supply', options: [{ value: 'intra', label: 'Same state (CGST + SGST)' }, { value: 'inter', label: 'Other state (IGST)' }], value: 'intra' }, { name: 'customerGstin', label: 'Customer GSTIN (optional)' }, { name: 'total', label: 'Amount (₹) — before GST for GST bills', type: 'number', required: true }, { name: 'dueDate', label: 'Due date', type: 'date', required: true }, { name: 'description', label: 'Description', wide: true }, { name: 'paymentTerms', label: 'Payment terms' }, { name: 'followUpOwner', label: 'Follow-up owner' }]}
      submit={(v) => call(token, '/invoices', 'POST', v)} />}
  </>
}

// ---------------- Customer ledger ----------------
const Customers = ({ token }: { token: string }) => {
  const [q, setQ] = useState('')
  const [open, setOpen] = useState<string | null>(null)
  const [adding, setAdding] = useState(false)
  const { data, error, loading, reload } = useLoad<Row>(token, `/customers?q=${encodeURIComponent(q)}`)
  return <>
    <div className="fin-filters"><input placeholder="Search customer, email or mobile" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search" /><button className="crm-btn sm" onClick={() => setAdding(true)}>Add record</button></div>
    <State loading={loading} error={error} data={data} retry={reload} />
    {data && <>
      <div className="fin-kpis"><Kpi title="Customers" value={String(data.customers.length)} /><Kpi title="Total billed" value={rupees(data.totals.billed)} /><Kpi title="Total received" value={rupees(data.totals.paid)} /><Kpi gold title="Total pending" value={rupees(data.totals.pending)} /></div>
      <div className="crm-card"><Table head={['Customer', 'Invoices', 'Billed', 'Received', 'Pending', 'Last payment']} empty="No records yet. Use “Add record” to log what a customer owes or has paid.">{data.customers.map((c: Row) => <tr key={c.key}><td><button className="crm-open" onClick={() => setOpen(c.key)}>{c.name}</button><small>{c.email || c.mobile || ''}</small></td><td>{c.invoices}</td><td>{rupees(c.billed)}</td><td>{rupees(c.paid)}</td><td><b className={Number(c.pending) > 0 ? 'crm-due' : ''}>{rupees(c.pending)}</b></td><td>{day(c.last_payment_at)}</td></tr>)}</Table></div>
    </>}
    {open && data && <div className="fin-drawer-back" onClick={(e) => { if (e.target === e.currentTarget) setOpen(null) }}><aside className="fin-drawer crm">
      {(() => { const c = data.customers.find((x: Row) => x.key === open); return c ? <>
        <div className="fin-row-actions" style={{ justifyContent: 'space-between' }}><h2 style={{ margin: 0 }}>{c.name}</h2><button className="crm-btn ghost sm" onClick={() => setOpen(null)}>Close</button></div>
        <p className="fin-note">{c.email || ''} {c.mobile || ''}</p>
        <div className="fin-kpis"><Kpi title="Billed" value={rupees(c.billed)} /><Kpi title="Received" value={rupees(c.paid)} /><Kpi gold title="Pending" value={rupees(c.pending)} /></div>
        <Table head={['Invoice', 'Due', 'Billed', 'Received', 'Pending', 'Status']} empty="">{c.items.map((i: Row) => <tr key={i.id}><td>{i.number}<small>{i.description}</small></td><td>{day(i.due_date)}</td><td>{rupees(i.total)}</td><td>{rupees(i.net_paid)}</td><td>{rupees(i.balance)}</td><td><Chip value={i.status} /></td></tr>)}</Table>
        <p className="fin-note">To record another payment or send a reminder, open the invoice under Invoices &amp; Tax or Outstanding Dues.</p>
      </> : null })()}
    </aside></div>}
    {adding && <FormDialog title="Add record" token={token} confirmText="Save record" onClose={() => setAdding(false)} onDone={reload}
      fields={[{ name: 'customerName', label: 'Customer name', type: 'customer', required: true, wide: true }, { name: 'customerEmail', label: 'Email', type: 'email' }, { name: 'customerMobile', label: 'Mobile' }, { name: 'billType', label: 'Bill type', options: [{ value: 'non_gst', label: 'Non-GST bill' }, { value: 'gst', label: 'GST bill (tax invoice)' }], value: 'non_gst', required: true }, { name: 'gstRate', label: 'GST rate % (GST bills)', options: [{ value: '18', label: '18%' }, { value: '12', label: '12%' }, { value: '5', label: '5%' }, { value: '28', label: '28%' }, { value: '0', label: '0%' }], value: '18' }, { name: 'supplyType', label: 'Supply', options: [{ value: 'intra', label: 'Same state (CGST + SGST)' }, { value: 'inter', label: 'Other state (IGST)' }], value: 'intra' }, { name: 'customerGstin', label: 'Customer GSTIN (optional)' }, { name: 'total', label: 'Amount (₹) — before GST for GST bills', type: 'number', required: true }, { name: 'paidNow', label: 'Amount received so far (₹)', type: 'number' }, { name: 'method', label: 'Received by', options: ['upi', 'bank_transfer', 'cash', 'cheque', 'card'] }, { name: 'reference', label: 'Reference / UTR' }, { name: 'dueDate', label: 'Pay-by date', type: 'date', required: true }, { name: 'description', label: 'What is it for?', wide: true }]}
      submit={(v) => call(token, '/invoices', 'POST', { ...v, idempotencyKey: crypto.randomUUID() })} />}
  </>
}

// ---------------- Read-only: payroll, commissions ----------------
const Payroll = ({ token }: { token: string }) => {
  const [month, setMonth] = useState('')
  const { data, error, loading, reload } = useLoad<Row>(token, `/payroll${month ? `?month=${month}` : ''}`)
  return <>
    <State loading={loading} error={error} data={data} retry={reload} />
    {data && <>
      <div className="fin-filters"><select value={month || data.month} onChange={(e) => setMonth(e.target.value)} aria-label="Month">{[...new Set([data.month, ...data.months])].map((m: string) => <option key={m}>{m}</option>)}</select></div>
      <div className="fin-kpis"><Kpi gold title="Payable (draft)" value={rupees(data.totals.payable)} /><Kpi title="Paid" value={rupees(data.totals.paid)} /></div>
      <p className="fin-note">Payroll is prepared, edited and marked paid in People &amp; HR. Salary figures here are whole rupees as entered there; statutory deductions are not calculated by this page.</p>
      <div className="crm-card"><Table head={['Employee', 'Salary', 'Earned', 'LOP', 'Bonus', 'Net', 'Status']} empty="No payroll for this month yet.">{data.rows.map((r: Row) => <tr key={r.email}><td>{r.name}<small>{r.email}</small></td><td>{rupees(r.salary)}</td><td>{rupees(r.earned)}</td><td>−{rupees(r.lop_amount)}</td><td>{rupees(r.bonus)}</td><td><b>{rupees(r.net)}</b></td><td><Chip value={r.status === 'paid' ? 'paid' : 'pending'} /></td></tr>)}</Table></div>
    </>}
  </>
}

const Commissions = ({ token }: { token: string }) => {
  const { data, error, loading, reload } = useLoad<Row>(token, '/commissions')
  return <>
    <State loading={loading} error={error} data={data} retry={reload} />
    {data && <>
      <div className="fin-kpis"><Kpi gold title="Payable (pending)" value={rupees(data.totals.pending)} /><Kpi title="Paid" value={rupees(data.totals.paid)} /></div>
      <p className="fin-note">Commissions are created when partner cases close or are added manually, and are marked paid in Partners &amp; agents. Commission rules (percent, caps, thresholds) are not configurable yet.</p>
      <div className="crm-card"><Table head={['Payee', 'Role', 'Amount', 'Source', 'Created', 'Status']} empty="No commissions yet.">{data.commissions.map((c: Row) => <tr key={c.id}><td>{c.payee_name}<small>{c.payee_email}</small></td><td>{c.payee_role ? label(c.payee_role) : 'Partner'}</td><td>{rupees(c.amount)}</td><td>{label(c.source)}</td><td>{day(c.created_at)}</td><td><Chip value={c.status} /></td></tr>)}</Table></div>
    </>}
  </>
}

// ---------------- Expenses ----------------
const Expenses = ({ token }: { token: string }) => {
  const [status, setStatus] = useState('')
  const [dialog, setDialog] = useState<{ kind: string; id?: string } | null>(null)
  const [err, setErr] = useState('')
  const { data, error, loading, reload } = useLoad<Row>(token, `/expenses?status=${status}`)
  const act = (id: string, action: string, extra: Row = {}) => call(token, `/expenses/${id}/${action}`, 'POST', extra).then(() => { setErr(''); reload() }).catch((e) => setErr(message(e)))
  return <>
    <div className="fin-filters"><select value={status} onChange={(e) => setStatus(e.target.value)} aria-label="Status"><option value="">All</option>{['submitted', 'verified', 'awaiting_second_approval', 'approved', 'paid', 'rejected'].map((s) => <option key={s} value={s}>{label(s)}</option>)}</select><button className="crm-btn sm" onClick={() => setDialog({ kind: 'new' })}>New expense</button></div>
    {err && <p className="fin-error" role="alert">{err}</p>}
    <State loading={loading} error={error} data={data} retry={reload} />
    {data && <div className="crm-card"><p className="fin-note">Expenses above {rupees(data.secondApprovalLimit)} need a second approval from a different admin.</p>
      <Table head={['Date', 'Description', 'Category', 'Amount', 'Requester', 'Status', 'Actions']} empty="No expenses yet.">{data.expenses.map((x: Row) => <tr key={x.id}><td>{day(x.incurred_on)}</td><td>{x.description}<small>{x.payee}{x.rejected_reason ? ` · Rejected: ${x.rejected_reason}` : ''}</small></td><td>{x.category}</td><td>{rupees(x.amount)}</td><td>{x.requester_email}</td><td><Chip value={x.status} /></td><td><div className="fin-row-actions">
        {x.status === 'submitted' && <button className="crm-btn sm" onClick={() => act(x.id, 'verify')}>Verify</button>}
        {['verified', 'awaiting_second_approval'].includes(x.status) && <button className="crm-btn sm" onClick={() => window.confirm(`Approve ${rupees(x.amount)} to ${x.payee}?`) && act(x.id, 'approve')}>Approve</button>}
        {x.status === 'approved' && <button className="crm-btn sm" onClick={() => setDialog({ kind: 'pay', id: x.id })}>Mark paid</button>}
        {['submitted', 'verified', 'awaiting_second_approval'].includes(x.status) && <button className="crm-btn ghost sm" onClick={() => setDialog({ kind: 'reject', id: x.id })}>Reject</button>}
      </div></td></tr>)}</Table></div>}
    {dialog?.kind === 'new' && data && <FormDialog title="New expense" confirmText="Submit" onClose={() => setDialog(null)} onDone={reload} fields={[{ name: 'category', label: 'Category', options: data.categories, required: true }, { name: 'payee', label: 'Payee', required: true }, { name: 'amount', label: 'Amount (₹)', type: 'number', required: true }, { name: 'taxAmount', label: 'Of which tax (₹)', type: 'number' }, { name: 'incurredOn', label: 'Date', type: 'date' }, { name: 'department', label: 'Department' }, { name: 'requesterEmail', label: 'Requested by (email)' }, { name: 'description', label: 'Description', required: true, wide: true }, { name: 'attachmentNote', label: 'Bill / receipt reference', wide: true }]} submit={(v) => call(token, '/expenses', 'POST', v)} />}
    {dialog?.kind === 'pay' && <FormDialog title="Confirm payment" confirmText="Mark paid" onClose={() => setDialog(null)} onDone={reload} fields={[{ name: 'method', label: 'Method', options: ['bank_transfer', 'upi', 'cash', 'cheque', 'card'], required: true }, { name: 'reference', label: 'Bank / UTR reference', required: true }]} submit={(v) => call(token, `/expenses/${dialog.id}/pay`, 'POST', v)} />}
    {dialog?.kind === 'reject' && <FormDialog title="Reject expense" confirmText="Reject" onClose={() => setDialog(null)} onDone={reload} fields={[{ name: 'reason', label: 'Reason', required: true, wide: true }]} submit={(v) => call(token, `/expenses/${dialog.id}/reject`, 'POST', v)} />}
  </>
}

// ---------------- Vendors ----------------
const Vendors = ({ token }: { token: string }) => {
  const [dialog, setDialog] = useState<{ kind: string; id?: string } | null>(null)
  const [err, setErr] = useState('')
  const { data, error, loading, reload } = useLoad<Row>(token, '/vendors')
  const act = (id: string, action: string, extra: Row = {}) => call(token, `/vendor-bills/${id}/${action}`, 'POST', extra).then(() => { setErr(''); reload() }).catch((e) => setErr(message(e)))
  return <>
    <div className="fin-filters"><button className="crm-btn sm" onClick={() => setDialog({ kind: 'vendor' })}>Add vendor</button><button className="crm-btn ghost sm" onClick={() => setDialog({ kind: 'bill' })}>Add bill</button></div>
    {err && <p className="fin-error" role="alert">{err}</p>}
    <State loading={loading} error={error} data={data} retry={reload} />
    {data && <>
      <div className="fin-kpis">{Object.entries<string>(data.ageing).map(([b, a]) => <Kpi key={b} title={b === 'current' ? 'Not yet due' : `${b} days overdue`} value={rupees(a)} />)}</div>
      <div className="crm-card"><h2>Bills</h2><Table head={['Vendor', 'Bill', 'Amount', 'Due', 'Status', 'Actions']} empty="No vendor bills yet.">{data.bills.map((b: Row) => <tr key={b.id}><td>{b.vendor}</td><td>{b.bill_number}{b.recurring && <small>Repeats {b.recurring}</small>}</td><td>{rupees(b.amount)}</td><td>{day(b.due_date)}</td><td><Chip value={b.status} /></td><td><div className="fin-row-actions">
        {b.status === 'submitted' && <><button className="crm-btn sm" onClick={() => window.confirm(`Approve ${rupees(b.amount)} to ${b.vendor}?`) && act(b.id, 'approve')}>Approve</button><button className="crm-btn ghost sm" onClick={() => act(b.id, 'reject')}>Reject</button></>}
        {b.status === 'approved' && <button className="crm-btn sm" onClick={() => setDialog({ kind: 'pay', id: b.id })}>Mark paid</button>}</div></td></tr>)}</Table></div>
      <div className="crm-card"><h2>Vendors</h2><Table head={['Vendor', 'Contact', 'Tax ID', 'Bank', 'Terms']} empty="No vendors yet.">{data.vendors.map((v: Row) => <tr key={v.id}><td>{v.name}</td><td>{v.contact_email || v.contact_phone || '—'}</td><td>{v.tax_id || '—'}</td><td>{v.bank_account_last4 ? `••••${v.bank_account_last4} ${v.bank_ifsc ?? ''}` : '—'}</td><td>{v.payment_terms_days} days</td></tr>)}</Table></div>
    </>}
    {dialog?.kind === 'vendor' && <FormDialog title="Add vendor" confirmText="Add" onClose={() => setDialog(null)} onDone={reload} fields={[{ name: 'name', label: 'Vendor name', required: true }, { name: 'contactEmail', label: 'Email', type: 'email' }, { name: 'contactPhone', label: 'Phone' }, { name: 'taxId', label: 'GSTIN / PAN' }, { name: 'bankAccountLast4', label: 'Bank account (last 4 digits only)' }, { name: 'bankIfsc', label: 'IFSC' }, { name: 'paymentTermsDays', label: 'Payment terms (days)', type: 'number', value: '30' }]} submit={(v) => call(token, '/vendors', 'POST', v)} />}
    {dialog?.kind === 'bill' && data && <FormDialog title="Add vendor bill" confirmText="Add bill" onClose={() => setDialog(null)} onDone={reload} fields={[{ name: 'vendorId', label: 'Vendor', options: data.vendors.map((v: Row) => ({ value: v.id, label: v.name })), required: true }, { name: 'billNumber', label: 'Bill number', required: true }, { name: 'amount', label: 'Amount (₹)', type: 'number', required: true }, { name: 'dueDate', label: 'Due date', type: 'date', required: true }, { name: 'category', label: 'Category', options: data.categories }, { name: 'recurring', label: 'Repeats', options: ['', 'monthly', 'quarterly', 'yearly'] }]} submit={(v) => call(token, '/vendor-bills', 'POST', v)} />}
    {dialog?.kind === 'pay' && <FormDialog title="Confirm payment" confirmText="Mark paid" onClose={() => setDialog(null)} onDone={reload} fields={[{ name: 'reference', label: 'Bank / UTR reference', required: true }]} submit={(v) => call(token, `/vendor-bills/${dialog.id}/pay`, 'POST', v)} />}
  </>
}

// ---------------- Reconciliation ----------------
const Reconciliation = ({ token }: { token: string }) => {
  const { data, error, loading, reload } = useLoad<Row>(token, '/reconciliation')
  const [dialog, setDialog] = useState<Row | null>(null)
  return <>
    <State loading={loading} error={error} data={data} retry={reload} />
    {data && <>
      <div className="fin-kpis">{Object.entries<number>(data.summary).map(([k, v]) => <Kpi key={k} title={label(k)} value={String(v)} />)}</div>
      <p className="fin-note">{data.bankImport.note}</p>
      <div className="crm-card"><Table head={['Paid', 'Customer', 'Gateway ref', 'Expected', 'Bank', 'State', '']} empty="No paid gateway payments yet.">{data.items.map((i: Row) => <tr key={i.id}><td>{when(i.paid_at)}</td><td>{i.customer}</td><td>{i.gateway_payment_id || '—'}</td><td>{rupees(i.expected)}</td><td>{i.bank_reference ? `${i.bank_reference} · ${rupees(i.bank_amount)}` : '—'}</td><td><Chip value={i.state} /></td><td>{i.match_id ? <button className="crm-btn ghost sm" onClick={() => setDialog({ kind: 'unmatch', id: i.match_id })}>Un-match</button> : <button className="crm-btn sm" onClick={() => setDialog({ kind: 'match', item: i })}>Match</button>}</td></tr>)}</Table></div>
    </>}
    {dialog?.kind === 'match' && <FormDialog title="Match bank credit" confirmText="Match" onClose={() => setDialog(null)} onDone={reload} fields={[{ name: 'bankReference', label: 'Bank reference', required: true }, { name: 'bankAmount', label: 'Amount credited (₹)', type: 'number', value: dialog.item.expected, required: true }, { name: 'bankDate', label: 'Credit date', type: 'date', required: true }]} submit={(v) => call(token, '/reconciliation/match', 'POST', { ...v, paymentId: dialog.item.id })} />}
    {dialog?.kind === 'unmatch' && <FormDialog title="Un-match" confirmText="Un-match" onClose={() => setDialog(null)} onDone={reload} fields={[{ name: 'reason', label: 'Reason', required: true, wide: true }]} submit={(v) => call(token, `/reconciliation/${dialog.id}/unmatch`, 'POST', v)} />}
  </>
}

// ---------------- Reports ----------------
const REPORTS: [string, string][] = [['revenue', 'Revenue'], ['pnl', 'Profit & loss'], ['cashflow', 'Cash flow'], ['expenses', 'Expenses'], ['ageing', 'Receivable ageing'], ['refunds', 'Refunds'], ['commissions', 'Commissions'], ['payroll', 'Payroll'], ['tax', 'Tax summary'], ['gateway', 'Gateway settlement'], ['budget', 'Budget vs actual']]
const Reports = ({ token }: { token: string }) => {
  const now = new Date()
  const [kind, setKind] = useState('revenue')
  const [from, setFrom] = useState(new Date(now.getFullYear(), now.getMonth(), 1).toLocaleDateString('en-CA'))
  const [to, setTo] = useState(now.toLocaleDateString('en-CA'))
  const [msg, setMsg] = useState('')
  const { data, error, loading, reload } = useLoad<Row>(token, `/reports/${kind}?from=${from}&to=${to}`)
  const cols = data?.rows?.[0] ? Object.keys(data.rows[0]) : []
  return <>
    <div className="fin-tabs">{REPORTS.map(([k, l]) => <button key={k} className={kind === k ? 'on' : ''} onClick={() => setKind(k)}>{l}</button>)}</div>
    <div className="fin-filters"><input type="date" value={from} onChange={(e) => setFrom(e.target.value)} aria-label="From" /><input type="date" value={to} onChange={(e) => setTo(e.target.value)} aria-label="To" />
      <button className="crm-btn ghost sm" onClick={() => download(token, `/reports/${kind}?from=${from}&to=${to}&format=csv`, `${kind}-${from}-${to}.csv`).then(() => setMsg('Exported and logged.')).catch((e) => setMsg(message(e)))}>Export CSV</button></div>
    {msg && <p className="fin-note">{msg}</p>}
    <State loading={loading} error={error} data={data} retry={reload} />
    {data && <div className="crm-card"><Table head={cols.map(label)} empty="No data for this period.">{data.rows.map((r: Row, i: number) => <tr key={i}>{cols.map((c) => <td key={c}>{r[c] === null ? '—' : String(r[c])}</td>)}</tr>)}</Table></div>}
  </>
}

// ---------------- Budgets ----------------
const Budgets = ({ token }: { token: string }) => {
  const [period, setPeriod] = useState(new Date().toLocaleDateString('en-CA').slice(0, 7))
  const [edit, setEdit] = useState<Row | null>(null)
  const { data, error, loading, reload } = useLoad<Row>(token, `/budgets?period=${period}`)
  return <>
    <div className="fin-filters"><input type="month" value={period} onChange={(e) => e.target.value && setPeriod(e.target.value)} aria-label="Month" /></div>
    <State loading={loading} error={error} data={data} retry={reload} />
    {data && <div className="crm-card"><p className="fin-note">Used = paid + committed (verified/approved) expenses. Payroll, commissions and vendor bills are tracked outside these categories.</p>
      <Table head={['Category', 'Budget', 'Spent', 'Committed', 'Remaining', 'Used', '']} empty="">{data.rows.map((r: Row) => <tr key={r.category}><td>{r.category}</td><td>{rupees(r.budget)}</td><td>{rupees(r.actual)}</td><td>{rupees(r.committed)}</td><td>{rupees(r.remaining)}</td><td>{r.usedPercent === null ? '—' : <span className={`fin-chip ${r.usedPercent > 100 ? 'bad' : r.usedPercent >= r.warnPercent ? 'warn' : 'ok'}`}>{r.usedPercent}%</span>}</td><td><button className="crm-btn ghost sm" onClick={() => setEdit(r)}>Set</button></td></tr>)}</Table></div>}
    {edit && <FormDialog title={`Budget · ${edit.category}`} confirmText="Save" onClose={() => setEdit(null)} onDone={reload} fields={[{ name: 'amount', label: 'Budget (₹)', type: 'number', value: edit.budget, required: true }, { name: 'warnPercent', label: 'Warn at (% used)', type: 'number', value: String(edit.warnPercent) }]} submit={(v) => call(token, '/budgets', 'PUT', { ...v, category: edit.category, period })} />}
  </>
}

// ---------------- Settings ----------------
const SettingsPage = ({ token }: { token: string }) => {
  const { data, error, loading, reload } = useLoad<Row>(token, '/settings')
  const [msg, setMsg] = useState('')
  const [busy, setBusy] = useState(false)
  const save = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault(); setBusy(true); setMsg('')
    try { await call(token, '/settings', 'PUT', Object.fromEntries(new FormData(event.currentTarget).entries())); setMsg('Saved.'); reload() } catch (err) { setMsg(message(err)) } finally { setBusy(false) }
  }
  const s = data?.settings
  return <>
    <State loading={loading} error={error} data={data} retry={reload} />
    {data && <>
      <div className="crm-card"><h2>Reminder channels</h2>
        <Table head={['Channel', 'Status', 'Note']} empty="">{Object.values<Row>(data.channels).map((c) => <tr key={c.label}><td>{c.label}</td><td><span className={`fin-chip ${c.configured ? 'ok' : 'warn'}`}>{c.configured ? 'Connected' : 'Not configured'}</span></td><td>{c.note}</td></tr>)}</Table></div>
      <form className="crm-card fin-form" onSubmit={save} key={JSON.stringify(s)}>
        <label>Quiet period between reminders (hours)<input name="reminder_quiet_hours" defaultValue={s.reminder_quiet_hours} inputMode="numeric" /></label>
        <label>Reminder cadence (days after due date)<input name="reminder_cadence_days" defaultValue={s.reminder_cadence_days} /></label>
        <label>Second approval above (₹)<input name="second_approval_limit" defaultValue={s.second_approval_limit} /></label>
        <label>Approval mode<select name="separation_of_duties" defaultValue={s.separation_of_duties}><option value="standard">Standard (requester cannot approve own request)</option><option value="strict">Strict (creator, approver and payer must differ)</option></select></label>
        <label>Invoice prefix<input name="invoice_prefix" defaultValue={s.invoice_prefix} /></label>
        <label>Financial year starts in month (1–12)<input name="financial_year_start_month" defaultValue={s.financial_year_start_month} inputMode="numeric" /></label>
        <label>Business name on bills<input name="business_name" defaultValue={s.business_name} /></label>
        <label>Business GSTIN<input name="business_gstin" defaultValue={s.business_gstin} /></label>
        <label className="wide">Business address on bills<input name="business_address" defaultValue={s.business_address} /></label>
        <label className="wide">Public website address for payment links (https://…)<input name="public_base_url" defaultValue={s.public_base_url} placeholder="https://www.example.com" /></label>
        {msg && <p className={`wide ${msg === 'Saved.' ? 'fin-ok' : 'fin-error'}`} role="status">{msg}</p>}
        <div className="wide"><button className="crm-btn" disabled={busy}>{busy ? 'Saving…' : 'Save settings'}</button></div>
        <p className="fin-note wide">Strict mode needs more than one admin. With a single Super Admin, keep Standard.</p>
      </form>
    </>}
  </>
}

export function FinanceModule({ token, page, go }: { token: string; page: FinancePage; go: (page: FinancePage) => void }) {
  const [title, subtitle] = TITLES[page]
  return (
    <div className="crm fin">
      <div className="crm-top"><div><span className="crm-kicker">FINANCE</span><h1>{title}</h1><p>{subtitle}</p></div></div>
      {page === 'finOverview' && <Overview token={token} go={go} />}
      {page === 'finCustomers' && <Customers token={token} />}
      {page === 'finTransactions' && <Transactions token={token} />}
      {page === 'finDues' && <Invoices token={token} dues />}
      {page === 'finInvoices' && <Invoices token={token} dues={false} />}
      {page === 'finPayroll' && <Payroll token={token} />}
      {page === 'finCommissions' && <Commissions token={token} />}
      {page === 'finExpenses' && <Expenses token={token} />}
      {page === 'finVendors' && <Vendors token={token} />}
      {page === 'finReconciliation' && <Reconciliation token={token} />}
      {page === 'finReports' && <Reports token={token} />}
      {page === 'finBudgets' && <Budgets token={token} />}
      {page === 'finSettings' && <SettingsPage token={token} />}
    </div>
  )
}
