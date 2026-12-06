import { useCallback, useEffect, useState } from 'react'
import { apiUrl } from './siteContent'
import { AdminApiSettings } from './AdminApiSettings'
import { BLOCK_TYPES, startVisualEditor, type CmsBlock, type CmsDoc, type CmsPage } from './cms'

type AdminState = {
  draft: CmsDoc
  hasUnpublishedChanges: boolean
  version: number
  publishedAt: string | null
  history: { id: string; version: number; note: string | null; published_by: string | null; published_at: string }[]
}

const slugify = (value: string) => value.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60)
const newId = () => Math.random().toString(36).slice(2, 10)

export function AdminWebsiteEditor({ token }: { token: string }) {
  const [state, setState] = useState<AdminState | null>(null)
  const [pages, setPages] = useState<CmsPage[]>([])
  const [open, setOpen] = useState<string | null>(null)
  const [message, setMessage] = useState('')

  const headers = { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' }
  const load = useCallback(async () => {
    const response = await fetch(`${apiUrl}/api/admin/cms`, { headers })
    if (!response.ok) { setMessage('Only the owner (superadmin) can edit the website.'); return }
    const body = await response.json() as AdminState
    setState(body)
    setPages(body.draft.pages)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token])
  useEffect(() => { void load() }, [load])

  const savePages = async () => {
    if (!state) return
    const response = await fetch(`${apiUrl}/api/admin/cms/draft`, { method: 'PUT', headers, body: JSON.stringify({ doc: { ...state.draft, pages } }) })
    const body = await response.json().catch(() => ({})) as { message?: string }
    setMessage(response.ok ? 'Pages saved to the draft. Publish to make them live.' : body.message || 'Could not save.')
    if (response.ok) await load()
  }
  const act = async (path: string, body: unknown, done: string) => {
    const response = await fetch(`${apiUrl}/api/admin/cms/${path}`, { method: 'POST', headers, body: JSON.stringify(body) })
    setMessage(response.ok ? done : 'That action failed.')
    await load()
  }
  const publish = async () => {
    if (!window.confirm('Publish the draft to the live website now?')) return
    await act('publish', { note: window.prompt('Optional note for the history:', '') || '' }, 'Published — visitors see it immediately.')
  }

  const patchPage = (slug: string, change: (page: CmsPage) => CmsPage) => setPages((current) => current.map((page) => (page.slug === slug ? change(page) : page)))
  const patchBlock = (slug: string, id: string, props: Record<string, unknown>) => patchPage(slug, (page) => ({ ...page, blocks: page.blocks.map((block) => (block.id === id ? { ...block, props: { ...block.props, ...props } } : block)) }))
  const moveBlock = (slug: string, index: number, dir: -1 | 1) => patchPage(slug, (page) => {
    const blocks = [...page.blocks]
    const target = index + dir
    if (target < 0 || target >= blocks.length) return page
    ;[blocks[index], blocks[target]] = [blocks[target], blocks[index]]
    return { ...page, blocks }
  })
  const addPage = () => {
    const title = window.prompt('Page title (for example "Offers"):')?.trim()
    if (!title) return
    const slug = slugify(title)
    if (!slug || pages.some((page) => page.slug === slug)) { setMessage('Choose a different title — that address is empty or already used.'); return }
    setPages([...pages, { slug, title, description: '', published: true, blocks: [{ id: newId(), type: 'hero', props: { title, subtitle: '' } }] }])
    setOpen(slug)
  }

  if (!state) return <div className="cms-admin"><p>{message || 'Loading…'}</p></div>
  return (
    <div className="cms-admin">
      <div className="admin-heading"><span>WEBSITE</span><h1>Website editor</h1><p>Change any text, link, image, colour or page of the website. Edits stay in a draft until you publish, then every visitor sees them in real time.</p></div>
      <div className="cms-admin-card">
        <h3>Visual editor</h3>
        <p>Open the live website in edit mode: click any text, link, image or section on any page (public pages, login screens and portals) to change or hide it. Use Theme for colours and fonts.</p>
        <div className="cms-admin-row">
          <button className="button button-primary" type="button" onClick={() => startVisualEditor(window.location.pathname)}>Open visual editor</button>
          <button className="button" type="button" disabled={!state.hasUnpublishedChanges} onClick={publish}>Publish draft</button>
          <button className="button" type="button" disabled={!state.hasUnpublishedChanges} onClick={() => window.confirm('Discard all unpublished changes?') && void act('discard', {}, 'Draft discarded.')}>Discard draft</button>
        </div>
        <p>{state.hasUnpublishedChanges ? 'There are unpublished changes.' : 'Live site is up to date.'} Live version {state.version}{state.publishedAt ? ` · published ${new Date(state.publishedAt).toLocaleString('en-IN')}` : ''}.</p>
        {message && <p role="status"><strong>{message}</strong></p>}
      </div>

      <div className="cms-admin-card">
        <h3>Custom pages</h3>
        <p>Create new pages from blocks. They appear at the address shown and can be linked from anywhere in the visual editor.</p>
        <div className="cms-admin-row"><button className="button" type="button" onClick={addPage}>+ New page</button><button className="button button-primary" type="button" onClick={savePages}>Save pages to draft</button></div>
        {pages.length === 0 && <p>No custom pages yet.</p>}
        {pages.map((page) => (
          <div key={page.slug} className="cms-admin-block">
            <div className="cms-admin-row">
              <strong>{page.title}</strong><code>/{page.slug}</code>
              <label><input type="checkbox" checked={page.published} onChange={(event) => patchPage(page.slug, (current) => ({ ...current, published: event.target.checked }))} style={{ display: 'inline', width: 'auto' }} /> Published</label>
              <button type="button" onClick={() => setOpen(open === page.slug ? null : page.slug)}>{open === page.slug ? 'Close' : 'Edit blocks'}</button>
              <button type="button" onClick={() => window.confirm(`Delete ${page.title}?`) && setPages(pages.filter((item) => item.slug !== page.slug))}>Delete</button>
            </div>
            {open === page.slug && (
              <>
                <label>Page title<input value={page.title} onChange={(event) => patchPage(page.slug, (current) => ({ ...current, title: event.target.value }))} /></label>
                <label>Search description<input value={page.description} onChange={(event) => patchPage(page.slug, (current) => ({ ...current, description: event.target.value }))} /></label>
                {page.blocks.map((block, index) => {
                  const spec = BLOCK_TYPES[block.type]
                  if (!spec) return null
                  const items = Array.isArray(block.props.items) ? block.props.items as Record<string, string>[] : []
                  return (
                    <div key={block.id} className="cms-admin-block">
                      <div className="cms-admin-row"><strong>{spec.label}</strong>
                        <button type="button" onClick={() => moveBlock(page.slug, index, -1)}>↑</button><button type="button" onClick={() => moveBlock(page.slug, index, 1)}>↓</button>
                        <button type="button" onClick={() => patchPage(page.slug, (current) => ({ ...current, blocks: current.blocks.filter((item) => item.id !== block.id) }))}>Remove</button></div>
                      {spec.fields.map((field) => (
                        <label key={field.key}>{field.label}
                          {field.multiline ? <textarea rows={3} value={String(block.props[field.key] ?? '')} onChange={(event) => patchBlock(page.slug, block.id, { [field.key]: event.target.value })} /> : <input value={String(block.props[field.key] ?? '')} onChange={(event) => patchBlock(page.slug, block.id, { [field.key]: event.target.value })} />}
                        </label>
                      ))}
                      {spec.items && (
                        <>
                          {items.map((item, itemIndex) => (
                            <div key={itemIndex} className="cms-admin-block">
                              {spec.items!.map((field) => (
                                <label key={field.key}>{spec.itemsLabel} {itemIndex + 1}: {field.label}
                                  {field.multiline ? <textarea rows={2} value={item[field.key] ?? ''} onChange={(event) => patchBlock(page.slug, block.id, { items: items.map((entry, i) => (i === itemIndex ? { ...entry, [field.key]: event.target.value } : entry)) })} /> : <input value={item[field.key] ?? ''} onChange={(event) => patchBlock(page.slug, block.id, { items: items.map((entry, i) => (i === itemIndex ? { ...entry, [field.key]: event.target.value } : entry)) })} />}
                                </label>
                              ))}
                              <button type="button" onClick={() => patchBlock(page.slug, block.id, { items: items.filter((_, i) => i !== itemIndex) })}>Remove {spec.itemsLabel?.toLowerCase()}</button>
                            </div>
                          ))}
                          <button type="button" onClick={() => patchBlock(page.slug, block.id, { items: [...items, {}] })}>+ Add {spec.itemsLabel?.toLowerCase()}</button>
                        </>
                      )}
                    </div>
                  )
                })}
                <div className="cms-admin-row">
                  <select id={`add-${page.slug}`} defaultValue="text">{Object.entries(BLOCK_TYPES).map(([type, spec]) => <option key={type} value={type}>{spec.label}</option>)}</select>
                  <button type="button" onClick={() => {
                    const type = (document.getElementById(`add-${page.slug}`) as HTMLSelectElement).value
                    patchPage(page.slug, (current) => ({ ...current, blocks: [...current.blocks, { id: newId(), type, props: {} } as CmsBlock] }))
                  }}>+ Add block</button>
                </div>
              </>
            )}
          </div>
        ))}
      </div>

      <AdminApiSettings token={token} />

      <div className="cms-admin-card">
        <h3>Publish history</h3>
        {state.history.length === 0 ? <p>Nothing published yet.</p> : state.history.map((entry) => (
          <div key={entry.id} className="cms-admin-row">
            <span>v{entry.version} · {new Date(entry.published_at).toLocaleString('en-IN')} {entry.note ? `· ${entry.note}` : ''}</span>
            <button type="button" onClick={() => window.confirm('Load this earlier version into the draft? You can review it, then publish.') && void act(`restore/${entry.id}`, {}, 'Earlier version loaded into the draft — review and publish to revert.')}>Revert to this</button>
          </div>
        ))}
      </div>
    </div>
  )
}
