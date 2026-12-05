import { partnerFetch, type Lead } from './partnerApi'

export type StageKey = 'new' | 'docs' | 'review' | 'approved' | 'rejected'

const DOC_STAGES = ['Bank Details Pending', 'Documents Pending', 'Payment Pending']

export const leadStage = (lead: Lead): StageKey => {
  if (lead.status === 'converted') return 'approved'
  if (lead.status === 'lost' || lead.acceptance === 'rejected') return 'rejected'
  if (lead.partnerStage && DOC_STAGES.includes(lead.partnerStage)) return 'docs'
  if (lead.partnerStage === 'Request Submitted' || lead.disputeStage !== null) return 'review'
  return 'new'
}

export const STAGE_META: Record<StageKey, { label: string; pill: string; owner: string; next: string }> = {
  new: { label: 'New', pill: 'new', owner: 'Verification queue', next: 'No action needed from you right now.' },
  docs: { label: 'Docs pending', pill: 'docs', owner: 'Waiting on you', next: 'Collect the pending documents or bank details.' },
  review: { label: 'In review', pill: 'review', owner: 'Scorenow team', next: 'No action needed. We will call if anything is missing.' },
  approved: { label: 'Approved', pill: 'ok', owner: 'Accounts team', next: 'Commission is credited after approval.' },
  rejected: { label: 'Closed', pill: 'bad', owner: 'Case closed', next: 'Add a note or raise a ticket if the customer wants a re-check.' },
}


export const initials = (name: string) => name.split(/[\s@._-]+/).filter(Boolean).slice(0, 2).map((part) => part[0]?.toUpperCase()).join('') || 'SN'

export const raiseTicket = (token: string, body: { category: string; priority?: string; subject: string; message: string }) =>
  partnerFetch<{ ticket: { id: string } }>(token, '/api/admin/portal/tickets', { method: 'POST', body: JSON.stringify({ priority: 'normal', ...body }) })


export const downloadFile = (name: string, content: string, type: string) => {
  const url = URL.createObjectURL(new Blob([content], { type }))
  const link = document.createElement('a')
  link.href = url
  link.download = name
  document.body.appendChild(link)
  link.click()
  link.remove()
  window.setTimeout(() => URL.revokeObjectURL(url), 2000)
}

const csvCell = (value: unknown) => {
  const text = String(value ?? '')
  // Prefix formula-like cells so spreadsheet apps treat them as text.
  const safe = /^[=+\-@\t\r]/.test(text) ? `'${text}` : text
  return /[",\n\r]/.test(safe) ? `"${safe.replaceAll('"', '""')}"` : safe
}
export const toCsv = (rows: Array<Array<unknown>>) => rows.map((row) => row.map(csvCell).join(',')).join('\r\n')

export const escapeHtml = (value: unknown) => String(value ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c] as string))
