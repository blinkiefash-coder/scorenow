import { useCallback, useEffect, useRef, useState } from 'react'

export type WorkNotification = { id: string; section: string; title: string; detail: string; count: number; tone: 'danger' | 'warn' | 'info' }

const POLL_MS = 30000

// Polls the pending-task list for the signed-in account and raises a toast when new work arrives.
export function useWorkNotifications(apiUrl: string, token: string, enabled: boolean) {
  const [items, setItems] = useState<WorkNotification[]>([])
  const [toast, setToast] = useState<WorkNotification | null>(null)
  const seen = useRef<Map<string, number> | null>(null)

  const load = useCallback(async () => {
    if (!enabled || !token) return
    try {
      const response = await fetch(`${apiUrl}/api/admin/notifications`, { headers: { Authorization: 'Bearer ' + token } })
      if (!response.ok) return
      const result = await response.json() as { items: WorkNotification[] }
      setItems(result.items)
      const previous = seen.current
      seen.current = new Map(result.items.map((item) => [item.id, item.count]))
      const fresh = result.items.find((item) => item.count > (previous?.get(item.id) ?? 0))
      if (fresh) setToast(previous ? fresh : { ...fresh, title: `You have pending work: ${fresh.title}` })
    } catch {
      // The next poll retries.
    }
  }, [apiUrl, token, enabled])

  useEffect(() => {
    if (!enabled || !token) return
    const first = window.setTimeout(() => void load(), 0)
    const timer = window.setInterval(() => { if (!document.hidden) void load() }, POLL_MS)
    const onVisible = () => { if (!document.hidden) void load() }
    document.addEventListener('visibilitychange', onVisible)
    return () => { window.clearTimeout(first); window.clearInterval(timer); document.removeEventListener('visibilitychange', onVisible) }
  }, [load, enabled, token])

  useEffect(() => {
    if (!toast) return
    const timer = window.setTimeout(() => setToast(null), 7000)
    return () => window.clearTimeout(timer)
  }, [toast])

  const countsBySection = items.reduce<Record<string, number>>((totals, item) => ({ ...totals, [item.section]: (totals[item.section] ?? 0) + item.count }), {})
  return { items, total: items.reduce((sum, item) => sum + item.count, 0), countsBySection, toast, dismissToast: () => setToast(null), refresh: load }
}
