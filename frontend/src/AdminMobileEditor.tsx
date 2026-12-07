import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import { apiUrl } from './siteContent'
import { BlockListEditor, newBlockId, type CmsBlock, type CmsPage } from './cms'

// Superadmin editor for the mobile app. Settings live in the same draft as the website, so the
// existing Publish / Discard / Revert history covers both; the app picks up a publish in real time.

type HomeItem = { id: string; builtin: string; hidden: boolean; title: string; subtitle: string; blocks: CmsBlock[] }
type QuickAction = { id: string; label: string; icon: string; link: string }
type MobileTheme = { headingFont: string; bodyFont: string; textSize: string; brandColor: string; scoreCardColor: string; bannerColor: string; corners: string }
type Mobile = {
  theme: MobileTheme
  texts: Record<string, string>
  hidden: Record<string, boolean>
  announcement: { enabled: boolean; text: string; link: string; tone: 'info' | 'success' | 'warning' }
  maintenance: { enabled: boolean; message: string }
  update: { minVersion: string; latestVersion: string; message: string; androidUrl: string; iosUrl: string }
  contact: { phone: string; whatsapp: string; email: string }
  home: HomeItem[]
  quickActions: QuickAction[]
  pages: CmsPage[]
}

const EMPTY_THEME: MobileTheme = { headingFont: '', bodyFont: '', textSize: '', brandColor: '', scoreCardColor: '', bannerColor: '', corners: '' }
const EMPTY: Mobile = {
  theme: EMPTY_THEME,
  texts: {},
  hidden: {},
  announcement: { enabled: false, text: '', link: '', tone: 'info' },
  maintenance: { enabled: false, message: '' },
  update: { minVersion: '', latestVersion: '', message: '', androidUrl: '', iosUrl: '' },
  contact: { phone: '', whatsapp: '', email: '' },
  home: [],
  quickActions: [],
  pages: [],
}

// Keys must match MOBILE_HOME_SECTIONS (backend/src/cms.ts) and the Flutter Home screen.
const HOME_SECTIONS: { key: string; label: string; title?: string; subtitle?: string; note?: string }[] = [
  { key: 'quick_actions', label: 'Quick actions row' },
  { key: 'snapshot', label: 'Credit snapshot', title: 'Credit snapshot', note: 'Shown once the customer has a report' },
  { key: 'loans_cards', label: 'Loans & Cards', title: 'Loans & Cards' },
  { key: 'grow_money', label: 'Grow your money', title: 'Grow your money' },
  { key: 'build_score', label: 'Build Score banner' },
  { key: 'offers', label: 'Offer carousel' },
  { key: 'journey', label: 'Your credit journey', title: 'Your credit journey', subtitle: 'Four steps to a healthier credit profile', note: 'Shown until the first report' },
  { key: 'videos', label: 'Watch & learn videos', title: 'Watch & learn', subtitle: 'Credit basics in under a minute' },
  { key: 'guides', label: 'Credit guides', title: 'Credit guides' },
  { key: 'ask_neha', label: 'Ask Neha card' },
  { key: 'impact', label: 'Impact numbers' },
  { key: 'explore_more', label: 'Explore more by us', title: 'Explore more by us', subtitle: 'More ways Scorenow can help' },
  { key: 'trust_footer', label: 'Trust footer' },
]
const DEFAULT_HOME = (): HomeItem[] => HOME_SECTIONS.map((section) => ({ id: section.key, builtin: section.key, hidden: false, title: '', subtitle: '', blocks: [] }))

// Must match MOBILE_FONTS (backend/src/cms.ts) and the fonts bundled in the app.
const FONTS = ['Sora', 'Manrope', 'Poppins', 'Inter', 'Roboto', 'Montserrat', 'Nunito', 'Lato']
const COLORS: [keyof MobileTheme, string, string][] = [['brandColor', 'Main brand colour (buttons, links, highlights)', '#1747d6'], ['scoreCardColor', 'Home score card', '#1747d6'], ['bannerColor', 'Build Score banner', '#0c2a8a']]

