import { createCipheriv, createDecipheriv, createHash, createHmac, randomBytes, randomUUID } from "node:crypto";
import { lookup } from "node:dns/promises";
import { isIP } from "node:net";
import { pool } from "./database.js";

// Owner-controlled API layer: integration settings (overriding environment values), custom data
// collections with a public read API, and outbound webhooks.

// ---- Integration settings ----
// Only keys listed here can be overridden. Login, database and encryption secrets are deliberately excluded.
export const INTEGRATION_KEYS = [
  { key: "RAZORPAY_KEY_ID", label: "Razorpay key ID", group: "Payments", secret: false },
  { key: "RAZORPAY_KEY_SECRET", label: "Razorpay key secret", group: "Payments", secret: true },
  { key: "RAZORPAYX_ACCOUNT_NUMBER", label: "RazorpayX account number", group: "Payments", secret: false },
  { key: "PAYMENTS_MODE", label: "Payments mode (live / simulated)", group: "Payments", secret: false },
  { key: "CIBIL_API_URL", label: "CIBIL API URL", group: "Credit bureaus", secret: false },
  { key: "CIBIL_API_TOKEN", label: "CIBIL API token", group: "Credit bureaus", secret: true },
  { key: "EXPERIAN_API_URL", label: "Experian API URL", group: "Credit bureaus", secret: false },
  { key: "EXPERIAN_API_TOKEN", label: "Experian API token", group: "Credit bureaus", secret: true },
  { key: "EQUIFAX_API_URL", label: "Equifax API URL", group: "Credit bureaus", secret: false },
  { key: "EQUIFAX_API_TOKEN", label: "Equifax API token", group: "Credit bureaus", secret: true },
  { key: "CRIF_API_URL", label: "CRIF API URL", group: "Credit bureaus", secret: false },
  { key: "CRIF_API_TOKEN", label: "CRIF API token", group: "Credit bureaus", secret: true },
  { key: "PAYPRIME_API_BASE_URL", label: "PayPrime API base URL", group: "Credit bureaus", secret: false },
  { key: "PAYPRIME_API_TOKEN", label: "PayPrime API token", group: "Credit bureaus", secret: true },
  { key: "TWOFACTOR_API_KEY", label: "2Factor (SMS OTP) API key", group: "SMS", secret: true },
  { key: "TWOFACTOR_OTP_TEMPLATE", label: "2Factor OTP template", group: "SMS", secret: false },
  { key: "SMTP_FROM", label: "Email sender (From)", group: "Email", secret: false },
] as const;
type IntegrationKey = (typeof INTEGRATION_KEYS)[number]["key"];
const KEY_META = new Map<string, (typeof INTEGRATION_KEYS)[number]>(INTEGRATION_KEYS.map((item) => [item.key, item]));
// What the server had from its environment before any override, so Reset restores it.
const envOriginals = new Map<string, string | undefined>();

const cipherKey = () => createHash("sha256").update(`cms-integrations:${process.env.KYC_ENCRYPTION_KEY || "scorenow-local-development-key"}`).digest();
const encrypt = (plain: string) => {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", cipherKey(), iv);
  const data = Buffer.concat([cipher.update(plain, "utf8"), cipher.final()]);
  return [iv, cipher.getAuthTag(), data].map((part) => part.toString("base64")).join(".");
};
const decrypt = (stored: string) => {
  const [iv, tag, data] = stored.split(".").map((part) => Buffer.from(part, "base64"));
  const decipher = createDecipheriv("aes-256-gcm", cipherKey(), iv);
  decipher.setAuthTag(tag);
  return Buffer.concat([decipher.update(data), decipher.final()]).toString("utf8");
};

export const ensureCmsApiTables = async () => {
  await pool.query(`CREATE TABLE IF NOT EXISTS cms_integrations (key TEXT PRIMARY KEY, value_enc TEXT NOT NULL, updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(), updated_by TEXT)`);
  await pool.query(`CREATE TABLE IF NOT EXISTS cms_collections (slug TEXT PRIMARY KEY, name TEXT NOT NULL, fields JSONB NOT NULL, is_public BOOLEAN NOT NULL DEFAULT TRUE, created_at TIMESTAMPTZ NOT NULL DEFAULT NOW())`);
  await pool.query(`CREATE TABLE IF NOT EXISTS cms_records (id UUID PRIMARY KEY, collection TEXT NOT NULL REFERENCES cms_collections(slug) ON DELETE CASCADE, data JSONB NOT NULL, position INTEGER NOT NULL DEFAULT 0, created_at TIMESTAMPTZ NOT NULL DEFAULT NOW())`);
  await pool.query(`CREATE TABLE IF NOT EXISTS cms_webhooks (id UUID PRIMARY KEY, name TEXT NOT NULL, url TEXT NOT NULL, events TEXT[] NOT NULL, secret TEXT NOT NULL, active BOOLEAN NOT NULL DEFAULT TRUE, last_status TEXT, last_fired_at TIMESTAMPTZ, created_at TIMESTAMPTZ NOT NULL DEFAULT NOW())`);
};

