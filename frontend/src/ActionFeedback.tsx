import { useEffect, useRef, useState } from 'react'
import './ActionFeedback.css'

type Toast = { id: number; tone: 'ok' | 'error'; text: string }

// Requests that are background chatter or sign-in flows rather than a user action.
const QUIET = /\/(login|logout|session|notifications|heartbeat|track|stream|lookup|customer-lookup|read)(\/|\?|$)/

const ACTION_API = /\/api\/(admin|partner-applications|profile|account|support|consents)\//

const isUserAction = (url: string, method: string) => {
  if (['GET', 'HEAD', 'OPTIONS'].includes(method)) return false
  return ACTION_API.test(url) && !QUIET.test(url.split('?')[0])
}

const pickMessage = (body: unknown): string => {
  if (body && typeof body === 'object') {
    const value = (body as { message?: unknown }).message
    if (typeof value === 'string' && value.trim() && value.length <= 160) return value.trim()
  }
  return ''
}

// Wraps every admin save/assign/approve/reject request: shows a loader while it runs, then a success or error message.
export default function ActionFeedback() {
  const [pending, setPending] = useState(0)
  const [toasts, setToasts] = useState<Toast[]>([])
  const nextId = useRef(1)

  useEffect(() => {
    const original = window.fetch.bind(window)
    const push = (tone: Toast['tone'], text: string) => {
      const id = nextId.current++
      setToasts((list) => [...list.slice(-2), { id, tone, text }])
      window.setTimeout(() => setToasts((list) => list.filter((item) => item.id !== id)), tone === 'ok' ? 3500 : 6000)
    }
    window.fetch = async (input, init) => {
      const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url
      const method = (init?.method || (input instanceof Request ? input.method : 'GET')).toUpperCase()
      if (!isUserAction(url, method)) return original(input, init)
      setPending((n) => n + 1)
      try {
        const response = await original(input, init)
        const body = await response.clone().json().catch(() => null)
        if (response.ok) push('ok', pickMessage(body) || 'Saved successfully.')
        else push('error', pickMessage(body) || 'That did not go through. Please try again.')
        return response
      } catch (error) {
        push('error', 'Network problem — nothing was saved. Please try again.')
        throw error
      } finally {
        setPending((n) => Math.max(0, n - 1))
      }
    }
    return () => { window.fetch = original }
  }, [])

  return <>
    {pending > 0 && <div className="action-loader" role="status" aria-live="polite"><i className="action-bar" /><span><b className="action-spin" />Saving…</span></div>}
    <div className="action-toasts" aria-live="polite">
      {toasts.map((toast) => <p key={toast.id} className={`action-toast ${toast.tone}`} role={toast.tone === 'error' ? 'alert' : 'status'}>
        <b>{toast.tone === 'ok' ? '✓' : '!'}</b><span>{toast.text}</span>
        <button type="button" aria-label="Dismiss" onClick={() => setToasts((list) => list.filter((item) => item.id !== toast.id))}>×</button>
      </p>)}
    </div>
  </>
}
