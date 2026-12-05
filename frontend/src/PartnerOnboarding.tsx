import { useEffect, useState } from 'react'

const apiUrl = import.meta.env.VITE_API_URL || 'http://localhost:3000'

type Status = 'submitted' | 'approved' | 'rejected'
type Doc = { id: string; documentType: 'pan_card' | 'aadhaar' | 'selfie' | 'address_proof' | 'bank_proof'; fileName: string; mimeType: string; size: number }
type Application = {
  reference: string; status: Status; fullName: string; mobile: string; email: string; partnerType: string; businessName: string
  city: string; pinCode: string; address: string; pan: string; aadhaarLast4: string; accountHolder: string; accountNumber: string; ifsc: string
  reviewNote: string | null; reviewedBy: string | null; reviewedAt: string | null; createdAt: string; documents: Doc[]
}
type Notice = { tone: 'info' | 'error'; text: string }

const DOC_LABELS: Record<Doc['documentType'], string> = {
  pan_card: 'PAN card', aadhaar: 'Aadhaar (front & back)', selfie: 'Live selfie / photo', address_proof: 'Address proof', bank_proof: 'Cancelled cheque / passbook',
}
const STATUS_LABELS: Record<Status, string> = { submitted: 'Pending review', approved: 'Approved', rejected: 'Rejected' }
const STATUS_CLASS: Record<Status, string> = { submitted: 'pending', approved: 'completed', rejected: 'failed' }
const FILTERS: Array<{ value: Status | ''; label: string }> = [
  { value: 'submitted', label: 'Pending review' }, { value: 'approved', label: 'Approved' }, { value: 'rejected', label: 'Rejected' }, { value: '', label: 'All' },
]

const authHeaders = (token: string) => ({ Authorization: `Bearer ${token}` })
const formatDate = (value: string | null) => value ? new Date(value).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' }) : '—'
const formatSize = (bytes: number) => bytes >= 1024 * 1024 ? `${(bytes / 1024 / 1024).toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`
const readError = async (response: Response, fallback: string) => {
  const result = await response.json().catch(() => ({})) as { message?: string }
  return result.message || fallback
}