// Loads stored overrides into process.env; the server reads these variables at call time.
export const applyIntegrationOverrides = async () => {
  const { rows } = await pool.query<{ key: string; value_enc: string }>(`SELECT key, value_enc FROM cms_integrations`);
  for (const row of rows) {
    if (!KEY_META.has(row.key)) continue;
    if (!envOriginals.has(row.key)) envOriginals.set(row.key, process.env[row.key]);
    try { process.env[row.key] = decrypt(row.value_enc); } catch { /* wrong encryption key: keep the environment value */ }
  }
};

export const listIntegrations = async () => {
  const { rows } = await pool.query<{ key: string; value_enc: string; updated_at: string; updated_by: string | null }>(`SELECT key, value_enc, updated_at, updated_by FROM cms_integrations`);
  const stored = new Map(rows.map((row) => [row.key, row]));
  return INTEGRATION_KEYS.map((item) => {
    const row = stored.get(item.key);
    let value = "";
    if (row && !item.secret) { try { value = decrypt(row.value_enc); } catch { value = ""; } }
    const current = process.env[item.key];
    return { ...item, overridden: Boolean(row), configured: Boolean(current), value, updatedAt: row?.updated_at ?? null, updatedBy: row?.updated_by ?? null };
  });
};

export const saveIntegration = async (key: string, value: string, adminId: string) => {
  if (!KEY_META.has(key)) throw new Error("Unknown setting.");
  const clean = value.trim();
  if (!clean || clean.length > 2000 || /[\r\n\0]/.test(clean)) throw new Error("Enter a single-line value up to 2000 characters.");
  if (/_URL$/.test(key) && !/^https:\/\/[^\s]+$/i.test(clean)) throw new Error("URLs must start with https://");
  await pool.query(
    `INSERT INTO cms_integrations (key, value_enc, updated_by) VALUES ($1, $2, $3) ON CONFLICT (key) DO UPDATE SET value_enc = EXCLUDED.value_enc, updated_at = NOW(), updated_by = EXCLUDED.updated_by`,
    [key, encrypt(clean), adminId],
  );
  if (!envOriginals.has(key)) envOriginals.set(key, process.env[key]);
  process.env[key] = clean;
};

export const resetIntegration = async (key: string) => {
  if (!KEY_META.has(key)) throw new Error("Unknown setting.");
  await pool.query(`DELETE FROM cms_integrations WHERE key = $1`, [key]);
  const original = envOriginals.get(key);
  if (original === undefined) delete process.env[key]; else process.env[key] = original;
};

// ---- Collections ----
export type CollectionField = { key: string; label: string; type: "text" | "longtext" | "number" | "url" | "image" | "boolean" };
const FIELD_TYPES = new Set(["text", "longtext", "number", "url", "image", "boolean"]);
const SLUG = /^[a-z][a-z0-9_]{1,39}$/;
const FIELD_KEY = /^[a-z][a-zA-Z0-9_]{0,29}$/;
const safeUrl = (value: string) => value === "" || /^(\/(?!\/)|https?:\/\/|mailto:|tel:)/i.test(value);

