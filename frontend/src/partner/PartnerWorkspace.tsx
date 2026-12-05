import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'
import './PartnerWorkspace.css'
import { Dialog } from './PartnerUi'
import { PartnerDashboard } from './PartnerDashboard'
import { FeesChart, KnowledgeHub } from './PartnerInfo'
import { AddMoneyDialog, PartnerAccounts, PartnerProfile, type PartnerProfileData, type PayoutProfile } from './PartnerProfile'
import { initials } from './partnerHelpers'
import { useWallet } from './partnerHooks'
import { PartnerReports, PartnerSecurity, PartnerSupport } from './PartnerSupport'
import { BILL_CATEGORIES, PALETTES, REFUND_POLICY, SCORENOW_WHATSAPP, TUTORIAL_STEPS, inr, type PaletteKey } from './partnerContent'
import { formatDate, partnerFetch, type LeadsResponse, type PartnerData, type PortalSnapshot } from './partnerApi'

export type LegacySection = 'refer' | 'progress' | 'earn' | 'agents' | 'follow' | 'leads'
type SectionId = 'crm' | 'profile' | 'refer' | 'reports' | 'feechart' | 'progress' | 'earn' | 'accounts' | 'agents' | 'follow' | 'hub' | 'support' | 'security' | 'leads'

const NAV: Array<{ id: SectionId; label: string; legacy?: LegacySection }> = [
  { id: 'crm', label: 'Dashboard' },
  { id: 'profile', label: 'My profile' },
  { id: 'refer', label: 'Refer a customer', legacy: 'refer' },
  { id: 'reports', label: 'Reports' },
  { id: 'feechart', label: 'Fees chart' },
  { id: 'progress', label: 'Application progress', legacy: 'progress' },
  { id: 'earn', label: 'Earnings', legacy: 'earn' },
  { id: 'accounts', label: 'Earnings & Accounts' },
  { id: 'agents', label: 'My agents', legacy: 'agents' },
  { id: 'follow', label: 'Follow-ups', legacy: 'follow' },
  { id: 'hub', label: 'Knowledge Hub' },
  { id: 'support', label: 'Feedback & Support' },
  { id: 'security', label: 'Security & Compliance' },
]
const SECTION_IDS = new Set<string>([...NAV.map((n) => n.id), 'leads'])
const PALETTE_KEY = 'scorenow-partner-palette'
const SEEN_KEY = 'scorenow-partner-notifications-seen'

const readHash = (): SectionId => {
  const hash = window.location.hash.replace('#', '')
  return SECTION_IDS.has(hash) ? hash as SectionId : 'crm'
}

function Clock() {
  const [now, setNow] = useState(() => new Date())
  useEffect(() => { const t = window.setInterval(() => setNow(new Date()), 1000); return () => window.clearInterval(t) }, [])
  return (
    <div className="pw-clock" aria-label="Indian Standard Time">
      <b>{now.toLocaleTimeString('en-IN', { timeZone: 'Asia/Kolkata', hour: 'numeric', minute: '2-digit', second: '2-digit' })}</b>
      {now.toLocaleDateString('en-IN', { timeZone: 'Asia/Kolkata', weekday: 'long', day: 'numeric', month: 'short', year: 'numeric' })} · IST
    </div>
  )
}