export function PartnerOnboarding({ token, refreshKey }: { token: string; refreshKey: number }) {
  const [filter, setFilter] = useState<Status | ''>('submitted')
  const [applications, setApplications] = useState<Application[]>([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState('')
  const [selected, setSelected] = useState<Application | null>(null)
  const [notice, setNotice] = useState<Notice | null>(null)
  const [busy, setBusy] = useState(false)
  const [rejecting, setRejecting] = useState(false)
  const [note, setNote] = useState('')
  const [inviteLink, setInviteLink] = useState('')
  const [reloadKey, setReloadKey] = useState(0)

  useEffect(() => {
    let cancelled = false
    fetch(`${apiUrl}/api/admin/partner-applications${filter ? `?status=${filter}` : ''}`, { headers: authHeaders(token) })
      .then(async (response) => {
        if (!response.ok) throw new Error(await readError(response, 'Unable to load partner applications.'))
        const result = await response.json() as { applications: Application[] }
        if (!cancelled) { setApplications(result.applications); setLoadError('') }
      })
      .catch((error: unknown) => { if (!cancelled) setLoadError(error instanceof Error ? error.message : 'Unable to load partner applications.') })
      .finally(() => { if (!cancelled) setLoading(false) })
    return () => { cancelled = true }
  }, [token, filter, refreshKey, reloadKey])

  const open = (application: Application) => {
    setSelected(application)
    setRejecting(false)
    setNote('')
    setInviteLink('')
    setNotice(null)
  }

  // Documents need the admin token, so fetch them and open a short-lived blob URL instead of linking directly.
  const viewDocument = async (application: Application, document: Doc) => {
    const preview = window.open('', '_blank')
    try {
      const response = await fetch(`${apiUrl}/api/admin/partner-applications/${application.reference}/documents/${document.id}?inline=1`, { headers: authHeaders(token) })
      if (!response.ok) throw new Error(await readError(response, 'Unable to open this document.'))
      const url = URL.createObjectURL(await response.blob())
      if (preview) preview.location.href = url
      else window.location.assign(url)
      window.setTimeout(() => URL.revokeObjectURL(url), 60_000)
    } catch (error) {
      preview?.close()
      setNotice({ tone: 'error', text: error instanceof Error ? error.message : 'Unable to open this document.' })
    }
  }

  const decide = async (action: 'approve' | 'reject') => {
    if (!selected) return
    if (action === 'approve' && !window.confirm(`Approve ${selected.fullName} (${selected.email}) as a partner? This creates their partner account invite and saves their bank details for payouts.`)) return
    setBusy(true)
    setNotice(null)
    try {
      const response = await fetch(`${apiUrl}/api/admin/partner-applications/${selected.reference}/${action}`, {
        method: 'POST',
        headers: { ...authHeaders(token), 'Content-Type': 'application/json' },
        body: JSON.stringify({ note: note.trim() }),
      })
      const result = await response.json().catch(() => ({})) as { application?: Application; invitationUrl?: string; emailed?: boolean; message?: string }
      if (!response.ok || !result.application) throw new Error(result.message || `Unable to ${action} this application.`)
      setSelected(result.application)
      setRejecting(false)
      setNote('')
      if (action === 'approve') {
        setInviteLink(result.invitationUrl ?? '')
        setNotice({ tone: 'info', text: result.emailed
          ? `Approved. ${result.application.fullName} has been emailed a link to set up their partner sign-in.`
          : `Approved. Email isn't configured, so copy the invite link below and share it with ${result.application.fullName} privately.` })
      } else {
        setNotice({ tone: 'info', text: result.emailed ? 'Application rejected and the applicant has been emailed the reason.' : 'Application rejected.' })
      }
      setReloadKey((key) => key + 1)
    } catch (error) {
      setNotice({ tone: 'error', text: error instanceof Error ? error.message : `Unable to ${action} this application.` })
    } finally {
      setBusy(false)
    }
  }

  const field = (label: string, value: string) => <div className="partner-onboarding-field"><span>{label}</span><strong>{value || '—'}</strong></div>

  return <>
    <div className="admin-heading"><span>PARTNER ONBOARDING</span><h1>Partner applications &amp; KYC</h1><p>Review people who applied at /partner/apply, check their KYC and bank documents, and approve them as partners.</p></div>
    {notice && <p className={`dashboard-notice ${notice.tone}`} role="status">{notice.text}</p>}

    <article className="dashboard-card admin-activity-card">
      <div className="dashboard-card-heading">
        <strong>Applications</strong>
        <div className="partner-onboarding-filters" role="tablist" aria-label="Filter applications">
          {FILTERS.map((option) => <button key={option.label} type="button" role="tab" aria-selected={filter === option.value} className={filter === option.value ? 'active' : ''} onClick={() => { if (filter !== option.value) setLoading(true); setFilter(option.value); setSelected(null) }}>{option.label}</button>)}
        </div>
      </div>
      {loadError && <p className="dashboard-notice error" role="alert">{loadError}</p>}
      {loading
        ? <p className="admin-activity-empty">Loading applications…</p>
        : applications.length
        ? <div className="admin-table-wrap"><table className="admin-activity-table"><thead><tr><th>Reference</th><th>Applicant</th><th>Business</th><th>Submitted</th><th>Status</th><th>Review</th></tr></thead><tbody>
            {applications.map((application) => <tr key={application.reference} className={selected?.reference === application.reference ? 'is-selected' : undefined}>
              <td><strong>{application.reference}</strong></td>
              <td><strong>{application.fullName}</strong><small>{application.email} · {application.mobile}</small></td>
              <td><strong>{application.businessName}</strong><small>{application.partnerType} · {application.city}</small></td>
              <td>{formatDate(application.createdAt)}</td>
              <td><span className={`admin-status ${STATUS_CLASS[application.status]}`}>{STATUS_LABELS[application.status]}</span></td>
              <td><button className="button button-outline" type="button" onClick={() => open(application)}>{application.status === 'submitted' ? 'Review' : 'View'}</button></td>
            </tr>)}
          </tbody></table></div>
        : <p className="admin-activity-empty">{filter === 'submitted' ? 'No applications waiting for review.' : 'No applications here yet.'}</p>}
    </article>

    {selected && <article className="dashboard-card admin-activity-card partner-onboarding-detail">
      <div className="dashboard-card-heading">
        <strong>{selected.fullName} · {selected.reference}</strong>
        <span className={`admin-status ${STATUS_CLASS[selected.status]}`}>{STATUS_LABELS[selected.status]}</span>
      </div>

      <h3>Personal details</h3>
      <div className="partner-onboarding-grid">
        {field('Full name', selected.fullName)}{field('Mobile', selected.mobile)}{field('Email', selected.email)}{field('Submitted', formatDate(selected.createdAt))}
      </div>
      <h3>Business</h3>
      <div className="partner-onboarding-grid">
        {field('Partner type', selected.partnerType)}{field('Business / trade name', selected.businessName)}{field('City & PIN', `${selected.city} – ${selected.pinCode}`)}{field('Address', selected.address)}
      </div>
      <h3>KYC</h3>
      <div className="partner-onboarding-grid">
        {field('PAN', selected.pan)}{field('Aadhaar (last 4)', `•••• •••• ${selected.aadhaarLast4}`)}
      </div>
      <h3>Bank (for commission payouts)</h3>
      <div className="partner-onboarding-grid">
        {field('Account holder', selected.accountHolder)}{field('Account number', selected.accountNumber)}{field('IFSC', selected.ifsc)}
      </div>
      <h3>Documents</h3>
      <ul className="partner-onboarding-docs">
        {selected.documents.map((document) => <li key={document.id}>
          <span><strong>{DOC_LABELS[document.documentType]}</strong><small>{document.fileName} · {formatSize(document.size)}</small></span>
          <button className="button button-outline" type="button" onClick={() => void viewDocument(selected, document)}>View</button>
        </li>)}
      </ul>

      {selected.status !== 'submitted' && <p className="partner-onboarding-reviewed">
        {STATUS_LABELS[selected.status]} by {selected.reviewedBy || '—'} on {formatDate(selected.reviewedAt)}{selected.reviewNote ? <> · Note: {selected.reviewNote}</> : null}
      </p>}

      {inviteLink && <label className="admin-invite-link">One-time partner invite link<input readOnly value={inviteLink} onFocus={(event) => event.currentTarget.select()} /><small>Share privately with the applicant. The invite is valid for 48 hours.</small></label>}

      {selected.status === 'submitted' && <div className="partner-onboarding-actions">
        {rejecting
          ? <>
              <label>Reason for rejection (sent to the applicant)<textarea value={note} onChange={(event) => setNote(event.target.value)} maxLength={500} rows={3} placeholder="e.g. PAN name doesn't match bank account holder name" /></label>
              <div>
                <button className="button button-outline" type="button" disabled={busy} onClick={() => setRejecting(false)}>Cancel</button>
                <button className="button partner-onboarding-reject" type="button" disabled={busy || note.trim().length < 3} onClick={() => void decide('reject')}>{busy ? 'Rejecting…' : 'Reject application'}</button>
              </div>
            </>
          : <div>
              <button className="button button-outline" type="button" disabled={busy} onClick={() => setRejecting(true)}>Reject…</button>
              <button className="button button-primary" type="button" disabled={busy} onClick={() => void decide('approve')}>{busy ? 'Approving…' : 'Approve & send partner invite'}</button>
            </div>}
      </div>}
    </article>}
  </>
}
