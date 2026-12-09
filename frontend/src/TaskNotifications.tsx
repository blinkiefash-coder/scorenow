import { useEffect, useRef, useState } from 'react'
import { Bell, X } from 'lucide-react'
import type { WorkNotification } from './workNotifications'
import './TaskNotifications.css'

export function NotificationBell({ items, total, onOpenSection }: { items: WorkNotification[]; total: number; onOpenSection: (section: string) => void }) {
  const [open, setOpen] = useState(false)
  const rootRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return
    const close = (event: MouseEvent | KeyboardEvent) => {
      if (event instanceof KeyboardEvent) { if (event.key === 'Escape') setOpen(false); return }
      if (rootRef.current && !rootRef.current.contains(event.target as Node)) setOpen(false)
    }
    document.addEventListener('mousedown', close)
    document.addEventListener('keydown', close)
    return () => { document.removeEventListener('mousedown', close); document.removeEventListener('keydown', close) }
  }, [open])

  return <div className="task-bell" ref={rootRef}>
    <button type="button" className="task-bell-button" aria-haspopup="true" aria-expanded={open} aria-label={total ? `${total} pending tasks` : 'No pending tasks'} onClick={() => setOpen((value) => !value)}>
      <Bell />{total > 0 && <em>{total > 99 ? '99+' : total}</em>}
    </button>
    {open && <div className="task-bell-panel" role="dialog" aria-label="Pending tasks">
      <header><strong>Pending tasks</strong><button type="button" aria-label="Close" onClick={() => setOpen(false)}><X /></button></header>
      {items.length === 0 ? <p className="task-bell-empty">You're all caught up. Nothing is waiting for you.</p> : <ul>
        {items.map((item) => <li key={item.id}>
          <button type="button" className={item.tone} onClick={() => { setOpen(false); onOpenSection(item.section) }}>
            <span className="task-count">{item.count}</span>
            <span><strong>{item.title}</strong><small>{item.detail}</small></span>
          </button>
        </li>)}
      </ul>}
    </div>}
  </div>
}

export function NotificationToast({ toast, onOpen, onDismiss }: { toast: WorkNotification | null; onOpen: (section: string) => void; onDismiss: () => void }) {
  if (!toast) return null
  return <div className={`task-toast ${toast.tone}`} role="status" aria-live="polite">
    <button type="button" className="task-toast-body" onClick={() => { onDismiss(); onOpen(toast.section) }}>
      <span className="task-count">{toast.count}</span>
      <span><strong>{toast.title}</strong><small>{toast.detail}</small></span>
    </button>
    <button type="button" className="task-toast-close" aria-label="Dismiss" onClick={onDismiss}><X /></button>
  </div>
}
