import { createPortal } from 'react-dom'
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { apiUrl } from './siteContent'
import './cms.css'

// Website CMS. Visitors see the published document; the owner's visual editor works on the draft.
// Text, links, images, hidden sections and theme are applied to the rendered page by key, so every
// existing page (public site, login screens, admin panels) is editable without per-page wiring.

export type CmsBlock = { id: string; type: string; props: Record<string, unknown> }
export type CmsPage = { slug: string; title: string; description: string; published: boolean; blocks: CmsBlock[] }
// A section added to an existing page, placed right after the section identified by `after`. path "*" = every page.
export type CmsInsert = { id: string; path: string; after: string; blocks: CmsBlock[] }
export type CmsDoc = {
  texts: Record<string, string>
  attrs: Record<string, string>
  images: Record<string, string>
  links: Record<string, string>
  hidden: Record<string, boolean>
  theme: { colors: Record<string, string>; fontFamily: string; radius: string }
  pages: CmsPage[]
  inserts: CmsInsert[]
  // Mobile app settings; edited in the superadmin "Mobile app" section and not used by the website.
  mobile?: unknown
}
export const EMPTY_DOC: CmsDoc = { texts: {}, attrs: {}, images: {}, links: {}, hidden: {}, theme: { colors: {}, fontFamily: '', radius: '' }, pages: [], inserts: [] }

const CACHE_KEY = 'scorenow-cms'
const EDIT_KEY = 'scorenow-cms-edit'
const RETURN_KEY = 'scorenow-cms-return'
const TOKEN_KEY = 'scorenow-admin-token'
export const THEME_COLORS: [string, string][] = [
  ['--navy', 'Dark text / navy'], ['--blue', 'Primary blue'], ['--blue-dark', 'Primary blue (dark)'], ['--sky', 'Light background'],
  ['--muted', 'Muted text'], ['--line', 'Borders'], ['--gold', 'Accent gold'], ['--green', 'Success green'], ['--violet', 'Accent violet'],
]
export const FONT_CHOICES = ['', 'Inter, sans-serif', 'Georgia, serif', 'Poppins, sans-serif', 'Roboto, sans-serif', 'system-ui, sans-serif', '"Trebuchet MS", sans-serif']
const TEXT_SKIP = new Set(['SCRIPT', 'STYLE', 'NOSCRIPT', 'TEXTAREA', 'INPUT', 'SELECT', 'OPTION', 'CODE', 'PRE'])
const ATTRS = ['placeholder', 'alt', 'title', 'aria-label']
const SECTION_SELECTOR = 'section, header, footer, article, aside, nav, li'

const safeUrl = (value: string) => value.trim() === '' || /^(\/(?!\/)|#|https?:\/\/|mailto:|tel:)/i.test(value.trim())
const isDoc = (value: unknown): value is CmsDoc => typeof value === 'object' && value !== null && 'texts' in value
const readCache = (): CmsDoc => {
  try {
    const parsed = JSON.parse(localStorage.getItem(CACHE_KEY) || 'null')
    return isDoc(parsed) ? { ...EMPTY_DOC, ...parsed } : EMPTY_DOC
  } catch { return EMPTY_DOC }
}

// Original (code-defined) values, so overrides can be undone and keys stay stable after a change.
const originalText = new WeakMap<Text, { orig: string; applied: string }>()
const originalAttr = new WeakMap<Element, Record<string, { orig: string; applied: string }>>()
const elementOf = (node: Node | null) => (node ? (node instanceof Element ? node : node.parentElement) : null)
// Editor UI and owner-added sections are never rewritten by text/link overrides.
const inCmsUi = (node: Node | null) => !!elementOf(node)?.closest('[data-cms-ui], [data-cms-insert]')

const textOf = (node: Text) => originalText.get(node)?.orig ?? node.nodeValue ?? ''
const firstTextKey = (element: Element) => {
  const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT)
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    const value = textOf(node as Text).trim()
    if (value && !TEXT_SKIP.has((node.parentElement as Element).tagName)) return value.slice(0, 50)
  }
  return ''
}
export const sectionKey = (element: Element) => `${element.tagName.toLowerCase()}|${(element.getAttribute('class') || '').split(/\s+/)[0]}|${firstTextKey(element)}`
export const currentPath = () => window.location.pathname.replace(/\/+$/, '') || '/'
const insertsForPath = (doc: CmsDoc) => { const path = currentPath(); return (doc.inserts || []).filter((insert) => insert.path === path || insert.path === '*') }
const insertContainers = new Map<string, HTMLDivElement>()
const containerFor = (id: string) => {
  let container = insertContainers.get(id)
  if (!container) { container = document.createElement('div'); container.dataset.cmsInsert = id; container.className = 'cms-insert'; insertContainers.set(id, container) }
  return container
}
// Owner-added sections live in containers placed after their anchor section; re-run whenever the page re-renders.
function placeInserts(doc: CmsDoc) {
  const wanted = insertsForPath(doc)
  const wantedIds = new Set(wanted.map((insert) => insert.id))
  insertContainers.forEach((container, id) => { if (!wantedIds.has(id) && container.isConnected) container.remove() })
  if (!wanted.length) return
  const anchors = new Map<string, Element>()
  document.body.querySelectorAll(SECTION_SELECTOR).forEach((element) => {
    if (inCmsUi(element)) return
    const key = sectionKey(element)
    if (!anchors.has(key)) anchors.set(key, element)
  })
  const lastPlaced = new Map<string, Element>()
  for (const insert of wanted) {
    const anchor = anchors.get(insert.after)
    const container = containerFor(insert.id)
    if (!anchor?.parentNode) { if (container.isConnected) container.remove(); continue }
    const previous = lastPlaced.get(insert.after) ?? anchor
    if (previous.nextSibling !== container) previous.after(container)
    lastPlaced.set(insert.after, container)
  }
}

