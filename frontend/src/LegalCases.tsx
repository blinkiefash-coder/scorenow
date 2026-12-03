import { useEffect, useState, type FormEvent } from 'react'
import { ArrowLeft, Download, FileCheck2, Plus, Search, Upload } from 'lucide-react'
import { apiUrl } from './siteContent'

const STATUSES = [
  'New Case', 'Document Verification', 'Legal Review', 'Drafting in Progress', 'Ready for Approval',
  'Complaint Submitted', 'Awaiting Response', 'Reply Received', 'Reply Under Review',
  'Reminder / Escalation', 'Resolution Received', 'Customer Confirmation', 'Closed',
] as const
const CATEGORIES = [
  'Incorrect ownership', 'Incorrect balance', 'Overdue amount', 'DPD / payment history',
  'Account status', 'Duplicate account', 'Incorrect date', 'Wrong account type',
  'Settled / written-off status', 'Closed account still showing active', 'Unauthorised enquiry',
] as const
const PRIORITIES = ['High', 'Medium', 'Low'] as const
const ESCALATIONS = ['None', 'Grievance Officer', 'RBI CMS'] as const
const DOCUMENT_TYPES = [
  'Identity & KYC', 'Customer authorisation letter', 'Credit report',
  'Loan / card statement or agreement', 'Complaint copy and acknowledgement',
  'Bank reply', 'RBI CMS acknowledgement', 'Resolution evidence', 'Other',
] as const
const DEPARTMENTS = ['Customer Support', 'Accounts & Billing', 'Compliance', 'Operations'] as const

type CaseInput = {
  clientName: string
  institution: string
  category: typeof CATEGORIES[number]
  status: typeof STATUSES[number]
  escalation: typeof ESCALATIONS[number]
  rbi: boolean
  priority: typeof PRIORITIES[number]
  assignedTo: string
  openedOn: string
  dueOn: string
  department: string
  notes: string
}
type LegalCase = CaseInput & { id: string; createdAt: string; updatedAt: string }
type LegalDocument = { id: string; type: string; fileName: string; mimeType: string; size: number; uploadedBy: string; createdAt: string }
type CaseDetail = { case: LegalCase; documents: LegalDocument[] }

const today = () => new Date().toISOString().slice(0, 10)
const newCase = (): CaseInput => ({
  clientName: '', institution: '', category: CATEGORIES[0], status: STATUSES[0], escalation: ESCALATIONS[0],
  rbi: false, priority: 'Medium', assignedTo: '', openedOn: today(), dueOn: today(), department: '', notes: '',
})
const formatDate = (value: string) => value ? new Date(`${value.slice(0, 10)}T00:00:00`).toLocaleDateString('en-IN') : '—'
const formatSize = (value: number) => value < 1024 * 1024 ? `${Math.max(1, Math.round(value / 1024))} KB` : `${(value / 1024 / 1024).toFixed(1)} MB`

async function requestJson<T>(token: string, path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`${apiUrl}${path}`, {
    ...init,
    headers: { Authorization: `Bearer ${token}`, ...(init?.headers ?? {}) },
  })
  const result = await response.json() as T & { message?: string }
  if (!response.ok) throw new Error(result.message || 'Unable to complete this legal case request.')
  return result
}

