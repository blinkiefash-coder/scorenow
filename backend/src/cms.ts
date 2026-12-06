import { randomUUID } from "node:crypto";
import { pool } from "./database.js";

// Website CMS: one document with a draft and a published copy. Publishing snapshots the previous
// published copy so the owner can revert. The public site only ever reads the published copy.

export type CmsBlock = { id: string; type: string; props: Record<string, unknown> };
export type CmsPage = { slug: string; title: string; description: string; published: boolean; blocks: CmsBlock[] };
// A section added to an existing page, placed right after the section identified by `after`. path "*" = every page.
export type CmsInsert = { id: string; path: string; after: string; blocks: CmsBlock[] };

export type CmsDoc = {
  texts: Record<string, string>;
  attrs: Record<string, string>;
  images: Record<string, string>;
  links: Record<string, string>;
  hidden: Record<string, boolean>;
  theme: { colors: Record<string, string>; fontFamily: string; radius: string };
  pages: CmsPage[];
  inserts: CmsInsert[];
};

export const EMPTY_CMS_DOC: CmsDoc = { texts: {}, attrs: {}, images: {}, links: {}, hidden: {}, theme: { colors: {}, fontFamily: "", radius: "" }, pages: [], inserts: [] };

export const MAX_CMS_BYTES = 1_500_000;
export const MAX_ASSET_BYTES = 1_500_000;
const ASSET_MIME = new Set(["image/png", "image/jpeg", "image/webp", "image/svg+xml", "image/gif", "image/x-icon", "image/vnd.microsoft.icon"]);
const COLOR_KEYS = /^--[a-z0-9-]{1,40}$/;
const SAFE_COLOR = /^(#[0-9a-fA-F]{3,8}|rgba?\([\d\s.,%]+\)|hsla?\([\d\s.,%]+\)|[a-zA-Z]{3,20})$/;
const SAFE_FONT = /^[\w\s,'"-]{0,200}$/;
const SAFE_SLUG = /^[a-z0-9]+(-[a-z0-9]+)*$/;
const RESERVED_SLUGS = new Set(["admin", "superadmin", "partner", "legal", "employee", "agent", "dashboard", "api", "assets"]);

const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === "object" && value !== null && !Array.isArray(value);

// A stored link may be a relative path, an anchor, or http(s)/mailto/tel. Anything else (javascript:, data:) is rejected.
export const safeUrl = (value: string) => /^(\/(?!\/)|#|https?:\/\/|mailto:|tel:)/i.test(value.trim()) || value.trim() === "";

const stringMap = (value: unknown, label: string, maxKey: number, maxValue: number, check?: (value: string) => boolean): { ok: true; value: Record<string, string> } | { ok: false; error: string } => {
  if (value === undefined) return { ok: true, value: {} };
  if (!isRecord(value)) return { ok: false, error: `${label} must be an object.` };
  const out: Record<string, string> = {};
  for (const [key, item] of Object.entries(value)) {
    if (typeof item !== "string" || key.length > maxKey || item.length > maxValue) return { ok: false, error: `${label} has an invalid entry.` };
    if (check && !check(item)) return { ok: false, error: `${label} has an unsafe value.` };
    out[key] = item;
  }
  return { ok: true, value: out };
};

const normaliseBlock = (value: unknown): CmsBlock | null => {
  if (!isRecord(value) || typeof value.type !== "string" || value.type.length > 30) return null;
  const props = isRecord(value.props) ? value.props : {};
  return { id: typeof value.id === "string" && value.id.length <= 60 ? value.id : randomUUID(), type: value.type, props };
};

export const validateCmsDoc = (input: unknown): { ok: true; value: CmsDoc } | { ok: false; error: string } => {
  if (!isRecord(input)) return { ok: false, error: "Content must be an object." };
  if (JSON.stringify(input).length > MAX_CMS_BYTES) return { ok: false, error: "Website content is too large." };
  const texts = stringMap(input.texts, "Texts", 600, 4000);
  const attrs = stringMap(input.attrs, "Attributes", 700, 1000);
  const images = stringMap(input.images, "Images", 500, 600, safeUrl);
  const links = stringMap(input.links, "Links", 500, 600, safeUrl);
  for (const result of [texts, attrs, images, links]) if (!result.ok) return result;
  const hidden: Record<string, boolean> = {};
  if (input.hidden !== undefined) {
    if (!isRecord(input.hidden)) return { ok: false, error: "Hidden must be an object." };
    for (const [key, item] of Object.entries(input.hidden)) {
      if (key.length > 400) return { ok: false, error: "Hidden has an invalid entry." };
      if (item === true) hidden[key] = true;
    }
  }
  const themeInput = isRecord(input.theme) ? input.theme : {};
  const colors: Record<string, string> = {};
  if (themeInput.colors !== undefined) {
    if (!isRecord(themeInput.colors)) return { ok: false, error: "Theme colours must be an object." };
    for (const [key, item] of Object.entries(themeInput.colors)) {
      if (!COLOR_KEYS.test(key) || typeof item !== "string" || !SAFE_COLOR.test(item.trim())) return { ok: false, error: `Invalid theme colour ${key}.` };
      colors[key] = item.trim();
    }
  }
  const fontFamily = typeof themeInput.fontFamily === "string" ? themeInput.fontFamily.trim() : "";
  const radius = typeof themeInput.radius === "string" ? themeInput.radius.trim() : "";
  if (!SAFE_FONT.test(fontFamily)) return { ok: false, error: "Invalid font family." };
  if (radius && !/^\d{1,2}(px|rem)$/.test(radius)) return { ok: false, error: "Invalid corner radius." };
  const pages: CmsPage[] = [];
  if (input.pages !== undefined) {
    if (!Array.isArray(input.pages) || input.pages.length > 50) return { ok: false, error: "Pages must be a list of up to 50 pages." };
    const seen = new Set<string>();
    for (const page of input.pages) {
      if (!isRecord(page) || typeof page.slug !== "string" || !SAFE_SLUG.test(page.slug) || page.slug.length > 60 || RESERVED_SLUGS.has(page.slug) || seen.has(page.slug)) {
        return { ok: false, error: "Each page needs a unique slug using lowercase letters, numbers and hyphens." };
      }
      if (typeof page.title !== "string" || !page.title.trim() || page.title.length > 160) return { ok: false, error: "Each page needs a title." };
      if (!Array.isArray(page.blocks) || page.blocks.length > 80) return { ok: false, error: "A page can have up to 80 blocks." };
      seen.add(page.slug);
      pages.push({
        slug: page.slug,
        title: page.title.trim(),
        description: typeof page.description === "string" ? page.description.slice(0, 300) : "",
        published: page.published !== false,
        blocks: page.blocks.map(normaliseBlock).filter((block): block is CmsBlock => block !== null),
      });
    }
  }
  const inserts: CmsInsert[] = [];
  if (input.inserts !== undefined) {
    if (!Array.isArray(input.inserts) || input.inserts.length > 100) return { ok: false, error: "Added sections must be a list of up to 100." };
    for (const insert of input.inserts) {
      if (!isRecord(insert) || typeof insert.path !== "string" || !/^(\*|\/[A-Za-z0-9\-_/.]{0,200})$/.test(insert.path) || typeof insert.after !== "string" || !insert.after || insert.after.length > 400) {
        return { ok: false, error: "An added section has an invalid page or position." };
      }
      if (!Array.isArray(insert.blocks) || insert.blocks.length > 30) return { ok: false, error: "An added section can have up to 30 blocks." };
      inserts.push({
        id: typeof insert.id === "string" && insert.id.length <= 60 ? insert.id : randomUUID(),
        path: insert.path,
        after: insert.after,
        blocks: insert.blocks.map(normaliseBlock).filter((block): block is CmsBlock => block !== null),
      });
    }
  }
  return { ok: true, value: { texts: texts.ok ? texts.value : {}, attrs: attrs.ok ? attrs.value : {}, images: images.ok ? images.value : {}, links: links.ok ? links.value : {}, hidden, theme: { colors, fontFamily, radius }, pages, inserts } };
};

export const ensureCmsTables = async () => {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS cms_state (
      id INTEGER PRIMARY KEY DEFAULT 1 CHECK (id = 1),
      draft JSONB NOT NULL,
      published JSONB NOT NULL,
      version INTEGER NOT NULL DEFAULT 0,
      draft_updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      draft_updated_by TEXT,
      published_at TIMESTAMPTZ,
      published_by TEXT
    )
  `);
  await pool.query(`
    CREATE TABLE IF NOT EXISTS cms_versions (
      id BIGSERIAL PRIMARY KEY,
      version INTEGER NOT NULL,
      doc JSONB NOT NULL,
      note TEXT,
      published_by TEXT,
      published_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `);
  await pool.query(`
    CREATE TABLE IF NOT EXISTS cms_assets (
      id UUID PRIMARY KEY,
      name TEXT NOT NULL,
      mime TEXT NOT NULL,
      data BYTEA NOT NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      created_by TEXT
    )
  `);
  await pool.query(`INSERT INTO cms_state (id, draft, published) VALUES (1, $1, $1) ON CONFLICT (id) DO NOTHING`, [JSON.stringify(EMPTY_CMS_DOC)]);
};

type StateRow = { draft: CmsDoc; published: CmsDoc; version: number; draft_updated_at: string; draft_updated_by: string | null; published_at: string | null; published_by: string | null };

const readState = async () => {
  const { rows } = await pool.query<StateRow>(`SELECT draft, published, version, draft_updated_at, draft_updated_by, published_at, published_by FROM cms_state WHERE id = 1`);
  return rows[0];
};

// Stored documents are re-validated on read, so a bad row falls back to an empty document instead of breaking the site.
const safeDoc = (stored: unknown): CmsDoc => {
  const result = validateCmsDoc(stored);
  return result.ok ? result.value : EMPTY_CMS_DOC;
};

export const getPublishedCms = async () => {
  const state = await readState();
  return { version: state.version, doc: safeDoc(state.published) };
};

export const getCmsVersion = async () => {
  const { rows } = await pool.query<{ version: number }>(`SELECT version FROM cms_state WHERE id = 1`);
  return rows[0]?.version ?? 0;
};

export const getCmsAdminState = async () => {
  const state = await readState();
  const { rows } = await pool.query<{ id: string; version: number; note: string | null; published_by: string | null; published_at: string }>(
    `SELECT id, version, note, published_by, published_at FROM cms_versions ORDER BY id DESC LIMIT 30`,
  );
  return {
    version: state.version,
    draft: safeDoc(state.draft),
    published: safeDoc(state.published),
    hasUnpublishedChanges: JSON.stringify(safeDoc(state.draft)) !== JSON.stringify(safeDoc(state.published)),
    draftUpdatedAt: state.draft_updated_at,
    draftUpdatedBy: state.draft_updated_by,
    publishedAt: state.published_at,
    publishedBy: state.published_by,
    history: rows,
  };
};

export const saveCmsDraft = async (doc: CmsDoc, adminId: string) => {
  await pool.query(`UPDATE cms_state SET draft = $1, draft_updated_at = NOW(), draft_updated_by = $2 WHERE id = 1`, [JSON.stringify(doc), adminId]);
};

export const discardCmsDraft = async (adminId: string) => {
  await pool.query(`UPDATE cms_state SET draft = published, draft_updated_at = NOW(), draft_updated_by = $1 WHERE id = 1`, [adminId]);
};

export const publishCmsDraft = async (adminId: string, note: string) => {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const { rows } = await client.query<StateRow>(`SELECT draft, published, version FROM cms_state WHERE id = 1 FOR UPDATE`);
    const current = rows[0];
    await client.query(`INSERT INTO cms_versions (version, doc, note, published_by) VALUES ($1, $2, $3, $4)`, [current.version, JSON.stringify(current.published), note || null, adminId]);
    await client.query(`DELETE FROM cms_versions WHERE id NOT IN (SELECT id FROM cms_versions ORDER BY id DESC LIMIT 50)`);
    await client.query(`UPDATE cms_state SET published = draft, version = version + 1, published_at = NOW(), published_by = $1 WHERE id = 1`, [adminId]);
    await client.query("COMMIT");
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
};

// Loads a past published copy into the draft; the owner reviews it and publishes again.
export const restoreCmsVersion = async (historyId: number, adminId: string) => {
  const { rows } = await pool.query<{ doc: unknown }>(`SELECT doc FROM cms_versions WHERE id = $1`, [historyId]);
  if (!rows[0]) return false;
  await saveCmsDraft(safeDoc(rows[0].doc), adminId);
  return true;
};

export const saveCmsAsset = async (name: string, mime: string, data: Buffer, adminId: string) => {
  if (!ASSET_MIME.has(mime)) throw new Error("Upload a PNG, JPG, WebP, GIF, SVG or ICO image.");
  if (data.length === 0 || data.length > MAX_ASSET_BYTES) throw new Error("Images must be under 1.5 MB.");
  const id = randomUUID();
  await pool.query(`INSERT INTO cms_assets (id, name, mime, data, created_by) VALUES ($1, $2, $3, $4, $5)`, [id, name.slice(0, 120), mime, data, adminId]);
  return id;
};

export const getCmsAsset = async (id: string) => {
  const { rows } = await pool.query<{ mime: string; data: Buffer }>(`SELECT mime, data FROM cms_assets WHERE id = $1`, [id]);
  return rows[0] || null;
};

export const listCmsAssets = async () => {
  const { rows } = await pool.query<{ id: string; name: string; mime: string; created_at: string }>(`SELECT id, name, mime, created_at FROM cms_assets ORDER BY created_at DESC LIMIT 100`);
  return rows;
};