function applyDoc(doc: CmsDoc, editing: boolean) {
  const root = document.body
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT)
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    const text = node as Text
    const parent = text.parentElement
    if (!parent || TEXT_SKIP.has(parent.tagName) || inCmsUi(text)) continue
    const current = text.nodeValue ?? ''
    let entry = originalText.get(text)
    // React rewrote the node since we last touched it, so the new value is the new original.
    if (!entry || entry.applied !== current) { entry = { orig: current, applied: current }; originalText.set(text, entry) }
    const key = entry.orig.trim()
    if (!key) continue
    const next = Object.prototype.hasOwnProperty.call(doc.texts, key) ? entry.orig.replace(key, doc.texts[key]) : entry.orig
    if (next !== current) { text.nodeValue = next }
    entry.applied = next
  }
  root.querySelectorAll<HTMLElement>('[placeholder], [alt], [title], [aria-label], a[href], img[src]').forEach((element) => {
    if (inCmsUi(element)) return
    const saved = originalAttr.get(element) || {}
    const set = (attr: string, map: Record<string, string>, prefix: string) => {
      const current = element.getAttribute(attr)
      if (current === null) return
      let entry = saved[attr]
      if (!entry || entry.applied !== current) { entry = { orig: current, applied: current }; saved[attr] = entry }
      const replacement = map[prefix + entry.orig]
      const next = replacement !== undefined && (attr !== 'href' && attr !== 'src' || safeUrl(replacement)) ? replacement : entry.orig
      if (next !== current) element.setAttribute(attr, next)
      entry.applied = next
    }
    ATTRS.forEach((attr) => set(attr, doc.attrs, `${attr}:`))
    if (element.tagName === 'A') set('href', doc.links, '')
    if (element.tagName === 'IMG') set('src', doc.images, '')
    originalAttr.set(element, saved)
  })
  root.querySelectorAll<HTMLElement>(SECTION_SELECTOR).forEach((element) => {
    if (inCmsUi(element)) return
    const hide = !!doc.hidden[sectionKey(element)]
    element.classList.toggle('cms-hidden', hide && !editing)
    element.classList.toggle('cms-ghost', hide && editing)
  })
}

function applyTheme(theme: CmsDoc['theme']) {
  const style = document.documentElement.style
  THEME_COLORS.forEach(([name]) => {
    if (theme.colors[name]) style.setProperty(name, theme.colors[name])
    else style.removeProperty(name)
  })
  let tag = document.getElementById('cms-theme') as HTMLStyleElement | null
  if (!tag) { tag = document.createElement('style'); tag.id = 'cms-theme'; document.head.appendChild(tag) }
  tag.textContent = theme.fontFamily ? `body, button, input, select, textarea { font-family: ${theme.fontFamily} !important; }` : ''
}

type CmsContextValue = { doc: CmsDoc; editing: boolean; ready: boolean }
const CmsContext = createContext<CmsContextValue>({ doc: EMPTY_DOC, editing: false, ready: false })
export const useCms = () => useContext(CmsContext)
export const findCmsPage = (doc: CmsDoc, pathname: string, editing: boolean) => {
  const slug = pathname.replace(/^\/+|\/+$/g, '')
  return doc.pages.find((page) => page.slug === slug && (page.published || editing)) || null
}

const authHeaders = (token: string, extra: Record<string, string> = {}) => ({ Authorization: `Bearer ${token}`, ...extra })