function CaseFields({ value, onChange }: { value: CaseInput; onChange: (value: CaseInput) => void }) {
  const update = <K extends keyof CaseInput>(key: K, next: CaseInput[K]) => onChange({ ...value, [key]: next })
  return (
    <div className="legal-case-form">
      <label>Client name<input value={value.clientName} maxLength={120} required onChange={(event) => update('clientName', event.target.value)} /></label>
      <label>Bank / institution<input value={value.institution} maxLength={120} required onChange={(event) => update('institution', event.target.value)} /></label>
      <label>Issue category<select value={value.category} onChange={(event) => update('category', event.target.value as CaseInput['category'])}>{CATEGORIES.map((item) => <option key={item}>{item}</option>)}</select></label>
      <label>Case status<select value={value.status} onChange={(event) => update('status', event.target.value as CaseInput['status'])}>{STATUSES.map((item) => <option key={item}>{item}</option>)}</select></label>
      <label>Priority<select value={value.priority} onChange={(event) => update('priority', event.target.value as CaseInput['priority'])}>{PRIORITIES.map((item) => <option key={item}>{item}</option>)}</select></label>
      <label>Escalation<select value={value.escalation} onChange={(event) => update('escalation', event.target.value as CaseInput['escalation'])}>{ESCALATIONS.map((item) => <option key={item}>{item}</option>)}</select></label>
      <label>Assigned legal owner<input value={value.assignedTo} maxLength={120} onChange={(event) => update('assignedTo', event.target.value)} /></label>
      <label>Department on resolution<select value={value.department} onChange={(event) => update('department', event.target.value)}><option value="">Not assigned</option>{DEPARTMENTS.map((item) => <option key={item}>{item}</option>)}</select></label>
      <label>Opened on<input type="date" value={value.openedOn} required onChange={(event) => update('openedOn', event.target.value)} /></label>
      <label>Target date<input type="date" value={value.dueOn} min={value.openedOn} required onChange={(event) => update('dueOn', event.target.value)} /></label>
      <label className="legal-case-rbi"><input type="checkbox" checked={value.rbi} onChange={(event) => update('rbi', event.target.checked)} /> RBI CMS complaint</label>
      <label className="legal-case-wide">Internal case notes<textarea value={value.notes} maxLength={2000} rows={4} onChange={(event) => update('notes', event.target.value)} /></label>
    </div>
  )
}

