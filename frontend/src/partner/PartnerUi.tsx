import { useEffect, useRef, type ReactNode } from 'react'

export function Dialog({ title, onClose, children, size, actions }: { title: string; onClose: () => void; children: ReactNode; size?: 'wide' | 'mid'; actions?: ReactNode }) {
  const ref = useRef<HTMLDivElement | null>(null)
  const closeRef = useRef(onClose)
  useEffect(() => { closeRef.current = onClose }, [onClose])
  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null
    ref.current?.querySelector<HTMLElement>('input, select, textarea, button')?.focus()
    const onKey = (event: KeyboardEvent) => { if (event.key === 'Escape') closeRef.current() }
    document.addEventListener('keydown', onKey)
    return () => { document.removeEventListener('keydown', onKey); previous?.focus?.() }
  }, [])
  return (
    <div className="pw-dlg-back" role="presentation" onClick={onClose}>
      <div ref={ref} className={`pw-dlg${size ? ` ${size}` : ''}`} role="dialog" aria-modal="true" aria-label={title} onClick={(event) => event.stopPropagation()}>
        <h2>{title}</h2>
        {children}
        {actions && <div className="pw-dact">{actions}</div>}
      </div>
    </div>
  )
}

export function SectionHead({ title, subtitle, onBack, children }: { title: string; subtitle: string; onBack?: () => void; children?: ReactNode }) {
  return (
    <div className="pw-head">
      <div><h1>{title}</h1><p>{subtitle}</p></div>
      <div className="pw-tools">{children}{onBack && <button type="button" className="pw-back" onClick={onBack}>Back to dashboard</button>}</div>
    </div>
  )
}