export function CmsProvider({ children }: { children: ReactNode }) {
  const [published, setPublished] = useState<CmsDoc>(readCache)
  const [draft, setDraft] = useState<CmsDoc | null>(null)
  const [ready, setReady] = useState(false)
  const [meta, setMeta] = useState({ dirty: false, saving: '' })
  const versionRef = useRef(-1)
  const token = sessionStorage.getItem(TOKEN_KEY) || ''
  const wantsEdit = sessionStorage.getItem(EDIT_KEY) === '1' && !!token
  const editing = draft !== null
  const doc = draft ?? published

  const load = useCallback(async () => {
    try {
      const response = await fetch(`${apiUrl}/api/cms`)
      if (!response.ok) return
      const body = await response.json() as { version: number; doc: CmsDoc | null }
      versionRef.current = body.version
      if (body.doc && isDoc(body.doc)) {
        setPublished({ ...EMPTY_DOC, ...body.doc })
        localStorage.setItem(CACHE_KEY, JSON.stringify(body.doc))
      }
    } catch { /* keep the cached copy */ } finally { setReady(true) }
  }, [])

  useEffect(() => { void load() }, [load])

  // Realtime: the server announces each publish, and every open tab refetches immediately.
  useEffect(() => {
    if (typeof EventSource === 'undefined') return
    const source = new EventSource(`${apiUrl}/api/cms/stream`)
    source.addEventListener('version', (event) => {
      const version = Number((event as MessageEvent).data)
      if (versionRef.current !== -1 && version !== versionRef.current) void load()
    })
    return () => source.close()
  }, [load])

  useEffect(() => {
    if (!wantsEdit) return
    fetch(`${apiUrl}/api/admin/cms`, { headers: authHeaders(token) })
      .then(async (response) => {
        if (!response.ok) { sessionStorage.removeItem(EDIT_KEY); return }
        const body = await response.json() as { draft: CmsDoc; hasUnpublishedChanges: boolean }
        // A duplicate response (StrictMode runs the effect twice) must not overwrite edits already made.
        setDraft((current) => current ?? { ...EMPTY_DOC, ...body.draft })
        setMeta((current) => (current.saving ? current : { dirty: body.hasUnpublishedChanges, saving: '' }))
      })
      .catch(() => sessionStorage.removeItem(EDIT_KEY))
  }, [wantsEdit, token])

  useEffect(() => { applyTheme(doc.theme) }, [doc.theme])

  useEffect(() => {
    let frame = 0
    const observer = new MutationObserver(() => {
      cancelAnimationFrame(frame)
      frame = requestAnimationFrame(run)
    })
    function run() {
      observer.disconnect()
      applyDoc(doc, editing)
      placeInserts(doc)
      observer.observe(document.body, { childList: true, subtree: true, characterData: true })
    }
    run()
    return () => { cancelAnimationFrame(frame); observer.disconnect() }
  }, [doc, editing])

  const saveTimer = useRef<number>(0)
  const update = useCallback((change: (current: CmsDoc) => CmsDoc) => {
    setDraft((current) => {
      if (!current) return current
      const next = change(current)
      window.clearTimeout(saveTimer.current)
      setMeta({ dirty: true, saving: 'Saving…' })
      saveTimer.current = window.setTimeout(async () => {
        const response = await fetch(`${apiUrl}/api/admin/cms/draft`, { method: 'PUT', headers: authHeaders(token, { 'Content-Type': 'application/json' }), body: JSON.stringify({ doc: next }) })
        setMeta({ dirty: true, saving: response.ok ? 'Draft saved' : 'Could not save — check the value' })
      }, 700)
      return next
    })
  }, [token])

  const value = useMemo(() => ({ doc, editing, ready }), [doc, editing, ready])
  return (
    <CmsContext.Provider value={value}>
      {children}
      {insertsForPath(doc).map((insert) => createPortal(<CmsBlocks page={insert} />, containerFor(insert.id), insert.id))}
      {editing && draft && <CmsEditorBar draft={draft} update={update} token={token} meta={meta} setMeta={setMeta} />}
    </CmsContext.Provider>
  )
}

export const startVisualEditor = (returnPath: string) => {
  sessionStorage.setItem(EDIT_KEY, '1')
  sessionStorage.setItem(RETURN_KEY, returnPath)
  window.location.href = '/'
}

const SITE_PAGES: [string, string][] = [
  ['/', 'Home'], ['/about', 'About'], ['/contact', 'Contact'], ['/help', 'Help center'], ['/security', 'Security'], ['/advertise', 'Advertise'],
  ['/business', 'Business'], ['/terms', 'Terms'], ['/privacy', 'Privacy'], ['/refund-policy', 'Refund policy'], ['/grievance', 'Grievance'],
  ['/dashboard', 'Customer login'], ['/superadmin', 'Superadmin login'], ['/admin', 'Admin login'], ['/partner', 'Partner login'], ['/legal', 'Legal team login'], ['/employee', 'Employee login'], ['/agent', 'Agent login'],
]