export const validateCollection = (input: unknown): { ok: true; slug: string; name: string; fields: CollectionField[]; isPublic: boolean } | { ok: false; error: string } => {
  const body = (typeof input === "object" && input !== null ? input : {}) as Record<string, unknown>;
  const slug = String(body.slug ?? "");
  const name = String(body.name ?? "").trim();
  if (!SLUG.test(slug)) return { ok: false, error: "Slug must be lowercase letters, numbers or underscores, starting with a letter." };
  if (!name || name.length > 80) return { ok: false, error: "Give the collection a name." };
  if (!Array.isArray(body.fields) || body.fields.length === 0 || body.fields.length > 20) return { ok: false, error: "Add between 1 and 20 fields." };
  const seen = new Set<string>();
  const fields: CollectionField[] = [];
  for (const raw of body.fields as Record<string, unknown>[]) {
    const key = String(raw?.key ?? "");
    const type = String(raw?.type ?? "text");
    if (!FIELD_KEY.test(key) || seen.has(key) || !FIELD_TYPES.has(type)) return { ok: false, error: "Each field needs a unique key (letters/numbers), and a valid type." };
    seen.add(key);
    fields.push({ key, label: String(raw?.label ?? key).slice(0, 60), type: type as CollectionField["type"] });
  }
  return { ok: true, slug, name, fields, isPublic: body.isPublic !== false };
};

export const upsertCollection = async (c: { slug: string; name: string; fields: CollectionField[]; isPublic: boolean }) => {
  await pool.query(
    `INSERT INTO cms_collections (slug, name, fields, is_public) VALUES ($1, $2, $3, $4) ON CONFLICT (slug) DO UPDATE SET name = EXCLUDED.name, fields = EXCLUDED.fields, is_public = EXCLUDED.is_public`,
    [c.slug, c.name, JSON.stringify(c.fields), c.isPublic],
  );
};
export const deleteCollection = async (slug: string) => { await pool.query(`DELETE FROM cms_collections WHERE slug = $1`, [slug]); };
export const listCollections = async () => {
  const { rows } = await pool.query<{ slug: string; name: string; fields: CollectionField[]; is_public: boolean }>(`SELECT slug, name, fields, is_public FROM cms_collections ORDER BY name`);
  return rows.map((row) => ({ slug: row.slug, name: row.name, fields: row.fields, isPublic: row.is_public }));
};
const getCollection = async (slug: string) => {
  const { rows } = await pool.query<{ fields: CollectionField[]; is_public: boolean }>(`SELECT fields, is_public FROM cms_collections WHERE slug = $1`, [slug]);
  return rows[0] || null;
};
export const listRecords = async (slug: string, publicOnly: boolean) => {
  const collection = await getCollection(slug);
  if (!collection || (publicOnly && !collection.is_public)) return null;
  const { rows } = await pool.query<{ id: string; data: Record<string, unknown> }>(`SELECT id, data FROM cms_records WHERE collection = $1 ORDER BY position, created_at LIMIT 500`, [slug]);
  return rows;
};
export const saveRecord = async (slug: string, id: string | null, data: unknown): Promise<{ ok: true; id: string } | { ok: false; error: string }> => {
  const collection = await getCollection(slug);
  if (!collection) return { ok: false, error: "Collection not found." };
  const input = (typeof data === "object" && data !== null ? data : {}) as Record<string, unknown>;
  const clean: Record<string, unknown> = {};
  for (const field of collection.fields) {
    const value = input[field.key];
    if (field.type === "boolean") clean[field.key] = value === true;
    else if (field.type === "number") {
      const number = Number(value);
      if (value === "" || value === undefined || value === null) clean[field.key] = null;
      else if (!Number.isFinite(number)) return { ok: false, error: `${field.label} must be a number.` };
      else clean[field.key] = number;
    } else {
      const text = String(value ?? "");
      if (text.length > (field.type === "longtext" ? 4000 : 600)) return { ok: false, error: `${field.label} is too long.` };
      if ((field.type === "url" || field.type === "image") && !safeUrl(text)) return { ok: false, error: `${field.label} must start with /, https://, mailto: or tel:` };
      clean[field.key] = text;
    }
  }
  if (id) {
    const result = await pool.query(`UPDATE cms_records SET data = $1 WHERE id = $2 AND collection = $3`, [JSON.stringify(clean), id, slug]);
    return result.rowCount ? { ok: true, id } : { ok: false, error: "Record not found." };
  }
  const count = await pool.query<{ n: string }>(`SELECT COUNT(*) AS n FROM cms_records WHERE collection = $1`, [slug]);
  if (Number(count.rows[0].n) >= 500) return { ok: false, error: "A collection can hold up to 500 records." };
  const newId = randomUUID();
  await pool.query(`INSERT INTO cms_records (id, collection, data, position) VALUES ($1, $2, $3, $4)`, [newId, slug, JSON.stringify(clean), Number(count.rows[0].n)]);
  return { ok: true, id: newId };
};
export const deleteRecord = async (slug: string, id: string) => { await pool.query(`DELETE FROM cms_records WHERE id = $1 AND collection = $2`, [id, slug]); };