const ICONS: [string, string][] = [['assistant', 'Neha assistant'], ['support', 'Help & support'], ['learn', 'Learn / book'], ['profile', 'Profile'], ['card', 'Credit card'], ['loan', 'Personal loan'], ['home_loan', 'Home loan'], ['business', 'Business'], ['deposit', 'Fixed deposit'], ['money', 'Money tips']]
const DEFAULT_ACTIONS: QuickAction[] = [
  { id: 'qa1', label: 'Ask Neha', icon: 'assistant', link: '/assistant' },
  { id: 'qa2', label: 'Help & Support', icon: 'support', link: '/support' },
  { id: 'qa3', label: 'Learn', icon: 'learn', link: '/guides' },
  { id: 'qa4', label: 'My Profile', icon: 'profile', link: '/profile' },
]
const APP_LINKS: [string, string][] = [
  ['/home', 'Home'], ['/credit-score', 'Credit score'], ['/build-score', 'Build score'], ['/payments', 'Plans & payments'], ['/profile', 'Profile'],
  ['/products', 'Loans'], ['/credit-cards', 'Credit cards'], ['/fixed-deposits', 'Fixed deposits'], ['/guides', 'Learn'], ['/reports', 'Reports'],
  ['/my-requests', 'My requests'], ['/support', 'Help & support'], ['/new-ticket', 'Raise a ticket'], ['/assistant', 'Ask Neha'], ['/expert-chat', 'Expert chat'], ['/notifications', 'Notifications'],
]

const slugify = (value: string) => value.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60)
const move = <T,>(list: T[], index: number, dir: -1 | 1) => {
  const target = index + dir
  if (target < 0 || target >= list.length) return list
  const next = [...list]
  ;[next[index], next[target]] = [next[target], next[index]]
  return next
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return <label className="mobile-field"><span>{label}</span>{children}</label>
}