type EditorProps = { draft: CmsDoc; update: (change: (current: CmsDoc) => CmsDoc) => void; token: string; meta: { dirty: boolean; saving: string }; setMeta: (meta: { dirty: boolean; saving: string }) => void }
type Target = { x: number; y: number; text: Text | null; link: HTMLAnchorElement | null; image: HTMLImageElement | null; section: Element | null }

function CmsEditorBar({ draft, update, token, meta, setMeta }: EditorProps) {
  const [target, setTarget] = useState<Target | null>(null)
  const [themeOpen, setThemeOpen] = useState(false)
  const [sectionsOpen, setSectionsOpen] = useState<string | null>(null)
  const [message, setMessage] = useState('')
  const [browse, setBrowse] = useState(false)
  const browseRef = useRef(false)
  useEffect(() => { browseRef.current = browse; document.body.classList.toggle('cms-browsing', browse); if (browse) setTarget(null) }, [browse])

  useEffect(() => {
    const onClick = (event: MouseEvent) => {
      const element = event.target as Element | null
      if (!element || browseRef.current || element.closest('[data-cms-ui]')) return
      const insert = element.closest<HTMLElement>('[data-cms-insert]')
      if (insert) { event.preventDefault(); event.stopPropagation(); setTarget(null); setSectionsOpen(insert.dataset.cmsInsert || ''); return }
      if (inCmsUi(element)) return
      event.preventDefault()
      event.stopPropagation()
      let text: Text | null = null
      const range = (document as Document & { caretRangeFromPoint?: (x: number, y: number) => Range | null }).caretRangeFromPoint?.(event.clientX, event.clientY)
      if (range && range.startContainer.nodeType === Node.TEXT_NODE && element.contains(range.startContainer) && textOf(range.startContainer as Text).trim()) text = range.startContainer as Text
      if (!text) {
        const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT)
        for (let node = walker.nextNode(); node; node = walker.nextNode()) if (textOf(node as Text).trim() && !TEXT_SKIP.has((node.parentElement as Element).tagName)) { text = node as Text; break }
      }
      setTarget({ x: event.clientX, y: event.clientY, text, link: element.closest('a'), image: element.tagName === 'IMG' ? element as HTMLImageElement : element.querySelector('img'), section: element.closest(SECTION_SELECTOR) })
    }
    const block = (event: Event) => { if (!inCmsUi(event.target as Node) && !browseRef.current) event.preventDefault() }
    document.addEventListener('click', onClick, true)
    document.addEventListener('submit', block, true)
    document.body.classList.add('cms-editing')
    return () => { document.removeEventListener('click', onClick, true); document.removeEventListener('submit', block, true); document.body.classList.remove('cms-editing') }
  }, [])

  const barRef = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const bar = barRef.current
    if (!bar) return
    const sync = () => document.documentElement.style.setProperty('--cms-bar-h', `${bar.offsetHeight}px`)
    sync()
    const observer = new ResizeObserver(sync)
    observer.observe(bar)
    return () => observer.disconnect()
  }, [])

  const exit = () => {
    sessionStorage.removeItem(EDIT_KEY)
    window.location.href = sessionStorage.getItem(RETURN_KEY) || '/superadmin'
  }
  const call = async (path: string, body: unknown) => {
    const response = await fetch(`${apiUrl}/api/admin/cms/${path}`, { method: 'POST', headers: authHeaders(token, { 'Content-Type': 'application/json' }), body: JSON.stringify(body) })
    return response.ok
  }
  const publish = async () => {
    const note = window.prompt('Publish these changes to the live website?\nOptional note for the history:', '')
    if (note === null) return
    await new Promise((resolve) => setTimeout(resolve, 900))
    if (await call('publish', { note })) { setMeta({ dirty: false, saving: '' }); setMessage('Published — live now.') } else setMessage('Publish failed.')
  }
  const discard = async () => {
    if (!window.confirm('Throw away all unpublished changes?')) return
    if (await call('discard', {})) window.location.reload()
  }

  return (
    <div data-cms-ui className="cms-bar" ref={barRef}>
      <strong>Website editor</strong>
      <span className="cms-hint">Click any text, link, image or section to change it. Use Browse to move around admin and agent screens, then switch back to Edit.</span>
      <select value="" onChange={(event) => { if (event.target.value) window.location.href = event.target.value }} aria-label="Go to page">
        <option value="">Go to page…</option>
        {SITE_PAGES.map(([path, label]) => <option key={path} value={path}>{label}</option>)}
        {draft.pages.map((page) => <option key={page.slug} value={`/${page.slug}`}>{page.title} (custom)</option>)}
      </select>
      <button type="button" className={browse ? 'cms-primary' : ''} onClick={() => setBrowse((value) => !value)} title="Browse lets you use the page normally (switch admin sections, open tabs). Edit lets you click things to change them.">{browse ? 'Browsing — switch to Edit' : 'Editing — switch to Browse'}</button>
      <button type="button" onClick={() => setThemeOpen((open) => !open)}>Theme</button>
      <button type="button" onClick={() => setSectionsOpen((open) => (open === null ? '' : null))}>Added sections ({insertsForPath(draft).length})</button>
      <span className="cms-status">{message || meta.saving || (meta.dirty ? 'Unpublished changes' : 'Up to date')}</span>
      <button type="button" onClick={discard} disabled={!meta.dirty}>Discard</button>
      <button type="button" className="cms-primary" onClick={publish} disabled={!meta.dirty}>Publish</button>
      <button type="button" onClick={exit}>Exit</button>
      {themeOpen && <ThemePanel draft={draft} update={update} />}
      {sectionsOpen !== null && <InsertsPanel draft={draft} update={update} focus={sectionsOpen} close={() => setSectionsOpen(null)} />}
      {target && <CmsPopover key={`${target.x}-${target.y}`} target={target} draft={draft} update={update} token={token} close={() => setTarget(null)} onAddSection={(id) => setSectionsOpen(id)} />}
    </div>
  )
}