export function LegalCases({ token, refreshKey = 0 }: { token: string; refreshKey?: number }) {
  const [cases, setCases] = useState<LegalCase[]>([])
  const [query, setQuery] = useState('')
  const [statusFilter, setStatusFilter] = useState('')
  const [selectedId, setSelectedId] = useState('')
  const [detail, setDetail] = useState<CaseDetail | null>(null)
  const [draft, setDraft] = useState<CaseInput>(newCase())
  const [creating, setCreating] = useState(false)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [documentType, setDocumentType] = useState<typeof DOCUMENT_TYPES[number]>(DOCUMENT_TYPES[0])
  const [documentFile, setDocumentFile] = useState<File | null>(null)
  const [fileInputKey, setFileInputKey] = useState(0)

  useEffect(() => {
    let cancelled = false
    const timer = window.setTimeout(() => {
      const params = new URLSearchParams()
      if (query.trim()) params.set('q', query.trim())
      if (statusFilter) params.set('status', statusFilter)
      setLoading(true)
      requestJson<{ cases: LegalCase[] }>(token, `/api/admin/legal/cases?${params}`)
        .then((result) => { if (!cancelled) setCases(result.cases) })
        .catch((caught: unknown) => { if (!cancelled) setError(caught instanceof Error ? caught.message : 'Unable to load legal cases.') })
        .finally(() => { if (!cancelled) setLoading(false) })
    }, query ? 250 : 0)
    return () => { cancelled = true; window.clearTimeout(timer) }
  }, [token, query, statusFilter, refreshKey])

  const openCase = async (caseId: string) => {
    setError('')
    setNotice('')
    setCreating(false)
    setSelectedId(caseId)
    setDetail(null)
    try {
      const result = await requestJson<CaseDetail>(token, `/api/admin/legal/cases/${encodeURIComponent(caseId)}`)
      setDetail(result)
      setDraft(result.case)
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Unable to load this legal case.')
    }
  }

  const submitCase = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setSaving(true)
    setError('')
    setNotice('')
    try {
      if (creating) {
        const result = await requestJson<{ case: LegalCase }>(token, '/api/admin/legal/cases', {
          method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(draft),
        })
        setCases((current) => [result.case, ...current])
        setCreating(false)
        await openCase(result.case.id)
        setNotice('Legal case created and saved.')
      } else if (selectedId) {
        const result = await requestJson<{ case: LegalCase }>(token, `/api/admin/legal/cases/${encodeURIComponent(selectedId)}`, {
          method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(draft),
        })
        setDetail((current) => current ? { ...current, case: result.case } : current)
        setCases((current) => current.map((item) => item.id === result.case.id ? result.case : item))
        setNotice('Case changes saved.')
      }
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Unable to save this legal case.')
    } finally {
      setSaving(false)
    }
  }

  const uploadDocument = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!selectedId || !documentFile) return
    setSaving(true)
    setError('')
    setNotice('')
    const body = new FormData()
    body.append('type', documentType)
    body.append('file', documentFile)
    try {
      const result = await requestJson<{ document: LegalDocument }>(token, `/api/admin/legal/cases/${encodeURIComponent(selectedId)}/documents`, { method: 'POST', body })
      setDetail((current) => current ? { ...current, documents: [result.document, ...current.documents] } : current)
      setDocumentFile(null)
      setFileInputKey((key) => key + 1)
      setNotice('Document uploaded securely.')
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Unable to upload this document.')
    } finally {
      setSaving(false)
    }
  }

  const downloadDocument = async (document: LegalDocument) => {
    if (!selectedId) return
    setError('')
    try {
      const response = await fetch(`${apiUrl}/api/admin/legal/cases/${encodeURIComponent(selectedId)}/documents/${encodeURIComponent(document.id)}`, {
        headers: { Authorization: `Bearer ${token}` },
      })
      if (!response.ok) {
        const result = await response.json() as { message?: string }
        throw new Error(result.message || 'Unable to download this document.')
      }
      const url = URL.createObjectURL(await response.blob())
      const link = window.document.createElement('a')
      link.href = url
      link.download = document.fileName
      link.click()
      window.setTimeout(() => URL.revokeObjectURL(url), 1000)
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Unable to download this document.')
    }
  }

  const startNewCase = () => {
    setError('')
    setNotice('')
    setDetail(null)
    setSelectedId('')
    setDraft(newCase())
    setCreating(true)
  }

  return (
    <section className="legal-cases">
      <header className="legal-cases-heading">
        <div><span>RESTRICTED WORKSPACE</span><h1><img src="/icons-3d/image-595dc8b28b982a37.png" alt="" aria-hidden="true" />Legal cases</h1><p>Manage case progress and supporting documents in the protected ScoreNow backend.</p></div>
        {!selectedId && !creating && <button className="button button-primary" type="button" onClick={startNewCase}><Plus /> Add case</button>}
      </header>
      {error && <p className="dashboard-notice error" role="alert">{error}</p>}
      {notice && <p className="dashboard-notice info" role="status">{notice}</p>}

      {creating || selectedId ? (
        <article className="dashboard-card legal-case-detail">
          <div className="dashboard-card-heading">
            <button type="button" className="button button-outline admin-small-button" onClick={() => { setSelectedId(''); setDetail(null); setCreating(false); setError(''); setNotice('') }}><ArrowLeft /> Back to cases</button>
            <strong>{creating ? 'Create legal case' : detail ? `${detail.case.id} · ${detail.case.clientName}` : error ? 'Case unavailable' : 'Loading case…'}</strong>
          </div>
          {(creating || detail) && <>
            <form onSubmit={(event) => void submitCase(event)}>
              <CaseFields value={draft} onChange={setDraft} />
              <div className="legal-case-actions"><button className="button button-primary" type="submit" disabled={saving}>{saving ? 'Saving…' : creating ? 'Save case' : 'Save changes'}</button></div>
            </form>
            {!creating && detail && <>
              <section className="legal-case-documents">
                <h2>Case documents</h2>
                <p>PDF, JPG or PNG · 5 MB maximum per file. Documents are stored with the case and are only available to authorised legal/admin accounts.</p>
                <form className="legal-case-upload" onSubmit={(event) => void uploadDocument(event)}>
                  <label>Document type<select value={documentType} onChange={(event) => setDocumentType(event.target.value as typeof documentType)}>{DOCUMENT_TYPES.map((item) => <option key={item}>{item}</option>)}</select></label>
                  <label>Choose document<input key={fileInputKey} type="file" accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png" required onChange={(event) => setDocumentFile(event.target.files?.[0] ?? null)} /></label>
                  <button className="button button-outline" type="submit" disabled={saving || !documentFile}><Upload /> Upload</button>
                </form>
                {detail.documents.length ? <ul className="legal-case-doc-list">{detail.documents.map((document) => <li key={document.id}>
                  <FileCheck2 /><span><b>{document.type}</b><small>{document.fileName} · {formatSize(document.size)} · {formatDate(document.createdAt)}</small></span>
                  <button className="button button-outline admin-small-button" type="button" onClick={() => void downloadDocument(document)}><Download /> Download</button>
                </li>)}</ul> : <p className="admin-activity-empty">No documents uploaded for this case.</p>}
              </section>
              <p className="legal-case-audit">Last updated {formatDate(detail.case.updatedAt)} · Assigned owner: {detail.case.assignedTo || 'Unassigned'}</p>
            </>}
          </>}
        </article>
      ) : <>
        <div className="legal-case-filters">
          <label><Search /><input type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search case, client or institution" /></label>
          <select value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)} aria-label="Filter by case status"><option value="">All statuses</option>{STATUSES.map((item) => <option key={item}>{item}</option>)}</select>
        </div>
        <article className="dashboard-card legal-case-list">
          <div className="dashboard-card-heading"><strong>Case register</strong><small>{cases.length} case{cases.length === 1 ? '' : 's'}</small></div>
          {loading ? <p className="admin-activity-empty">Loading legal cases…</p> : cases.length ? <>
            <div className="admin-table-wrap legal-case-table"><table className="admin-activity-table">
              <thead><tr><th>Case</th><th>Client / institution</th><th>Issue</th><th>Status</th><th>Priority</th><th>Target date</th><th /></tr></thead>
              <tbody>{cases.map((item) => <tr key={item.id}>
                <td><strong>{item.id}</strong></td><td>{item.clientName}<small>{item.institution}</small></td><td>{item.category}</td>
                <td><span className={`admin-status ${item.status === 'Closed' ? 'completed' : item.dueOn < today() ? 'failed' : 'pending'}`}>{item.status}</span></td>
                <td>{item.priority}</td><td>{formatDate(item.dueOn)}</td>
                <td><button className="button button-outline admin-small-button" type="button" onClick={() => void openCase(item.id)}>Open</button></td>
              </tr>)}</tbody>
            </table></div>
            <div className="legal-case-mobile-list">
              {cases.map((item) => <article className="legal-case-mobile-card" key={item.id}>
                <header><strong>{item.id}</strong><span className={`admin-status ${item.status === 'Closed' ? 'completed' : item.dueOn < today() ? 'failed' : 'pending'}`}>{item.status}</span></header>
                <dl>
                  <div><dt>Client</dt><dd>{item.clientName}</dd></div>
                  <div><dt>Institution</dt><dd>{item.institution}</dd></div>
                  <div><dt>Issue</dt><dd>{item.category}</dd></div>
                  <div><dt>Priority</dt><dd>{item.priority}</dd></div>
                  <div><dt>Target date</dt><dd>{formatDate(item.dueOn)}</dd></div>
                </dl>
                <button className="button button-outline" type="button" onClick={() => void openCase(item.id)}><FileCheck2 /> Open case</button>
              </article>)}
            </div>
          </> : <p className="admin-activity-empty">No legal cases yet. Add a case to start a protected case record.</p>}
        </article>
      </>}
    </section>
  )
}
