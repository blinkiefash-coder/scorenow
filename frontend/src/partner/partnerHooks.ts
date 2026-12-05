import { useCallback, useEffect, useState } from 'react'
import { partnerFetch } from './partnerApi'
import type { WalletData } from './PartnerProfile'

export type Ticket = { id: string; subject: string; message: string; status: 'open' | 'in_progress' | 'resolved' | 'closed'; priority: string; category: string | null; createdAt: string; updatedAt: string; teamReplies?: number; firstReplyAt?: string | null }

export const useTickets = (token: string) => {
  const [tickets, setTickets] = useState<Ticket[] | null>(null)
  const [error, setError] = useState('')
  const reload = useCallback(() => {
    void partnerFetch<{ tickets: Ticket[] }>(token, '/api/admin/portal/tickets')
      .then((r) => { setTickets(r.tickets); setError('') })
      .catch((err) => setError(err instanceof Error ? err.message : 'Unable to load your tickets.'))
  }, [token])
  useEffect(() => { reload() }, [reload])
  return { tickets, error, reload }
}


export const useWallet = (token: string, enabled: boolean) => {
  const [wallet, setWallet] = useState<WalletData | null>(null)
  const load = useCallback(() => {
    if (!enabled) return
    void partnerFetch<WalletData>(token, '/api/admin/portal/wallet').then(setWallet).catch(() => undefined)
  }, [token, enabled])
  useEffect(() => { load() }, [load])
  return { wallet, setWallet, reload: load }
}