function ThemePanel({ draft, update }: Pick<EditorProps, 'draft' | 'update'>) {
  const setColor = (name: string, value: string) => update((current) => ({ ...current, theme: { ...current.theme, colors: { ...current.theme.colors, [name]: value } } }))
  const clearColor = (name: string) => update((current) => { const colors = { ...current.theme.colors }; delete colors[name]; return { ...current, theme: { ...current.theme, colors } } })
  return (
    <div className="cms-panel">
      <h4>Brand theme</h4>
      {THEME_COLORS.map(([name, label]) => (
        <label key={name}>
          <span>{label}</span>
          <input type="color" value={/^#[0-9a-f]{6}$/i.test(draft.theme.colors[name] || '') ? draft.theme.colors[name] : (getComputedStyle(document.documentElement).getPropertyValue(name).trim() || '#000000')} onChange={(event) => setColor(name, event.target.value)} />
          {draft.theme.colors[name] && <button type="button" onClick={() => clearColor(name)}>Reset</button>}
        </label>
      ))}
      <label>
        <span>Font</span>
        <select value={draft.theme.fontFamily} onChange={(event) => update((current) => ({ ...current, theme: { ...current.theme, fontFamily: event.target.value } }))}>
          {FONT_CHOICES.map((font) => <option key={font} value={font}>{font ? font.split(',')[0].replace(/"/g, '') : 'Default'}</option>)}
        </select>
      </label>
      <p className="cms-note">Logo: click the logo on any page and replace the image.</p>
    </div>
  )
}

function CmsPopover({ target, draft, update, token, close, onAddSection }: { target: Target; draft: CmsDoc; update: EditorProps['update']; token: string; close: () => void; onAddSection: (id: string) => void }) {
  const textKey = target.text ? textOf(target.text).trim() : ''
  const shownText = textKey && Object.prototype.hasOwnProperty.call(draft.texts, textKey) ? draft.texts[textKey] : textKey
  const [text, setText] = useState(shownText)
  const linkOrig = target.link ? originalAttr.get(target.link)?.href?.orig ?? target.link.getAttribute('href') ?? '' : ''
  const [link, setLink] = useState(target.link ? draft.links[linkOrig] ?? linkOrig : '')
  const imageOrig = target.image ? originalAttr.get(target.image)?.src?.orig ?? target.image.getAttribute('src') ?? '' : ''
  const [image, setImage] = useState(target.image ? draft.images[imageOrig] ?? imageOrig : '')
  const [error, setError] = useState('')
  const sectionId = target.section ? sectionKey(target.section) : ''
  const hidden = !!draft.hidden[sectionId]
  const style = { left: Math.min(target.x, window.innerWidth - 360), top: Math.min(target.y + 12, window.innerHeight - 420) }

  const save = () => {
    if (link && !safeUrl(link)) { setError('Links must start with /, #, https://, mailto: or tel:'); return }
    if (image && !safeUrl(image)) { setError('Image address must start with /, https:// or use Upload.'); return }
    update((current) => {
      const next = { ...current, texts: { ...current.texts }, links: { ...current.links }, images: { ...current.images } }
      if (textKey) { if (text.trim() && text !== textKey) next.texts[textKey] = text; else delete next.texts[textKey] }
      if (target.link) { if (link && link !== linkOrig) next.links[linkOrig] = link; else delete next.links[linkOrig] }
      if (target.image) { if (image && image !== imageOrig) next.images[imageOrig] = image; else delete next.images[imageOrig] }
      return next
    })
    close()
  }
  const toggleHidden = () => {
    update((current) => { const next = { ...current.hidden }; if (hidden) delete next[sectionId]; else next[sectionId] = true; return { ...current, hidden: next } })
    close()
  }
  const addSectionBelow = () => {
    if (!target.section) return
    const id = newBlockId()
    const insert: CmsInsert = { id, path: currentPath(), after: sectionId, blocks: [{ id: newBlockId(), type: 'text', props: { heading: 'New section', body: 'Write your text here.' } }] }
    update((current) => ({ ...current, inserts: [...(current.inserts || []), insert] }))
    close()
    onAddSection(id)
  }
  const upload = async (file: File | undefined) => {
    if (!file) return
    setError('Uploading…')
    const response = await fetch(`${apiUrl}/api/admin/cms/assets`, { method: 'POST', headers: authHeaders(token, { 'Content-Type': file.type, 'X-File-Name': file.name }), body: file })
    const body = await response.json().catch(() => ({})) as { url?: string; message?: string }
    if (response.ok && body.url) { setImage(`${apiUrl}${body.url}`); setError('') } else setError(body.message || 'Upload failed.')
  }

  return (
    <div className="cms-popover" style={style}>
      {target.text && <label><span>Text</span><textarea rows={Math.min(6, Math.max(2, Math.ceil(text.length / 38)))} value={text} onChange={(event) => setText(event.target.value)} /></label>}
      {target.link && <label><span>Link</span><input value={link} onChange={(event) => setLink(event.target.value)} /></label>}
      {target.image && (
        <label><span>Image</span><input value={image} onChange={(event) => setImage(event.target.value)} />
          <input type="file" accept="image/*" onChange={(event) => void upload(event.target.files?.[0])} />
        </label>
      )}
      {!target.text && !target.link && !target.image && <p className="cms-note">Nothing editable here — try the section options below.</p>}
      {error && <p className="cms-error">{error}</p>}
      <div className="cms-actions">
        <button type="button" className="cms-primary" onClick={save}>Apply</button>
        {target.section && <button type="button" onClick={toggleHidden}>{hidden ? 'Show section' : 'Hide section'}</button>}
        {target.section && <button type="button" onClick={addSectionBelow}>Add section below</button>}
        <button type="button" onClick={close}>Cancel</button>
      </div>
    </div>
  )
}

function InsertsPanel({ draft, update, focus, close }: { draft: CmsDoc; update: EditorProps['update']; focus: string; close: () => void }) {
  const [open, setOpen] = useState(focus)
  const inserts = insertsForPath(draft)
  const patch = (id: string, change: (insert: CmsInsert) => CmsInsert | null) => update((current) => ({
    ...current,
    inserts: (current.inserts || []).map((insert) => (insert.id === id ? change(insert) : insert)).filter((insert): insert is CmsInsert => insert !== null),
  }))
  return (
    <div className="cms-panel cms-panel-wide">
      <h4>Added sections on this page</h4>
      <p className="cms-note">To add one, click any section of the page and choose “Add section below”. Click an added section to edit it.</p>
      {inserts.length === 0 && <p className="cms-note">None yet.</p>}
      {inserts.map((insert, index) => (
        <div key={insert.id} className="cms-admin-block">
          <div className="cms-admin-row">
            <strong>Section {index + 1}</strong>
            <small>after “{insert.after.split('|')[2] || insert.after.split('|')[0]}”</small>
            <button type="button" onClick={() => setOpen(open === insert.id ? '' : insert.id)}>{open === insert.id ? 'Close' : 'Edit'}</button>
            <button type="button" onClick={() => window.confirm('Delete this section?') && patch(insert.id, () => null)}>Delete</button>
          </div>
          <label style={{ display: 'flex', fontWeight: 500 }}><input type="checkbox" style={{ width: 'auto', display: 'inline' }} checked={insert.path === '*'} onChange={(event) => patch(insert.id, (current) => ({ ...current, path: event.target.checked ? '*' : currentPath() }))} /> Show on every page that has this section</label>
          {open === insert.id && <BlockListEditor blocks={insert.blocks} onChange={(blocks) => patch(insert.id, (current) => ({ ...current, blocks }))} />}
        </div>
      ))}
      <div className="cms-actions"><button type="button" onClick={close}>Close</button></div>
    </div>
  )
}

// ---- Custom pages built from blocks ----

export const BLOCK_TYPES: Record<string, { label: string; fields: { key: string; label: string; multiline?: boolean }[]; items?: { key: string; label: string; multiline?: boolean }[]; itemsLabel?: string }> = {
  hero: { label: 'Hero banner', fields: [{ key: 'title', label: 'Title' }, { key: 'subtitle', label: 'Subtitle', multiline: true }, { key: 'ctaLabel', label: 'Button label' }, { key: 'ctaHref', label: 'Button link' }, { key: 'image', label: 'Image URL' }] },
  text: { label: 'Text section', fields: [{ key: 'heading', label: 'Heading' }, { key: 'body', label: 'Text (blank line = new paragraph)', multiline: true }] },
  cards: { label: 'Card grid', fields: [{ key: 'heading', label: 'Heading' }], itemsLabel: 'Card', items: [{ key: 'title', label: 'Title' }, { key: 'body', label: 'Text', multiline: true }, { key: 'href', label: 'Link (optional)' }] },
  faq: { label: 'FAQ', fields: [{ key: 'heading', label: 'Heading' }], itemsLabel: 'Question', items: [{ key: 'q', label: 'Question' }, { key: 'a', label: 'Answer', multiline: true }] },
  cta: { label: 'Call to action', fields: [{ key: 'title', label: 'Title' }, { key: 'body', label: 'Text', multiline: true }, { key: 'label', label: 'Button label' }, { key: 'href', label: 'Button link' }] },
  records: { label: 'Data list (from a collection)', fields: [{ key: 'heading', label: 'Heading' }, { key: 'collection', label: 'Collection slug (e.g. offers)' }] },
  image: { label: 'Image', fields: [{ key: 'src', label: 'Image URL' }, { key: 'alt', label: 'Alt text' }, { key: 'caption', label: 'Caption' }] },
}

const str = (value: unknown) => (typeof value === 'string' ? value : '')
const href = (value: unknown) => (safeUrl(str(value)) ? str(value) : '#')

function CollectionList({ slug, heading }: { slug: string; heading: string }) {
  const [items, setItems] = useState<Record<string, unknown>[]>([])
  useEffect(() => {
    if (!/^[a-z][a-z0-9_]{1,39}$/.test(slug)) return
    fetch(`${apiUrl}/api/data/${slug}`).then((response) => (response.ok ? response.json() : { items: [] })).then((body: { items: Record<string, unknown>[] }) => setItems(body.items)).catch(() => undefined)
  }, [slug])
  return (
    <section className="cms-cards">{heading && <h2>{heading}</h2>}
      <div>{items.map((item, index) => {
        const entries = Object.entries(item).filter(([key, value]) => key !== 'id' && ((typeof value === 'string' && value !== '') || typeof value === 'number'))
        const image = entries.find(([key, value]) => typeof value === 'string' && (/image|photo|logo|icon/i.test(key) || /\.(png|jpe?g|webp|gif|svg)(\?|$)|\/api\/cms\/assets\//i.test(value)) && safeUrl(value))
        const link = entries.find(([key, value]) => typeof value === 'string' && /link|url|href/i.test(key) && safeUrl(value))
        const others = entries.filter((entry) => entry !== image && entry !== link)
        // JSONB does not keep key order, so prefer a title-like field for the heading.
        const titleEntry = others.find(([key]) => /^(title|name|heading)$/i.test(key)) ?? others.find(([, value]) => typeof value === 'string' && value.length <= 80)
        const rest = others.filter((entry) => entry !== titleEntry)
        return (
          <article key={String(item.id ?? index)}>
            {image && <img src={String(image[1])} alt="" style={{ maxWidth: '100%', borderRadius: 10 }} />}
            {titleEntry && <h3>{String(titleEntry[1])}</h3>}
            {rest.map(([key, value]) => <p key={key}>{String(value)}</p>)}
            {link && <a href={String(link[1])}>Learn more →</a>}
          </article>
        )
      })}</div>
    </section>
  )
}

export function CmsBlocks({ page }: { page: Pick<CmsPage, 'blocks'> }) {
  return (
    <>
      {page.blocks.map((block) => {
        const p = block.props
        const items = Array.isArray(p.items) ? p.items as Record<string, unknown>[] : []
        switch (block.type) {
          case 'hero': return (
            <section key={block.id} className="cms-hero">
              <div><h1>{str(p.title)}</h1><p>{str(p.subtitle)}</p>{str(p.ctaLabel) && <a className="button button-primary" href={href(p.ctaHref)}>{str(p.ctaLabel)}</a>}</div>
              {str(p.image) && safeUrl(str(p.image)) && <img src={str(p.image)} alt="" />}
            </section>
          )
          case 'text': return (
            <section key={block.id} className="cms-text">{str(p.heading) && <h2>{str(p.heading)}</h2>}{str(p.body).split(/\n{2,}/).filter(Boolean).map((paragraph, index) => <p key={index}>{paragraph}</p>)}</section>
          )
          case 'cards': return (
            <section key={block.id} className="cms-cards">{str(p.heading) && <h2>{str(p.heading)}</h2>}
              <div>{items.map((item, index) => <article key={index}><h3>{str(item.title)}</h3><p>{str(item.body)}</p>{str(item.href) && <a href={href(item.href)}>Learn more →</a>}</article>)}</div>
            </section>
          )
          case 'faq': return (
            <section key={block.id} className="cms-faq">{str(p.heading) && <h2>{str(p.heading)}</h2>}
              {items.map((item, index) => <details key={index}><summary>{str(item.q)}</summary><p>{str(item.a)}</p></details>)}
            </section>
          )
          case 'cta': return (
            <section key={block.id} className="cms-cta"><h2>{str(p.title)}</h2><p>{str(p.body)}</p>{str(p.label) && <a className="button button-primary" href={href(p.href)}>{str(p.label)}</a>}</section>
          )
          case 'records': return <CollectionList key={block.id} slug={str(p.collection)} heading={str(p.heading)} />
          case 'image': return (
            <figure key={block.id} className="cms-image">{safeUrl(str(p.src)) && <img src={str(p.src)} alt={str(p.alt)} />}{str(p.caption) && <figcaption>{str(p.caption)}</figcaption>}</figure>
          )
          default: return null
        }
      })}
    </>
  )
}

export const newBlockId = () => Math.random().toString(36).slice(2, 10)

// Shared editor for a list of blocks (custom pages and sections added to existing pages).
export function BlockListEditor({ blocks, onChange }: { blocks: CmsBlock[]; onChange: (blocks: CmsBlock[]) => void }) {
  const [addType, setAddType] = useState('text')
  const patchBlock = (id: string, props: Record<string, unknown>) => onChange(blocks.map((block) => (block.id === id ? { ...block, props: { ...block.props, ...props } } : block)))
  const move = (index: number, dir: -1 | 1) => {
    const target = index + dir
    if (target < 0 || target >= blocks.length) return
    const next = [...blocks]
    ;[next[index], next[target]] = [next[target], next[index]]
    onChange(next)
  }
  return (
    <>
      {blocks.map((block, index) => {
        const spec = BLOCK_TYPES[block.type]
        if (!spec) return null
        const items = Array.isArray(block.props.items) ? block.props.items as Record<string, string>[] : []
        const setItems = (next: Record<string, string>[]) => patchBlock(block.id, { items: next })
        return (
          <div key={block.id} className="cms-admin-block">
            <div className="cms-admin-row"><strong>{spec.label}</strong>
              <button type="button" onClick={() => move(index, -1)}>↑</button><button type="button" onClick={() => move(index, 1)}>↓</button>
              <button type="button" onClick={() => onChange(blocks.filter((item) => item.id !== block.id))}>Remove</button></div>
            {spec.fields.map((field) => (
              <label key={field.key}>{field.label}
                {field.multiline ? <textarea rows={3} value={String(block.props[field.key] ?? '')} onChange={(event) => patchBlock(block.id, { [field.key]: event.target.value })} /> : <input value={String(block.props[field.key] ?? '')} onChange={(event) => patchBlock(block.id, { [field.key]: event.target.value })} />}
              </label>
            ))}
            {spec.items && (
              <>
                {items.map((item, itemIndex) => (
                  <div key={itemIndex} className="cms-admin-block">
                    {spec.items!.map((field) => (
                      <label key={field.key}>{spec.itemsLabel} {itemIndex + 1}: {field.label}
                        {field.multiline
                          ? <textarea rows={2} value={item[field.key] ?? ''} onChange={(event) => setItems(items.map((entry, i) => (i === itemIndex ? { ...entry, [field.key]: event.target.value } : entry)))} />
                          : <input value={item[field.key] ?? ''} onChange={(event) => setItems(items.map((entry, i) => (i === itemIndex ? { ...entry, [field.key]: event.target.value } : entry)))} />}
                      </label>
                    ))}
                    <button type="button" onClick={() => setItems(items.filter((_, i) => i !== itemIndex))}>Remove {spec.itemsLabel?.toLowerCase()}</button>
                  </div>
                ))}
                <button type="button" onClick={() => setItems([...items, {}])}>+ Add {spec.itemsLabel?.toLowerCase()}</button>
              </>
            )}
          </div>
        )
      })}
      <div className="cms-admin-row">
        <select value={addType} onChange={(event) => setAddType(event.target.value)} aria-label="Block type">{Object.entries(BLOCK_TYPES).map(([type, spec]) => <option key={type} value={type}>{spec.label}</option>)}</select>
        <button type="button" onClick={() => onChange([...blocks, { id: newBlockId(), type: addType, props: {} }])}>+ Add block</button>
      </div>
    </>
  )
}