export function AdminMobileEditor({ token }: { token: string }) {
  const [mobile, setMobile] = useState<Mobile | null>(null)
  const [meta, setMeta] = useState<{ hasUnpublishedChanges: boolean; version: number } | null>(null)
  const [dirty, setDirty] = useState(false)
  const [message, setMessage] = useState('')
  const [openItem, setOpenItem] = useState<string | null>(null)
  const [openPage, setOpenPage] = useState<string | null>(null)
  const [preview, setPreview] = useState<'home' | string>('home')
  const [editMode, setEditMode] = useState(true)
  const [selectedText, setSelectedText] = useState<string | null>(null)

  // The preview sticks just below the save bar, whose height changes with status messages.
  const barObserver = useRef<ResizeObserver | null>(null)
  const barRef = useCallback((element: HTMLDivElement | null) => {
    barObserver.current?.disconnect()
    if (!element) return
    barObserver.current = new ResizeObserver(() => element.parentElement?.style.setProperty('--mobile-bar-h', `${element.offsetHeight}px`))
    barObserver.current.observe(element)
  }, [])

  const headers = { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' }
  const load = useCallback(async () => {
    const response = await fetch(`${apiUrl}/api/admin/cms`, { headers })
    if (!response.ok) { setMessage('Only the owner (superadmin) can edit the mobile app.'); return }
    const body = await response.json() as { draft: { mobile?: Partial<Mobile> }; hasUnpublishedChanges: boolean; version: number }
    const draft = body.draft.mobile || {}
    setMobile({ ...EMPTY, ...draft, theme: { ...EMPTY_THEME, ...(draft.theme || {}) } } as Mobile)
    setMeta({ hasUnpublishedChanges: body.hasUnpublishedChanges, version: body.version })
    setDirty(false)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token])
  useEffect(() => { void load() }, [load])

  // The preview is the real Flutter app (built to /app-preview); it receives the unsaved draft over postMessage.
  const frameRef = useRef<HTMLIFrameElement | null>(null)
  const latest = useRef<{ mobile: Mobile | null; route: string; editMode: boolean }>({ mobile: null, route: '/home', editMode: true })
  const route = preview === 'home' ? '/home' : `/page/${preview}`
  const sendPreview = useCallback(() => {
    const { mobile: current, route: target, editMode: editing } = latest.current
    if (current) frameRef.current?.contentWindow?.postMessage({ type: 'scorenow-mobile-preview', mobile: current, route: target, editMode: editing }, window.location.origin)
  }, [])
  useEffect(() => {
    const onMessage = (event: MessageEvent) => {
      if (event.origin !== window.location.origin) return
      const data = event.data as { type?: string; kind?: string; text?: string; id?: string } | null
      if (data?.type === 'scorenow-mobile-preview-ready') sendPreview()
      if (data?.type !== 'scorenow-mobile-preview-select') return
      if (data.kind === 'text' && data.text) setSelectedText(data.text)
      if (data.kind === 'section' && data.id) {
        setSelectedText(null)
        setOpenItem(data.id)
        window.requestAnimationFrame(() => document.getElementById(`mobile-home-${data.id}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' }))
      }
    }
    window.addEventListener('message', onMessage)
    return () => window.removeEventListener('message', onMessage)
  }, [sendPreview])
  useEffect(() => {
    latest.current = { mobile, route, editMode }
    const timer = window.setTimeout(sendPreview, 250)
    return () => window.clearTimeout(timer)
  }, [mobile, route, editMode, sendPreview])

  if (!mobile || !meta) return <div className="cms-admin"><p>{message || 'Loading…'}</p></div>

  const update = (change: (current: Mobile) => Mobile) => { setMobile(change(mobile)); setDirty(true) }
  const set = <K extends keyof Mobile>(key: K, value: Partial<Mobile[K]>) => update((current) => ({ ...current, [key]: { ...(current[key] as object), ...value } }))
  const home = mobile.home.length ? mobile.home : DEFAULT_HOME()
  const actions = mobile.quickActions.length ? mobile.quickActions : DEFAULT_ACTIONS
  const setHome = (next: HomeItem[]) => update((current) => ({ ...current, home: next }))
  const patchHome = (id: string, value: Partial<HomeItem>) => setHome(home.map((item) => (item.id === id ? { ...item, ...value } : item)))
  const setActions = (next: QuickAction[]) => update((current) => ({ ...current, quickActions: next }))
  const patchPage = (slug: string, value: Partial<CmsPage>) => update((current) => ({ ...current, pages: current.pages.map((page) => (page.slug === slug ? { ...page, ...value } : page)) }))

  const save = async () => {
    const response = await fetch(`${apiUrl}/api/admin/cms/draft/mobile`, { method: 'PUT', headers, body: JSON.stringify({ mobile }) })
    const body = await response.json().catch(() => ({})) as { message?: string }
    if (!response.ok) { setMessage(body.message || 'Could not save.'); return false }
    setMessage('Saved to the draft. Publish to send it to the app.')
    await load()
    return true
  }
  const publish = async () => {
    if (dirty && !(await save())) return
    if (!window.confirm('Publish now? Open apps update within seconds. Unpublished website edits in the draft are published too.')) return
    const note = window.prompt('Optional note for the history:', '') || ''
    const response = await fetch(`${apiUrl}/api/admin/cms/publish`, { method: 'POST', headers, body: JSON.stringify({ note }) })
    setMessage(response.ok ? 'Published — the app updates in real time.' : 'Publish failed.')
    await load()
  }
  const saveAndPublish = async () => {
    if (dirty && !(await save())) return
    if (!window.confirm('Publish these changes to the app now? Open apps update within seconds. Unpublished website edits in the draft are published too.')) return
    const response = await fetch(`${apiUrl}/api/admin/cms/publish`, { method: 'POST', headers, body: JSON.stringify({ note: 'Mobile app editor' }) })
    setMessage(response.ok ? 'Done — your changes are live in the app.' : 'Publish failed.')
    await load()
  }
  const setText = (original: string, value: string) => update((current) => {
    const texts = { ...current.texts }
    if (value.trim() && value !== original) texts[original] = value
    else delete texts[original]
    return { ...current, texts }
  })
  const setHidden = (original: string, hide: boolean) => update((current) => {
    const hidden = { ...current.hidden }
    if (hide) hidden[original] = true
    else delete hidden[original]
    return { ...current, hidden }
  })
  const editedTexts = [...new Set([...Object.keys(mobile.texts), ...Object.keys(mobile.hidden)])]
  const discard = async () => {
    if (!window.confirm('Discard all unpublished changes (website and app)?')) return
    await fetch(`${apiUrl}/api/admin/cms/discard`, { method: 'POST', headers, body: '{}' })
    setMessage('Draft discarded.')
    await load()
  }
  const addCustomSection = () => {
    const id = newBlockId()
    setHome([...home, { id, builtin: '', hidden: false, title: '', subtitle: '', blocks: [{ id: newBlockId(), type: 'cta', props: { title: 'New section', body: 'Write your message here.', label: 'Open', href: '/credit-score' } }] }])
    setOpenItem(id)
  }
  const addPage = () => {
    const title = window.prompt('Screen title (for example "Festive offers"):')?.trim()
    if (!title) return
    const slug = slugify(title)
    if (!slug || mobile.pages.some((page) => page.slug === slug)) { setMessage('Choose a different title — that address is empty or already used.'); return }
    update((current) => ({ ...current, pages: [...current.pages, { slug, title, description: '', published: true, blocks: [{ id: newBlockId(), type: 'hero', props: { title, subtitle: '' } }] }] }))
    setOpenPage(slug)
    setPreview(slug)
  }

  return (
    <div className="cms-admin mobile-admin">
      <div className="admin-heading"><span>MOBILE APP</span><h1>Mobile app editor</h1><p>Control the Scorenow Android and iOS app without a new release: Home screen layout, quick actions, announcements, new screens, support contacts, maintenance and update prompts. Publish and the app updates in real time.</p></div>

      <div className="cms-admin-card mobile-sticky" ref={barRef}>
        <div className="cms-admin-row">
          <button className="button" type="button" onClick={() => void save()} disabled={!dirty}>Save to draft</button>
          <button className="button button-primary" type="button" onClick={() => void saveAndPublish()} disabled={!dirty && !meta.hasUnpublishedChanges}>Save &amp; publish</button>
          <button className="button" type="button" onClick={() => void publish()} disabled={!dirty && !meta.hasUnpublishedChanges}>Publish with note…</button>
          <button className="button" type="button" onClick={() => void discard()} disabled={!meta.hasUnpublishedChanges}>Discard draft</button>
          <span>{dirty ? 'Unsaved changes' : meta.hasUnpublishedChanges ? 'Draft has unpublished changes' : `Live version ${meta.version}`}</span>
        </div>
        {message && <p role="status"><strong>{message}</strong></p>}
      </div>

      <div className="mobile-layout">
        <div className="mobile-forms">
          <div className="cms-admin-card">
            <h3>Edited texts</h3>
            <p>Turn on "Click to edit" above the phone, then tap any text in the app to change or hide it. Tap a blue "✎ Section" tag to edit that Home section.</p>
            {editedTexts.length === 0 ? <p><small>No texts changed yet.</small></p> : editedTexts.map((original) => (
              <div key={original} className="cms-admin-row mobile-text-row">
                <span><s>{original}</s> → {mobile.hidden[original] ? <em>hidden</em> : <strong>{mobile.texts[original]}</strong>}</span>
                <button type="button" onClick={() => setSelectedText(original)}>Edit</button>
                <button type="button" onClick={() => { setText(original, ''); setHidden(original, false) }}>Undo</button>
              </div>
            ))}
          </div>

          <div className="cms-admin-card">
            <h3>Design</h3>
            <p>Fonts, text size, colours and corner style for the whole app. Leave a field on "Default" to keep the current look.</p>
            <div className="mobile-grid">
              <Field label="Heading font"><select value={mobile.theme.headingFont} onChange={(event) => set('theme', { headingFont: event.target.value })}><option value="">Default (Sora)</option>{FONTS.map((font) => <option key={font} value={font} style={{ fontFamily: font }}>{font}</option>)}</select></Field>
              <Field label="Body font"><select value={mobile.theme.bodyFont} onChange={(event) => set('theme', { bodyFont: event.target.value })}><option value="">Default (Manrope)</option>{FONTS.map((font) => <option key={font} value={font} style={{ fontFamily: font }}>{font}</option>)}</select></Field>
              <Field label="Text size"><select value={mobile.theme.textSize} onChange={(event) => set('theme', { textSize: event.target.value })}><option value="">Default (normal)</option><option value="small">Small</option><option value="normal">Normal</option><option value="large">Large</option></select></Field>
              <Field label="Corner style"><select value={mobile.theme.corners} onChange={(event) => set('theme', { corners: event.target.value })}><option value="">Default (rounded)</option><option value="sharp">Sharp</option><option value="rounded">Rounded</option><option value="extra">Extra rounded</option></select></Field>
            </div>
            <div className="mobile-grid">
              {COLORS.map(([key, label, fallback]) => (
                <Field key={key} label={label}>
                  <span className="mobile-color">
                    <input type="color" value={mobile.theme[key] || fallback} onChange={(event) => set('theme', { [key]: event.target.value })} />
                    <code>{mobile.theme[key] || 'Default'}</code>
                    {mobile.theme[key] && <button className="button" type="button" onClick={() => set('theme', { [key]: '' })}>Reset</button>}
                  </span>
                </Field>
              ))}
            </div>
          </div>

          <div className="cms-admin-card">
            <h3>App status</h3>
            <label className="mobile-check"><input type="checkbox" checked={mobile.maintenance.enabled} onChange={(event) => set('maintenance', { enabled: event.target.checked })} /> Maintenance mode — customers see a "we'll be back soon" screen</label>
            <Field label="Maintenance message"><textarea rows={2} value={mobile.maintenance.message} placeholder="We are upgrading Scorenow. Please check back in a few minutes." onChange={(event) => set('maintenance', { message: event.target.value })} /></Field>
            <div className="mobile-grid">
              <Field label="Minimum app version (older apps must update)"><input value={mobile.update.minVersion} placeholder="e.g. 1.0.0" onChange={(event) => set('update', { minVersion: event.target.value })} /></Field>
              <Field label="Latest app version (older apps get a reminder)"><input value={mobile.update.latestVersion} placeholder="e.g. 1.2.0" onChange={(event) => set('update', { latestVersion: event.target.value })} /></Field>
            </div>
            <Field label="Update message"><input value={mobile.update.message} placeholder="A new version of Scorenow is available." onChange={(event) => set('update', { message: event.target.value })} /></Field>
            <div className="mobile-grid">
              <Field label="Play Store link"><input value={mobile.update.androidUrl} placeholder="https://play.google.com/store/apps/details?id=…" onChange={(event) => set('update', { androidUrl: event.target.value })} /></Field>
              <Field label="App Store link"><input value={mobile.update.iosUrl} placeholder="https://apps.apple.com/…" onChange={(event) => set('update', { iosUrl: event.target.value })} /></Field>
            </div>
          </div>

          <div className="cms-admin-card">
            <h3>Announcement banner</h3>
            <p>Shown at the top of the Home screen. Customers can close it until you change the text.</p>
            <label className="mobile-check"><input type="checkbox" checked={mobile.announcement.enabled} onChange={(event) => set('announcement', { enabled: event.target.checked })} /> Show the banner</label>
            <Field label="Text"><input value={mobile.announcement.text} placeholder="Festive offer: 20% off Score Improvement this week" onChange={(event) => set('announcement', { text: event.target.value })} /></Field>
            <div className="mobile-grid">
              <Field label="Opens (optional)"><input list="mobile-links" value={mobile.announcement.link} placeholder="/payments or https://…" onChange={(event) => set('announcement', { link: event.target.value })} /></Field>
              <Field label="Colour"><select value={mobile.announcement.tone} onChange={(event) => set('announcement', { tone: event.target.value as Mobile['announcement']['tone'] })}><option value="info">Blue (information)</option><option value="success">Green (offer / good news)</option><option value="warning">Amber (important)</option></select></Field>
            </div>
          </div>

          <div className="cms-admin-card">
            <h3>Quick actions</h3>
            <p>The row of shortcuts under the score on Home (up to 8).</p>
            {actions.map((action, index) => (
              <div key={action.id} className="cms-admin-row">
                <input aria-label="Label" value={action.label} maxLength={24} onChange={(event) => setActions(actions.map((item) => (item.id === action.id ? { ...item, label: event.target.value } : item)))} />
                <select aria-label="Icon" value={action.icon} onChange={(event) => setActions(actions.map((item) => (item.id === action.id ? { ...item, icon: event.target.value } : item)))}>{ICONS.map(([key, label]) => <option key={key} value={key}>{label}</option>)}</select>
                <input aria-label="Opens" list="mobile-links" value={action.link} onChange={(event) => setActions(actions.map((item) => (item.id === action.id ? { ...item, link: event.target.value } : item)))} />
                <button type="button" onClick={() => setActions(move(actions, index, -1))}>↑</button>
                <button type="button" onClick={() => setActions(move(actions, index, 1))}>↓</button>
                <button type="button" onClick={() => setActions(actions.filter((item) => item.id !== action.id))} disabled={actions.length <= 1}>Remove</button>
              </div>
            ))}
            <div className="cms-admin-row">
              <button type="button" disabled={actions.length >= 8} onClick={() => setActions([...actions, { id: newBlockId(), label: 'New', icon: 'learn', link: '/guides' }])}>+ Add quick action</button>
              <button type="button" disabled={!mobile.quickActions.length} onClick={() => setActions([])}>Reset to app default</button>
            </div>
          </div>

          <div className="cms-admin-card">
            <h3>Home screen sections</h3>
            <p>Reorder, hide or rename the app's Home sections, and add your own sections anywhere in between.</p>
            {home.map((item, index) => {
              const spec = HOME_SECTIONS.find((section) => section.key === item.builtin)
              const name = spec ? spec.label : `Custom: ${String(item.blocks[0]?.props.title || item.blocks[0]?.props.heading || 'section')}`
              const editable = spec ? spec.title !== undefined : true
              return (
                <div key={item.id} id={`mobile-home-${item.id}`} className={`cms-admin-block${item.hidden ? ' mobile-hidden' : ''}${openItem === item.id ? ' mobile-selected' : ''}`}>
                  <div className="cms-admin-row">
                    <strong>{name}</strong>{spec?.note && <small>({spec.note})</small>}
                    <button type="button" onClick={() => setHome(move(home, index, -1))}>↑</button>
                    <button type="button" onClick={() => setHome(move(home, index, 1))}>↓</button>
                    <label className="mobile-check"><input type="checkbox" checked={!item.hidden} onChange={(event) => patchHome(item.id, { hidden: !event.target.checked })} /> Visible</label>
                    {editable && <button type="button" onClick={() => setOpenItem(openItem === item.id ? null : item.id)}>{openItem === item.id ? 'Close' : 'Edit'}</button>}
                    {!spec && <button type="button" onClick={() => window.confirm('Delete this section?') && setHome(home.filter((entry) => entry.id !== item.id))}>Delete</button>}
                  </div>
                  {openItem === item.id && spec && (
                    <div className="mobile-grid">
                      <Field label="Title (blank = default)"><input value={item.title} placeholder={spec.title} onChange={(event) => patchHome(item.id, { title: event.target.value })} /></Field>
                      {spec.subtitle !== undefined && <Field label="Subtitle (blank = default)"><input value={item.subtitle} placeholder={spec.subtitle} onChange={(event) => patchHome(item.id, { subtitle: event.target.value })} /></Field>}
                    </div>
                  )}
                  {openItem === item.id && !spec && <BlockListEditor blocks={item.blocks} onChange={(blocks) => patchHome(item.id, { blocks })} />}
                </div>
              )
            })}
            <div className="cms-admin-row">
              <button type="button" onClick={addCustomSection}>+ Add custom section</button>
              <button type="button" disabled={!mobile.home.length} onClick={() => window.confirm('Reset Home to the app default layout? Custom sections are removed.') && setHome([])}>Reset to app default</button>
            </div>
          </div>

          <div className="cms-admin-card">
            <h3>App screens</h3>
            <p>Create new screens from blocks. Link to them from quick actions, sections or the banner with <code>/page/&lt;address&gt;</code>.</p>
            <div className="cms-admin-row"><button type="button" onClick={addPage}>+ New screen</button></div>
            {mobile.pages.length === 0 && <p>No app screens yet.</p>}
            {mobile.pages.map((page) => (
              <div key={page.slug} className="cms-admin-block">
                <div className="cms-admin-row">
                  <strong>{page.title}</strong><code>/page/{page.slug}</code>
                  <label className="mobile-check"><input type="checkbox" checked={page.published} onChange={(event) => patchPage(page.slug, { published: event.target.checked })} /> Published</label>
                  <button type="button" onClick={() => { setOpenPage(openPage === page.slug ? null : page.slug); setPreview(page.slug) }}>{openPage === page.slug ? 'Close' : 'Edit blocks'}</button>
                  <button type="button" onClick={() => window.confirm(`Delete ${page.title}?`) && update((current) => ({ ...current, pages: current.pages.filter((item) => item.slug !== page.slug) }))}>Delete</button>
                </div>
                {openPage === page.slug && (
                  <>
                    <Field label="Screen title"><input value={page.title} onChange={(event) => patchPage(page.slug, { title: event.target.value })} /></Field>
                    <BlockListEditor blocks={page.blocks} onChange={(blocks) => patchPage(page.slug, { blocks })} />
                  </>
                )}
              </div>
            ))}
          </div>

          <div className="cms-admin-card">
            <h3>Support contacts</h3>
            <p>Used by every call, WhatsApp and email button in the app. Leave blank to keep the current ones.</p>
            <div className="mobile-grid">
              <Field label="Phone"><input value={mobile.contact.phone} placeholder="+91 91141 41011" onChange={(event) => set('contact', { phone: event.target.value })} /></Field>
              <Field label="WhatsApp (with country code)"><input value={mobile.contact.whatsapp} placeholder="919114141011" onChange={(event) => set('contact', { whatsapp: event.target.value })} /></Field>
              <Field label="Email"><input value={mobile.contact.email} placeholder="info@scorenow.in" onChange={(event) => set('contact', { email: event.target.value })} /></Field>
            </div>
          </div>
        </div>

        <aside className="mobile-preview-wrap">
          <div className="cms-admin-row">
            <select aria-label="Preview screen" value={preview} onChange={(event) => setPreview(event.target.value)}>
              <option value="home">Preview: Home</option>
              {mobile.pages.map((page) => <option key={page.slug} value={page.slug}>Preview: {page.title}</option>)}
            </select>
          </div>
          <div className="mobile-mode" role="group" aria-label="Preview mode">
            <button type="button" className={editMode ? 'active' : ''} onClick={() => setEditMode(true)}>✎ Click to edit</button>
            <button type="button" className={!editMode ? 'active' : ''} onClick={() => { setEditMode(false); setSelectedText(null) }}>☝ Use the app</button>
          </div>
          {selectedText !== null && (
            <div className="cms-admin-card mobile-text-editor">
              <div className="cms-admin-row"><strong>Edit text</strong><button className="button" type="button" onClick={() => setSelectedText(null)}>✕</button></div>
              <small>Original: {selectedText}</small>
              <textarea autoFocus rows={3} value={mobile.texts[selectedText] ?? selectedText} onChange={(event) => setText(selectedText, event.target.value)} />
              <div className="cms-admin-row">
                <label className="mobile-check"><input type="checkbox" checked={!!mobile.hidden[selectedText]} onChange={(event) => setHidden(selectedText, event.target.checked)} /> Hide this text</label>
                <button className="button" type="button" onClick={() => { setText(selectedText, ''); setHidden(selectedText, false) }}>Reset</button>
                <button className="button button-primary" type="button" onClick={() => { setSelectedText(null); void saveAndPublish() }} disabled={!dirty && !meta.hasUnpublishedChanges}>Save &amp; publish</button>
              </div>
              <small>Changes the text everywhere it appears in the app.</small>
            </div>
          )}
          <div className="mobile-phone" aria-label="App preview">
            <iframe ref={frameRef} className="mobile-phone-frame" src="/app-preview/index.html" title="Live app preview" onLoad={sendPreview} />
          </div>
          <p className="mobile-pv-note">The real app with your unsaved changes and a sample customer. Switch to "Use the app" to move between screens.</p>
        </aside>
      </div>

      <datalist id="mobile-links">
        {APP_LINKS.map(([path, label]) => <option key={path} value={path}>{label}</option>)}
        {mobile.pages.map((page) => <option key={page.slug} value={`/page/${page.slug}`}>{page.title} (app screen)</option>)}
      </datalist>
    </div>
  )
}