function BillPayments({ onClose }: { onClose: () => void }) {
  const [query, setQuery] = useState('')
  const [chosen, setChosen] = useState<(typeof BILL_CATEGORIES)[number] | null>(null)
  const list = BILL_CATEGORIES.filter((c) => c.name.toLowerCase().includes(query.trim().toLowerCase()))
  return (
    <Dialog title="Bill payments via Bharat Connect" size="wide" onClose={onClose} actions={<button type="button" onClick={onClose}>Close</button>}>
      <p className="pw-notice info">Not live yet. Bill payments start once Scorenow’s Bharat Connect provider is connected. No money is collected and no bill is paid from this screen.</p>
      {!chosen ? <>
        <input className="pw-search" style={{ maxWidth: 'none', width: '100%', margin: '6px 0 12px' }} type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search bill type, e.g. electricity, FASTag" aria-label="Search bill type" />
        <div className="pw-bpgrid">{list.map((c) => <button key={c.name} type="button" className="pw-bpt" onClick={() => setChosen(c)}><span aria-hidden="true">{c.icon}</span>{c.name}</button>)}</div>
        {!list.length && <p className="pw-empty">No bill type matches your search.</p>}
      </> : <form onSubmit={(e) => e.preventDefault()}>
        <p style={{ display: 'flex', alignItems: 'center', gap: 10, fontSize: 15 }}><span style={{ fontSize: 24 }} aria-hidden="true">{chosen.icon}</span><b>{chosen.name}</b><button type="button" style={{ marginLeft: 'auto' }} onClick={() => setChosen(null)}>Change</button></p>
        <div className="pw-row2">
          <label className="pw-fld">Biller name<input disabled placeholder="Available when live" /></label>
          <label className="pw-fld">{chosen.idLabel}<input disabled /></label>
          <label className="pw-fld">Customer name<input disabled /></label>
          <label className="pw-fld">Customer mobile number<input disabled /></label>
        </div>
        <div className="pw-dact"><button type="button" className="pri" disabled>Payment not connected</button></div>
      </form>}
    </Dialog>
  )
}

