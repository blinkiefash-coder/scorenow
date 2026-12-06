import { useCallback, useEffect, useState } from 'react'
import { apiUrl } from './siteContent'

type Integration = { key: string; label: string; group: string; secret: boolean; overridden: boolean; configured: boolean; value: string }
type Field = { key: string; label: string; type: 'text' | 'longtext' | 'number' | 'url' | 'image' | 'boolean' }
type Collection = { slug: string; name: string; fields: Field[]; isPublic: boolean }
type Webhook = { id: string; name: string; url: string; events: string[]; active: boolean; last_status: string | null; last_fired_at: string | null }
type ApiState = { integrations: Integration[]; collections: Collection[]; webhooks: Webhook[]; events: string[]; groups: string[] }
type Row = Record<string, unknown> & { id: string }

export function AdminApiSettings({ token }: { token: string }) {
  const [state, setState] = useState<ApiState | null>(null)
  const [message, setMessageState] = useState({ area: '', text: '' })
  const setMessage = (area: string, text: string) => setMessageState({ area, text })
  const status = (area: string) => message.area === area && message.text ? <p role="status"><strong>{message.text}</strong></p> : null
  const [drafts, setDrafts] = useState<Record<string, string>>({})
  const [openCollection, setOpenCollection] = useState<string | null>(null)
  const [rows, setRows] = useState<Row[]>([])
  const [editing, setEditing] = useState<Record<string, unknown> | null>(null)
  const [newCollection, setNewCollection] = useState({ slug: '', name: '', fields: 'title:text, description:longtext, link:url, image:image', isPublic: true })
  const [hook, setHook] = useState({ name: '', url: '', events: [] as string[] })

  const headers = { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' }
  const call = useCallback(async (method: string, path: string, body?: unknown) => {
    const response = await fetch(`${apiUrl}/api/admin/cms/api/${path}`, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) })
    const data = await response.json().catch(() => ({})) as Record<string, unknown> & { message?: string }
    if (!response.ok) { setMessage(path.split('/')[0], data.message || 'That did not work.'); return null }
    return data
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token])
  const load = useCallback(async () => {
    const response = await fetch(`${apiUrl}/api/admin/cms/api`, { headers })
    if (response.ok) setState(await response.json() as ApiState)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token])
  useEffect(() => { void load() }, [load])

  const loadRows = async (slug: string) => {
    const response = await fetch(`${apiUrl}/api/admin/cms/api/collections/${slug}/records`, { headers })
    setRows(response.ok ? (await response.json() as { items: Row[] }).items : [])
  }

  if (!state) return null
  const collection = state.collections.find((item) => item.slug === openCollection)

  const saveIntegration = async (key: string) => {
    if (!drafts[key]?.trim()) return
    if (await call('PUT', `integrations/${key}`, { value: drafts[key] })) { setDrafts({ ...drafts, [key]: '' }); setMessage('integrations', 'Saved. It applies immediately.'); await load() }
  }
  const createCollection = async () => {
    const fields = newCollection.fields.split(',').map((part) => part.trim()).filter(Boolean).map((part) => {
      const [key, type = 'text'] = part.split(':').map((value) => value.trim())
      return { key, label: key.charAt(0).toUpperCase() + key.slice(1), type }
    })
    if (await call('PUT', 'collections', { ...newCollection, fields })) { setMessage('collections', 'Collection created.'); setNewCollection({ ...newCollection, slug: '', name: '' }); await load() }
  }
  const saveRecord = async () => {
    if (!collection || !editing) return
    if (await call('POST', `collections/${collection.slug}/records`, { id: editing.id, data: editing })) { setEditing(null); await loadRows(collection.slug); setMessage('collections', 'Record saved.') }
  }
  const createHook = async () => {
    const result = await call('POST', 'webhooks', hook)
    if (result) { window.alert(`Webhook created.\n\nSigning secret (shown once — use it to verify the X-Scorenow-Signature header):\n${String(result.secret)}`); setHook({ name: '', url: '', events: [] }); await load() }
  }

  return (
    <>
      <div className="cms-admin-card">
        <h3>API & integrations</h3>
        <p>Replace provider settings without a redeploy. Changes apply immediately and are recorded in the audit log. Secret values are stored encrypted and are never shown again — leave blank to keep the current one. <strong>A wrong payment or bureau key stops those features, so change them carefully.</strong></p>
        <p>Website → API address: <code>{apiUrl}</code> (fixed when the site is built, because the site needs it to load this panel).</p>
        {status('integrations')}
        {state.groups.map((group) => (
          <div key={group} className="cms-admin-block">
            <strong>{group}</strong>
            {state.integrations.filter((item) => item.group === group).map((item) => (
              <div key={item.key} className="cms-admin-row">
                <span style={{ flex: '1 1 220px' }}>{item.label}<br /><small>{item.overridden ? 'Set from this panel' : item.configured ? 'Using server setting' : 'Not configured'}{!item.secret && item.value ? ` · ${item.value}` : ''}</small></span>
                <input type={item.secret ? 'password' : 'text'} autoComplete="off" placeholder={item.secret ? 'New secret value' : 'New value'} value={drafts[item.key] ?? ''} onChange={(event) => setDrafts({ ...drafts, [item.key]: event.target.value })} />
                <button type="button" onClick={() => void saveIntegration(item.key)}>Save</button>
                {item.overridden && <button type="button" onClick={() => window.confirm('Go back to the server setting?') && void call('DELETE', `integrations/${item.key}`).then(load)}>Reset</button>}
              </div>
            ))}
          </div>
        ))}
      </div>

      <div className="cms-admin-card">
        <h3>Data collections (your own APIs)</h3>
        {status('collections')}
        <p>Create a list of anything (offers, banners, partners…). Each collection gets a public read endpoint <code>{apiUrl}/api/data/&lt;slug&gt;</code> that the website, custom pages and the mobile app can use.</p>
        <div className="cms-admin-row">
          <input placeholder="slug (e.g. offers)" value={newCollection.slug} onChange={(event) => setNewCollection({ ...newCollection, slug: event.target.value })} />
          <input placeholder="Name" value={newCollection.name} onChange={(event) => setNewCollection({ ...newCollection, name: event.target.value })} />
          <input placeholder="fields: key:type, … (text, longtext, number, url, image, boolean)" value={newCollection.fields} onChange={(event) => setNewCollection({ ...newCollection, fields: event.target.value })} />
          <label><input type="checkbox" checked={newCollection.isPublic} onChange={(event) => setNewCollection({ ...newCollection, isPublic: event.target.checked })} style={{ flex: 'none' }} /> Public</label>
          <button type="button" onClick={() => void createCollection()}>Create</button>
        </div>
        {state.collections.map((item) => (
          <div key={item.slug} className="cms-admin-block">
            <div className="cms-admin-row">
              <strong>{item.name}</strong><code>/api/data/{item.slug}</code><span>{item.isPublic ? 'public' : 'private'}</span>
              <button type="button" onClick={() => { const next = openCollection === item.slug ? null : item.slug; setOpenCollection(next); setEditing(null); if (next) void loadRows(next) }}>{openCollection === item.slug ? 'Close' : 'Manage records'}</button>
              <button type="button" onClick={() => window.confirm(`Delete ${item.name} and all its records?`) && void call('DELETE', `collections/${item.slug}`).then(load)}>Delete</button>
            </div>
            {openCollection === item.slug && (
              <>
                {rows.map((row) => (
                  <div key={row.id} className="cms-admin-row">
                    <span style={{ flex: '1 1 240px' }}>{String(row[item.fields[0].key] ?? row.id)}</span>
                    <button type="button" onClick={() => setEditing(row)}>Edit</button>
                    <button type="button" onClick={() => window.confirm('Delete this record?') && void call('DELETE', `collections/${item.slug}/records/${row.id}`).then(() => loadRows(item.slug))}>Delete</button>
                  </div>
                ))}
                {!editing && <button type="button" onClick={() => setEditing({})}>+ Add record</button>}
                {editing && (
                  <div className="cms-admin-block">
                    {item.fields.map((field) => (
                      <label key={field.key}>{field.label}
                        {field.type === 'boolean'
                          ? <input type="checkbox" checked={editing[field.key] === true} onChange={(event) => setEditing({ ...editing, [field.key]: event.target.checked })} style={{ width: 'auto' }} />
                          : field.type === 'longtext'
                            ? <textarea rows={3} value={String(editing[field.key] ?? '')} onChange={(event) => setEditing({ ...editing, [field.key]: event.target.value })} />
                            : <input type={field.type === 'number' ? 'number' : 'text'} value={String(editing[field.key] ?? '')} onChange={(event) => setEditing({ ...editing, [field.key]: event.target.value })} />}
                      </label>
                    ))}
                    <div className="cms-admin-row"><button type="button" className="button button-primary" onClick={() => void saveRecord()}>Save record</button><button type="button" onClick={() => setEditing(null)}>Cancel</button></div>
                  </div>
                )}
              </>
            )}
          </div>
        ))}
      </div>

      <div className="cms-admin-card">
        <h3>Webhooks (call external APIs on events)</h3>
        {status('webhooks')}
        <p>Scorenow sends a signed POST to your URL when something happens. Payloads contain IDs only, never customer details. HTTPS public URLs only.</p>
        <div className="cms-admin-row">
          <input placeholder="Name" value={hook.name} onChange={(event) => setHook({ ...hook, name: event.target.value })} />
          <input placeholder="https://example.com/hook" value={hook.url} onChange={(event) => setHook({ ...hook, url: event.target.value })} />
        </div>
        <div className="cms-admin-row">
          {state.events.map((event) => (
            <label key={event}><input type="checkbox" style={{ flex: 'none' }} checked={hook.events.includes(event)} onChange={(change) => setHook({ ...hook, events: change.target.checked ? [...hook.events, event] : hook.events.filter((item) => item !== event) })} /> {event}</label>
          ))}
          <button type="button" onClick={() => void createHook()}>Add webhook</button>
        </div>
        {state.webhooks.map((item) => (
          <div key={item.id} className="cms-admin-row">
            <span style={{ flex: '1 1 260px' }}><strong>{item.name}</strong> · {item.events.join(', ')}<br /><small>{item.url} · {item.last_status || 'never fired'}</small></span>
            <button type="button" onClick={() => void call('POST', `webhooks/${item.id}/test`).then((result) => { setMessage('webhooks', `Test: ${String(result?.status ?? 'failed')}`); return load() })}>Send test</button>
            <button type="button" onClick={() => void call('PATCH', `webhooks/${item.id}`, { active: !item.active }).then(load)}>{item.active ? 'Pause' : 'Resume'}</button>
            <button type="button" onClick={() => window.confirm('Delete this webhook?') && void call('DELETE', `webhooks/${item.id}`).then(load)}>Delete</button>
          </div>
        ))}
      </div>
    </>
  )
}