// ---- Webhooks ----
export const WEBHOOK_EVENTS = ["lead.created", "ticket.created", "request.created", "payment.completed", "cms.published"] as const;

const isPrivateAddress = (address: string) => {
  if (isIP(address) === 6) return /^(::1?|f[cd]|fe[89ab])/i.test(address) || address.toLowerCase().startsWith("::ffff:");
  const [a, b] = address.split(".").map(Number);
  return a === 10 || a === 127 || a === 0 || (a === 169 && b === 254) || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168) || (a === 100 && b >= 64 && b <= 127);
};
// Blocks webhooks aimed at internal addresses (server-side request forgery).
const assertPublicHttps = async (rawUrl: string) => {
  const url = new URL(rawUrl);
  if (url.protocol !== "https:" || url.username || url.password) throw new Error("Webhook URLs must be https:// without credentials.");
  const addresses = await lookup(url.hostname, { all: true });
  if (addresses.length === 0 || addresses.some((entry) => isPrivateAddress(entry.address))) throw new Error("Webhook URL must point to a public address.");
};

export const listWebhooks = async () => {
  const { rows } = await pool.query<{ id: string; name: string; url: string; events: string[]; active: boolean; last_status: string | null; last_fired_at: string | null }>(`SELECT id, name, url, events, active, last_status, last_fired_at FROM cms_webhooks ORDER BY created_at DESC`);
  return rows;
};
export const createWebhook = async (input: { name: string; url: string; events: string[] }) => {
  if (!input.name.trim() || input.name.length > 80) throw new Error("Give the webhook a name.");
  const events = input.events.filter((event) => (WEBHOOK_EVENTS as readonly string[]).includes(event));
  if (events.length === 0) throw new Error("Choose at least one event.");
  await assertPublicHttps(input.url);
  const secret = randomBytes(24).toString("hex");
  await pool.query(`INSERT INTO cms_webhooks (id, name, url, events, secret) VALUES ($1, $2, $3, $4, $5)`, [randomUUID(), input.name.trim(), input.url, events, secret]);
  return secret;
};
export const setWebhookActive = async (id: string, active: boolean) => { await pool.query(`UPDATE cms_webhooks SET active = $2 WHERE id = $1`, [id, active]); };
export const deleteWebhook = async (id: string) => { await pool.query(`DELETE FROM cms_webhooks WHERE id = $1`, [id]); };

const deliver = async (hook: { id: string; url: string; secret: string }, event: string, payload: Record<string, unknown>) => {
  let status = "";
  try {
    await assertPublicHttps(hook.url);
    const body = JSON.stringify({ event, sentAt: new Date().toISOString(), data: payload });
    const signature = createHmac("sha256", hook.secret).update(body).digest("hex");
    const response = await fetch(hook.url, { method: "POST", redirect: "manual", signal: AbortSignal.timeout(5000), headers: { "Content-Type": "application/json", "X-Scorenow-Event": event, "X-Scorenow-Signature": `sha256=${signature}` }, body });
    status = `HTTP ${response.status}`;
  } catch (error) {
    status = `Failed: ${error instanceof Error ? error.message : "error"}`.slice(0, 120);
  }
  await pool.query(`UPDATE cms_webhooks SET last_status = $2, last_fired_at = NOW() WHERE id = $1`, [hook.id, status]).catch(() => undefined);
  return status;
};

// Fire-and-forget; payloads carry identifiers only, never customer personal data.
export const fireWebhooks = (event: (typeof WEBHOOK_EVENTS)[number], payload: Record<string, unknown>) => {
  void pool.query<{ id: string; url: string; secret: string }>(`SELECT id, url, secret FROM cms_webhooks WHERE active AND $1 = ANY(events)`, [event])
    .then(({ rows }) => Promise.all(rows.map((hook) => deliver(hook, event, payload))))
    .catch(() => undefined);
};

export const testWebhook = async (id: string) => {
  const { rows } = await pool.query<{ id: string; url: string; secret: string }>(`SELECT id, url, secret FROM cms_webhooks WHERE id = $1`, [id]);
  return rows[0] ? deliver(rows[0], "test.ping", { message: "Scorenow webhook test" }) : "Not found";
};