export function PartnerWorkspace({ token, adminId, legacy, onSignOut, banner }: {
  token: string; adminId: string; legacy: Partial<Record<LegacySection, ReactNode>>; onSignOut: () => void; banner?: ReactNode
}) {
  const [section, setSection] = useState<SectionId>(readHash)
  const [palette, setPalette] = useState<PaletteKey>(() => (localStorage.getItem(PALETTE_KEY) as PaletteKey) || 'premium')
  const [menuOpen, setMenuOpen] = useState(false)
  const [modal, setModal] = useState<'logout' | 'tutorial' | 'follow' | 'refund' | 'bills' | 'addMoney' | null>(null)
  const [tutorialStep, setTutorialStep] = useState(0)
  const [walletOpen, setWalletOpen] = useState(false)
  const [balanceShown, setBalanceShown] = useState(false)
  const [bellOpen, setBellOpen] = useState(false)
  const [toast, setToast] = useState('')
  const [data, setData] = useState<PartnerData>({ leads: null, portal: null, error: '', loading: true })
  const [profile, setProfile] = useState<PartnerProfileData | null>(null)
  const [payout, setPayout] = useState<PayoutProfile | null>(null)
  const [seen, setSeen] = useState(() => localStorage.getItem(SEEN_KEY) || '')
  const { wallet, setWallet } = useWallet(token, true)

  const load = useCallback(() => {
    Promise.allSettled([
      partnerFetch<LeadsResponse>(token, '/api/admin/crm/leads'),
      partnerFetch<PortalSnapshot>(token, '/api/admin/portal'),
    ]).then(([leads, portal]) => {
      setData({
        leads: leads.status === 'fulfilled' ? leads.value : null,
        portal: portal.status === 'fulfilled' ? portal.value : null,
        error: leads.status === 'rejected' && portal.status === 'rejected' ? 'Unable to load your data. Please refresh.' : '',
        loading: false,
      })
    })
  }, [token])
  useEffect(() => { load() }, [load])
  useEffect(() => {
    void partnerFetch<{ profile: PartnerProfileData }>(token, '/api/admin/portal/profile').then((r) => setProfile(r.profile)).catch(() => undefined)
    void partnerFetch<PayoutProfile>(token, '/api/admin/portal/payout-profile').then(setPayout).catch(() => undefined)
  }, [token])
  useEffect(() => {
    const onHash = () => setSection(readHash())
    window.addEventListener('hashchange', onHash)
    return () => window.removeEventListener('hashchange', onHash)
  }, [])
  useEffect(() => { localStorage.setItem(PALETTE_KEY, palette) }, [palette])
  useEffect(() => {
    if (!toast) return
    const t = window.setTimeout(() => setToast(''), 3500)
    return () => window.clearTimeout(t)
  }, [toast])
  useEffect(() => {
    if (!balanceShown) return
    const t = window.setTimeout(() => setBalanceShown(false), 30_000)
    return () => window.clearTimeout(t)
  }, [balanceShown])

  const go = (id: string) => {
    const next = SECTION_IDS.has(id) ? id as SectionId : 'crm'
    if (window.location.hash !== `#${next}`) window.history.pushState(null, '', `#${next}`)
    setSection(next)
    setMenuOpen(false)
    document.querySelector('.pw-main')?.scrollTo({ top: 0 })
    if (next === 'feechart') window.setTimeout(() => document.getElementById('pw-feechart')?.scrollIntoView({ behavior: 'smooth' }), 50)
  }

  const notifications = useMemo(() => {
    const items: Array<{ id: string; title: string; body: string; at: string; section: SectionId }> = []
    for (const n of data.leads?.notifications ?? []) items.push({ id: `n${n.id}`, title: n.leadName, body: n.body, at: n.createdAt, section: 'leads' })
    for (const l of (data.leads?.leads ?? []).filter((x) => x.due).slice(0, 5)) items.push({ id: `d${l.id}-${l.nextCall}`, title: `Follow-up due: ${l.name}`, body: `${l.product} · scheduled ${formatDate(l.nextCall)}`, at: l.nextCall, section: 'follow' })
    return items.sort((a, b) => b.at.localeCompare(a.at)).slice(0, 12)
  }, [data.leads])
  const seenIds = new Set(seen.split(','))
  const unread = notifications.filter((n) => !seenIds.has(n.id)).length
  const markAllRead = () => { const ids = notifications.map((n) => n.id).join(','); localStorage.setItem(SEEN_KEY, ids); setSeen(ids) }

  const name = profile?.fullName || adminId
  const nav = NAV.filter((item) => !item.legacy || legacy[item.legacy])
  const back = () => go('crm')
  const legacyFor = (id: SectionId): ReactNode => {
    const item = NAV.find((n) => n.id === id)
    const key = id === 'leads' ? 'leads' : item?.legacy
    if (!key) return null
    return legacy[key] ? <div className="pw-legacy">{key === 'leads' && <div className="pw-head"><div><h1>Lead desk</h1><p>Add, update and follow up on every lead.</p></div><div className="pw-tools"><button type="button" onClick={back}>Back to dashboard</button></div></div>}{legacy[key]}</div>
      : <p className="pw-empty">This section is not enabled for your account. Ask the Scorenow team to turn it on.</p>
  }

  let content: ReactNode
  switch (section) {
    case 'crm': content = <PartnerDashboard data={data} onOpenLeads={() => go(legacy.leads ? 'leads' : 'follow')} onOpen={go} />; break
    case 'profile': content = <PartnerProfile token={token} profile={profile} payout={payout} onPayoutSaved={setPayout} onBack={back} onToast={setToast} onRefundPolicy={() => setModal('refund')} />; break
    case 'feechart': content = <><div className="pw-head"><div><h1>Fees chart</h1><p>Service fees, GST and the commission you earn on each plan.</p></div><div className="pw-tools"><button type="button" onClick={back}>Back to dashboard</button></div></div><FeesChart onRefundPolicy={() => setModal('refund')} /></>; break
    case 'reports': content = <PartnerReports token={token} data={data} wallet={wallet} onBack={back} />; break
    case 'accounts': content = <PartnerAccounts token={token} data={data} payout={payout} onPayoutSaved={setPayout} wallet={wallet} onWallet={setWallet} onBack={back} onToast={setToast} onRefundPolicy={() => setModal('refund')} />; break
    case 'hub': content = <KnowledgeHub onBack={back} />; break
    case 'support': content = <PartnerSupport token={token} onBack={back} onToast={setToast} />; break
    case 'security': content = <PartnerSecurity token={token} onBack={back} onToast={setToast} />; break
    default: content = legacyFor(section)
  }

  const step = TUTORIAL_STEPS[tutorialStep]
  return (
    <div className={`pw${menuOpen ? ' menu-open' : ''}`} data-palette={palette}>
      {menuOpen && <button type="button" className="pw-scrim" aria-label="Close menu" onClick={() => setMenuOpen(false)} />}
      <aside className="pw-side" aria-label="Partner menu">
        <a className="pw-logo" href="/"><img src="/scorenow-logo-2026-transparent.png" alt="Scorenow – Improve your credit score" /></a>
        <button type="button" className="pw-me" onClick={() => go('profile')}>
          <div className="pw-avatar" aria-hidden="true">{initials(name)}</div>
          <small>{profile?.role === 'agent' ? 'Agent' : 'Partner'}</small><b>{name}</b><span>{adminId}</span>
        </button>
        {banner}
        <nav className="pw-nav" aria-label="Partner sections">
          {nav.map((item) => <button key={item.id} type="button" className={section === item.id || (section === 'leads' && item.id === 'crm') ? 'on' : ''} aria-current={section === item.id ? 'page' : undefined} onClick={() => go(item.id)}>{item.label}</button>)}
        </nav>
        <button type="button" className="pw-tuside" onClick={() => setModal('bills')}>Bill payments <span className="pw-tag">Soon</span></button>
        <button type="button" className="pw-tuside" onClick={() => { setTutorialStep(0); setModal('tutorial') }}>How to use</button>
        <button type="button" className="pw-tuside" onClick={() => setModal('follow')}>Follow &amp; support us</button>
        <button type="button" className="pw-tuside" onClick={() => setModal('logout')}>Log out</button>
        <div className="pw-wallet">
          <button type="button" className="pw-wtog" aria-expanded={walletOpen} onClick={() => setWalletOpen((o) => !o)}>Wallet<span>{walletOpen ? 'Hide' : 'Show'}</span></button>
          {walletOpen && <div style={{ marginTop: 10 }}>
            <small>Wallet balance</small>
            <div className="pw-bal">{balanceShown && wallet ? inr(wallet.balancePaise / 100) : '₹ ••••'}</div>
            <div className="pw-wb">
              <button type="button" onClick={() => setBalanceShown((s) => !s)}>{balanceShown ? 'Hide balance' : 'Check balance'}</button>
              <button type="button" className="pri" onClick={() => setModal('addMoney')}>Add money</button>
            </div>
            <h4>Recent activity</h4>
            {wallet?.transactions.length ? wallet.transactions.slice(0, 3).map((t) => <div className="pw-tx" key={t.id}><div>{t.description}<small>{formatDate(t.createdAt)}</small></div><span className={Number(t.amountPaise) >= 0 ? 'up' : 'dn'}>{Number(t.amountPaise) >= 0 ? '+' : '−'}{inr(Math.abs(Number(t.amountPaise)) / 100)}</span></div>)
              : <p className="pw-hint" style={{ color: 'rgba(255,255,255,.7)' }}>No activity yet.</p>}
          </div>}
        </div>
      </aside>

      <div className="pw-main">
        <div className="pw-mobile-top">
          <button type="button" aria-label="Open menu" aria-expanded={menuOpen} onClick={() => setMenuOpen(true)}>☰ Menu</button>
          <img src="/scorenow-logo-2026-transparent.png" alt="Scorenow" />
          <span />
        </div>
        <div className="pw-head" style={{ justifyContent: 'flex-end', marginBottom: 8 }}>
          <div className="pw-tools">
            <div className="pw-swatches" role="group" aria-label="Colour set">
              {PALETTES.map((p) => <button key={p.key} type="button" title={p.label} aria-label={p.label} aria-pressed={palette === p.key} style={{ background: p.swatch }} onClick={() => setPalette(p.key)} />)}
            </div>
            <Clock />
            <button type="button" className="pri" onClick={() => go('support')}>Raise a ticket</button>
            <button type="button" className="pw-iconbtn" aria-label={`Notifications, ${unread} unread`} aria-expanded={bellOpen} onClick={() => setBellOpen((o) => !o)}>
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M6 8a6 6 0 1 1 12 0c0 7 3 9 3 9H3s3-2 3-9" /><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0" /></svg>
              {unread > 0 && <em>{unread}</em>}
            </button>
            <button type="button" className="pw-profbtn" aria-label="My profile" onClick={() => go('profile')}>{initials(name)}</button>
          </div>
        </div>
        {content}
      </div>

      {bellOpen && <div className="pw-panel" role="dialog" aria-label="Notifications">
        <header><b>Notifications</b><button type="button" disabled={!unread} onClick={markAllRead}>Mark all read</button></header>
        <div className="pw-plist">
          {notifications.length ? notifications.map((n) => <button key={n.id} type="button" className={`pw-nit${seenIds.has(n.id) ? '' : ' un'}`} onClick={() => { setBellOpen(false); go(n.section === 'leads' && !legacy.leads ? 'crm' : n.section) }}>
            <i aria-hidden="true" /><span><b>{n.title}</b><span>{n.body}</span><small>{formatDate(n.at, n.at.length > 10)}</small></span>
          </button>) : <p className="pw-empty">You are all caught up.</p>}
        </div>
      </div>}

      <a className="pw-chatfab" href={SCORENOW_WHATSAPP} target="_blank" rel="noreferrer">💬 Live chat</a>
      {toast && <div className="pw-toast" role="status">{toast}</div>}

      {modal === 'bills' && <BillPayments onClose={() => setModal(null)} />}
      {modal === 'addMoney' && <AddMoneyDialog token={token} wallet={wallet} onClose={() => setModal(null)} onRefundPolicy={() => setModal('refund')} onDone={(w, text) => { setWallet(w); setModal(null); setToast(text) }} />}
      {modal === 'logout' && <Dialog title="Log out?" onClose={() => setModal(null)} actions={<><button type="button" onClick={() => setModal(null)}>Stay logged in</button><button type="button" className="pri" onClick={onSignOut}>Log out</button></>}>
        <p>You will be signed out of the partner portal. Anything not saved in this tab will be cleared.</p>
      </Dialog>}
      {modal === 'tutorial' && step && <Dialog title={`How to use · ${tutorialStep + 1} of ${TUTORIAL_STEPS.length}`} onClose={() => setModal(null)} actions={<>
        <button type="button" onClick={() => setModal(null)}>Close</button>
        <button type="button" disabled={tutorialStep === 0} onClick={() => setTutorialStep((s) => s - 1)}>Back</button>
        <button type="button" className="pri" onClick={() => tutorialStep === TUTORIAL_STEPS.length - 1 ? setModal(null) : setTutorialStep((s) => s + 1)}>{tutorialStep === TUTORIAL_STEPS.length - 1 ? 'Finish' : 'Next'}</button>
      </>}>
        <h3>{step.title}</h3>
        <ol>{step.steps.map((s) => <li key={s}>{s}</li>)}</ol>
        <button type="button" className="pw-lnk" onClick={() => { setModal(null); go(step.section) }}>Take me there</button>
      </Dialog>}
      {modal === 'follow' && <Dialog title="Follow & support Scorenow" onClose={() => setModal(null)} actions={<button type="button" onClick={() => setModal(null)}>Close</button>}>
        <h3>Follow and share our pages</h3>
        <p className="pw-hint">If you recommend Scorenow in a post, say that you are a Scorenow partner.</p>
        <div className="pw-chips">
          <a className="pw-btn" href="https://www.scorenow.in" target="_blank" rel="noreferrer">Website</a>
          <a className="pw-btn" href={SCORENOW_WHATSAPP} target="_blank" rel="noreferrer">WhatsApp</a>
          {['Facebook', 'Instagram', 'YouTube', 'LinkedIn', 'X (Twitter)'].map((s) => <button key={s} type="button" disabled>{s}: link not added</button>)}
        </div>
        <h3>Google reviews from customers</h3>
        <p className="pw-hint">Share the link with customers who have used our service, whatever their result. Do not offer a reward, ask only happy customers, ask for a particular rating or write a review for them. As a partner, please do not post a Google review yourself.</p>
        <button type="button" disabled>Review link not added</button>
        <h3>Your rating as a partner</h3>
        <p className="pw-hint">Tell us privately how we are doing.</p>
        <button type="button" className="pri" onClick={() => { setModal(null); go('support') }}>Give partner feedback</button>
      </Dialog>}
      {modal === 'refund' && <Dialog title="Refund Policy" size="mid" onClose={() => setModal(null)} actions={<button type="button" className="pri" onClick={() => setModal(null)}>Close</button>}>
        <p className="pw-notice info">Draft, pending approval. These terms are not yet in effect.</p>
        {REFUND_POLICY.map((part) => <div key={part.title}><h3>{part.title}</h3><ul>{part.points.map((p) => <li key={p}>{p}</li>)}</ul></div>)}
      </Dialog>}
    </div>
  )
}
