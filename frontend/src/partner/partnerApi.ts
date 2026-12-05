import { apiUrl } from '../siteContent'

export { apiUrl }

export class ApiError extends Error {
  status: number
  constructor(message: string, status: number) {
    super(message)
    this.status = status
  }
}

export const partnerFetch = async <T,>(token: string, path: string, init: RequestInit = {}): Promise<T> => {
  const headers: Record<string, string> = { Authorization: `Bearer ${token}` }
  if (init.body && !(init.body instanceof FormData)) headers['Content-Type'] = 'application/json'
  const response = await fetch(`${apiUrl}${path}`, { ...init, headers: { ...headers, ...(init.headers as Record<string, string> | undefined) } })
  const result = await response.json().catch(() => ({})) as T & { message?: string }
  if (!response.ok) throw new ApiError(result.message || 'Something went wrong. Please try again.', response.status)
  return result
}

export type Lead = {
  id: string; name: string; phone: string; email: string | null; product: string; source: string
  partnerEmail: string | null; partnerName: string | null; partnerStage: string | null
  status: 'new' | 'contacted' | 'follow_up' | 'converted' | 'lost'; step: number; nextCall: string; received: string
  due: boolean; disputeStage: number | null; disputeEta: string | null; cmrRank: number | null; paymentPending: number
  acceptance: 'pending' | 'accepted' | 'rejected' | null; createdBy: string
}

export type LeadNotification = { id: string; leadId: string | null; leadName: string; body: string; delivery: string; createdAt: string }

export type LeadsResponse = {
  today: string
  leads: Lead[]
  summary: { total: number; due: number; converted: number; byStatus: Record<string, number>; bySource: Array<{ source: string; count: number }> }
  notifications: LeadNotification[]
}

export type PortalCustomer = { id: string; full_name: string; assigned_at: string; application_status: string | null; customer_remark: string | null; owner_email: string | null }
export type PortalCommission = { id: string; user_id: string | null; amount_paise: string | number; status: 'pending' | 'paid' | string; note: string | null; created_at: string; paid_at: string | null; razorpay_payout_id: string | null }
export type PortalAgent = { email: string; full_name: string; status: string; assigned_customers: string | number; interactions_30d: string | number }

export type PortalSnapshot = {
  role: 'partner' | 'agent'
  customers: PortalCustomer[]
  agents: PortalAgent[]
  earnings: { pending_paise: string | number; paid_paise: string | number }
  commissions: PortalCommission[]
}

export type PartnerData = { leads: LeadsResponse | null; portal: PortalSnapshot | null; error: string; loading: boolean }

export const paiseToRupees = (value: string | number | null | undefined) => Number(value || 0) / 100

export const formatDate = (value: string | null | undefined, withTime = false) => {
  if (!value) return '—'
  const date = new Date(value.length === 10 ? `${value}T00:00:00` : value)
  if (Number.isNaN(date.getTime())) return '—'
  return date.toLocaleString('en-IN', withTime ? { day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit' } : { day: 'numeric', month: 'short', year: 'numeric' })
}
