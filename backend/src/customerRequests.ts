import type { PoolClient } from "pg";
import { pool } from "./database.js";

// Every request a customer sends from the app or website (Build Score calls, eligibility checks,
// callbacks) is one tracked record. Staff move it through statuses in the admin console; the
// customer follows the same timeline in "My requests". Each request is also noted on the
// customer's CRM lead so agents see it in the lead desk.

export const REQUEST_STATUSES = ["requested", "contacted", "in_progress", "completed", "closed"] as const;
export type RequestStatus = (typeof REQUEST_STATUSES)[number];
const OPEN_STATUSES: RequestStatus[] = ["requested", "contacted", "in_progress"];

export const SCORE_BUILD_GOALS = {
  improve_score: { label: "Improve my credit score", product: "Credit score repair" },
  fix_errors: { label: "Fix errors on my report", product: "Dispute support" },
  loan_ready: { label: "Get loan-ready", product: "Loan assistance" },
  other: { label: "Something else", product: "Credit score repair" },
} as const;

export const SCORE_BUILD_TIMES = {
  morning: "Morning (9 am – 12 pm)",
  afternoon: "Afternoon (12 – 4 pm)",
  evening: "Evening (4 – 8 pm)",
  anytime: "Any time",
} as const;

const ENQUIRY_PRODUCTS = {
  loan: { product: "Loan assistance", label: "Loan" },
  card: { product: "Credit card", label: "Credit card" },
  fd: { product: "Fixed deposit", label: "Fixed deposit" },
  service_plan: { product: "Credit score repair", label: "Credit improvement plan" },
} as const;

type Goal = keyof typeof SCORE_BUILD_GOALS;
type PreferredTime = keyof typeof SCORE_BUILD_TIMES;
type EnquiryCategory = keyof typeof ENQUIRY_PRODUCTS;
type Kind = "build_score" | "eligibility" | "callback";

export class ScoreBuildError extends Error {
  constructor(message: string, readonly status = 400) { super(message); }
}

export const initializeScoreBuilding = async () => {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS customer_requests (
      id BIGSERIAL PRIMARY KEY,
      user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      lead_id BIGINT REFERENCES crm_leads(id) ON DELETE SET NULL,
      kind TEXT NOT NULL CHECK (kind IN ('build_score', 'eligibility', 'callback')),
      title TEXT NOT NULL,
      details JSONB NOT NULL DEFAULT '{}'::jsonb,
      status TEXT NOT NULL DEFAULT 'requested'
        CHECK (status IN ('requested', 'contacted', 'in_progress', 'completed', 'closed')),
      staff_note TEXT,
      updated_by TEXT,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `);
  await pool.query(`CREATE INDEX IF NOT EXISTS customer_requests_user_idx ON customer_requests (user_id, created_at DESC)`);
  await pool.query(`CREATE INDEX IF NOT EXISTS customer_requests_status_idx ON customer_requests (status, created_at DESC)`);
  await pool.query(`
    CREATE TABLE IF NOT EXISTS customer_request_events (
      id BIGSERIAL PRIMARY KEY,
      request_id BIGINT NOT NULL REFERENCES customer_requests(id) ON DELETE CASCADE,
      status TEXT NOT NULL,
      note TEXT,
      created_by TEXT NOT NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `);
  await pool.query(`CREATE INDEX IF NOT EXISTS customer_request_events_request_idx ON customer_request_events (request_id, created_at)`);

  // Carry over requests saved by the first Build Score release.
  const legacy = await pool.query<{ exists: boolean }>(`SELECT to_regclass('public.score_build_requests') IS NOT NULL AS exists`);
  if (legacy.rows[0]?.exists) {
    await pool.query(`
      WITH moved AS (
        INSERT INTO customer_requests (user_id, lead_id, kind, title, details, created_at, updated_at)
        SELECT s.user_id, s.lead_id, 'build_score',
          CASE s.goal WHEN 'improve_score' THEN 'Improve my credit score' WHEN 'fix_errors' THEN 'Fix errors on my report'
                      WHEN 'loan_ready' THEN 'Get loan-ready' ELSE 'Something else' END,
          jsonb_build_object('goal', s.goal, 'preferredTime', s.preferred_time, 'note', s.note, 'legacyId', s.id),
          s.created_at, s.created_at
        FROM score_build_requests s
        WHERE NOT EXISTS (SELECT 1 FROM customer_requests c WHERE c.details->>'legacyId' = s.id::text AND c.kind = 'build_score')
        RETURNING id, created_at
      )
      INSERT INTO customer_request_events (request_id, status, created_by, created_at)
      SELECT id, 'requested', 'customer', created_at FROM moved
    `);
  }
};

// Adds a note to the customer's open CRM lead, or opens a "Mobile app" lead for them.
const attachToLead = async (client: PoolClient, userId: string, product: string, note: string, updateProduct: boolean) => {
  const user = (await client.query<{ full_name: string; mobile: string; email: string | null }>(
    `SELECT full_name, mobile, email FROM users WHERE id = $1`, [userId],
  )).rows[0];
  if (!user) throw new ScoreBuildError("Your account could not be found.", 404);
  const open = (await client.query<{ id: string }>(
    `SELECT id::text AS id FROM crm_leads WHERE user_id = $1 AND status IN ('new', 'contacted', 'follow_up')
      ORDER BY created_at DESC LIMIT 1 FOR UPDATE`,
    [userId],
  )).rows[0];
  let leadId: string;
  if (open) {
    leadId = open.id;
    await client.query(
      `UPDATE crm_leads SET ${updateProduct ? "product = $2," : ""} next_call = CURRENT_DATE, updated_at = NOW() WHERE id = $1`,
      updateProduct ? [leadId, product] : [leadId],
    );
  } else {
    leadId = (await client.query<{ id: string }>(
      `INSERT INTO crm_leads (name, phone, email, product, source, status, user_id, created_by)
       VALUES ($1, $2, $3, $4, 'Mobile app', 'new', $5, 'customer') RETURNING id::text AS id`,
      [user.full_name || "Customer", user.mobile, user.email, product, userId],
    )).rows[0].id;
    await client.query(`INSERT INTO crm_lead_synced_users (user_id) VALUES ($1) ON CONFLICT DO NOTHING`, [userId]);
  }
  await client.query(`INSERT INTO crm_lead_log (lead_id, body, created_by) VALUES ($1, $2, 'customer')`, [leadId, note.slice(0, 2000)]);
  return leadId;
};

const insertRequest = async (
  client: PoolClient,
  input: { userId: string; leadId: string | null; kind: Kind; title: string; details: Record<string, unknown> },
) => {
  const id = (await client.query<{ id: string }>(
    `INSERT INTO customer_requests (user_id, lead_id, kind, title, details) VALUES ($1, $2, $3, $4, $5) RETURNING id::text AS id`,
    [input.userId, input.leadId, input.kind, input.title, JSON.stringify(input.details)],
  )).rows[0].id;
  await client.query(`INSERT INTO customer_request_events (request_id, status, created_by) VALUES ($1, 'requested', 'customer')`, [id]);
  return id;
};

const inTransaction = async <T>(work: (client: PoolClient) => Promise<T>) => {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const result = await work(client);
    await client.query("COMMIT");
    return result;
  } catch (error) {
    await client.query("ROLLBACK").catch(() => undefined);
    throw error;
  } finally {
    client.release();
  }
};

export const createScoreBuildRequest = async (userId: string, input: Record<string, unknown>) => {
  const goal = String(input.goal || "") as Goal;
  const preferredTime = String(input.preferredTime || "") as PreferredTime;
  const note = String(input.note || "").trim().slice(0, 500) || null;
  if (!(goal in SCORE_BUILD_GOALS)) throw new ScoreBuildError("Choose what you would like help with.");
  if (!(preferredTime in SCORE_BUILD_TIMES)) throw new ScoreBuildError("Choose a preferred time for our call.");

  const id = await inTransaction(async (client) => {
    await client.query(`SELECT pg_advisory_xact_lock(hashtext($1))`, [`customer-request:${userId}`]);
    const open = await client.query(
      `SELECT 1 FROM customer_requests WHERE user_id = $1 AND kind = 'build_score' AND status = ANY($2) LIMIT 1`,
      [userId, OPEN_STATUSES],
    );
    if (open.rowCount) throw new ScoreBuildError("You already have an open request. Our expert will contact you soon.", 409);
    const { product, label } = SCORE_BUILD_GOALS[goal];
    const leadId = await attachToLead(client, userId, product, [
      `Build Score request from the mobile app: ${label}.`,
      `Preferred call time: ${SCORE_BUILD_TIMES[preferredTime]}.`,
      note ? `Customer note: ${note}` : "",
    ].filter(Boolean).join(" "), true);
    return insertRequest(client, {
      userId, leadId, kind: "build_score", title: label,
      details: { goal, preferredTime, preferredTimeLabel: SCORE_BUILD_TIMES[preferredTime], note },
    });
  });
  return (await listCustomerRequests(userId)).find((request) => request.id === id);
};

// "Check eligibility" on a loan, card or FD.
export const createProductEnquiry = async (userId: string, input: Record<string, unknown>) => {
  const category = String(input.category || "") as EnquiryCategory;
  const provider = String(input.provider || "").trim().slice(0, 80);
  const name = String(input.name || "").trim().slice(0, 120);
  if (!(category in ENQUIRY_PRODUCTS) || !provider || !name) {
    throw new ScoreBuildError("Choose a product to check eligibility.");
  }
  const isPlan = category === "service_plan";
  const title = `${isPlan ? "Plan" : "Eligibility"}: ${name}`;
  return inTransaction(async (client) => {
    await client.query(`SELECT pg_advisory_xact_lock(hashtext($1))`, [`customer-request:${userId}`]);
    // Tapping the same product again while it is still open returns the existing request.
    const existing = await client.query<{ id: string }>(
      `SELECT id::text AS id FROM customer_requests WHERE user_id = $1 AND kind = 'eligibility' AND title = $2 AND status = ANY($3) LIMIT 1`,
      [userId, title, OPEN_STATUSES],
    );
    if (existing.rows[0]) return { id: existing.rows[0].id, duplicate: true };
    const leadId = await attachToLead(
      client, userId, ENQUIRY_PRODUCTS[category].product,
      isPlan ? `Plan request: ${name} (${provider}). Confirm scope, pricing and start date.` : `Eligibility request: ${name} (${provider}).`, false,
    );
    const id = await insertRequest(client, {
      userId, leadId, kind: "eligibility", title,
      details: { category, categoryLabel: ENQUIRY_PRODUCTS[category].label, provider, name },
    });
    return { id, duplicate: false };
  });
};

// Callback asked for through the Neha assistant (app or website).
export const createCallbackRequest = async (userId: string, input: { concern: string; scoreRange: string; mobile: string }) =>
  inTransaction(async (client) => {
    const leadId = await attachToLead(
      client, userId, "Credit score repair",
      `Callback request via Neha: ${input.concern}. Score range: ${input.scoreRange}. Call on ${input.mobile}.`, false,
    );
    return insertRequest(client, {
      userId, leadId, kind: "callback", title: `Callback: ${input.concern}`.slice(0, 160),
      details: { concern: input.concern, scoreRange: input.scoreRange, mobile: input.mobile },
    });
  });

type RequestRow = {
  id: string; kind: Kind; title: string; details: Record<string, unknown>; status: RequestStatus;
  staff_note: string | null; created_at: string; updated_at: string;
  events: { status: string; note: string | null; at: string }[];
};

const REQUEST_SELECT = `
  SELECT r.id::text AS id, r.kind, r.title, r.details, r.status, r.staff_note, r.created_at, r.updated_at,
    COALESCE((SELECT json_agg(json_build_object('status', e.status, 'note', e.note, 'at', e.created_at) ORDER BY e.created_at)
              FROM customer_request_events e WHERE e.request_id = r.id), '[]'::json) AS events`;

const toCustomerView = (row: RequestRow) => ({
  id: row.id,
  kind: row.kind,
  title: row.title,
  details: row.kind === "build_score" && !row.details.preferredTimeLabel
    ? { ...row.details, preferredTimeLabel: SCORE_BUILD_TIMES[row.details.preferredTime as PreferredTime] }
    : row.details,
  status: row.status,
  staffNote: row.staff_note,
  createdAt: row.created_at,
  updatedAt: row.updated_at,
  events: row.events,
  // Fields the Build Score screen reads.
  goalLabel: row.kind === "build_score" ? row.title : undefined,
  preferredTimeLabel: row.details.preferredTimeLabel ?? SCORE_BUILD_TIMES[row.details.preferredTime as PreferredTime],
  note: row.details.note ?? null,
});

export const listCustomerRequests = async (userId: string, kind?: Kind) => {
  const { rows } = await pool.query<RequestRow>(
    `${REQUEST_SELECT} FROM customer_requests r WHERE r.user_id = $1 AND ($2::text IS NULL OR r.kind = $2)
      ORDER BY r.created_at DESC LIMIT 50`,
    [userId, kind ?? null],
  );
  return rows.map(toCustomerView);
};

export const listScoreBuildRequests = (userId: string) => listCustomerRequests(userId, "build_score");

export const listAdminCustomerRequests = async (filters: { status?: string; kind?: string; q?: string }) => {
  const status = REQUEST_STATUSES.includes(filters.status as RequestStatus) ? filters.status : null;
  const kind = ["build_score", "eligibility", "callback"].includes(filters.kind || "") ? filters.kind : null;
  const q = (filters.q || "").trim().toLowerCase() || null;
  const { rows } = await pool.query(
    `${REQUEST_SELECT}, r.lead_id::text AS lead_id, r.updated_by, u.full_name AS customer_name, u.mobile AS customer_mobile, u.email AS customer_email
       FROM customer_requests r JOIN users u ON u.id = r.user_id
      WHERE ($1::text IS NULL OR r.status = $1) AND ($2::text IS NULL OR r.kind = $2)
        AND ($3::text IS NULL OR LOWER(u.full_name) LIKE '%' || $3 || '%' OR u.mobile LIKE '%' || $3 || '%' OR LOWER(r.title) LIKE '%' || $3 || '%')
      ORDER BY CASE WHEN r.status IN ('requested', 'contacted', 'in_progress') THEN 0 ELSE 1 END, r.created_at DESC
      LIMIT 200`,
    [status, kind, q],
  );
  const counts = (await pool.query<{ status: string; count: string }>(
    `SELECT status, COUNT(*)::text AS count FROM customer_requests GROUP BY status`,
  )).rows;
  return {
    requests: rows.map((row) => ({
      ...toCustomerView(row as RequestRow),
      leadId: row.lead_id,
      updatedBy: row.updated_by,
      customer: { name: row.customer_name, mobile: row.customer_mobile, email: row.customer_email },
    })),
    counts: Object.fromEntries(REQUEST_STATUSES.map((s) => [s, Number(counts.find((c) => c.status === s)?.count ?? 0)])),
  };
};

const STATUS_LABELS: Record<RequestStatus, string> = {
  requested: "Requested", contacted: "Contacted", in_progress: "In progress", completed: "Completed", closed: "Closed",
};

export const updateCustomerRequest = async (id: string, staffId: string, input: Record<string, unknown>) => {
  if (!/^\d+$/.test(id)) throw new ScoreBuildError("Request not found.", 404);
  const status = String(input.status || "") as RequestStatus;
  const note = String(input.note || "").trim().slice(0, 1000) || null;
  if (!REQUEST_STATUSES.includes(status)) throw new ScoreBuildError("Choose a valid status.");
  return inTransaction(async (client) => {
    const current = (await client.query<{ status: RequestStatus; lead_id: string | null; title: string }>(
      `SELECT status, lead_id::text AS lead_id, title FROM customer_requests WHERE id = $1 FOR UPDATE`, [id],
    )).rows[0];
    if (!current) throw new ScoreBuildError("Request not found.", 404);
    if (current.status === status && !note) throw new ScoreBuildError("Change the status or add a note.");
    await client.query(
      `UPDATE customer_requests SET status = $2, staff_note = COALESCE($3, staff_note), updated_by = $4, updated_at = NOW() WHERE id = $1`,
      [id, status, note, staffId],
    );
    await client.query(
      `INSERT INTO customer_request_events (request_id, status, note, created_by) VALUES ($1, $2, $3, $4)`,
      [id, status, note, staffId],
    );
    if (current.lead_id) {
      await client.query(
        `INSERT INTO crm_lead_log (lead_id, body, created_by) VALUES ($1, $2, $3)`,
        [current.lead_id, `Request "${current.title}" marked ${STATUS_LABELS[status]}${note ? `: ${note}` : "."}`, staffId],
      );
    }
    return { id, status };
  });
};

// Opens (or reuses) the customer's live chat with the Scorenow team. When the customer has an assigned
// agent or partner, the chat is routed to them; otherwise it waits in the shared staff inbox.
export const openScoreBuildChat = async (userId: string) => {
  const existing = await pool.query<{ id: string }>(
    `SELECT id FROM neha_conversations WHERE customer_id = $1 AND status IN ('open', 'pending')
      ORDER BY created_at DESC LIMIT 1`,
    [userId],
  );
  if (existing.rows[0]) return existing.rows[0].id;

  const owner = (await pool.query<{ email: string; role: string }>(
    `SELECT a.email, a.role FROM customer_assignments ca
       JOIN admin_accounts a ON LOWER(a.email) = LOWER(ca.owner_email) AND a.status = 'active'
      WHERE ca.user_id = $1 AND a.role IN ('agent', 'partner')`,
    [userId],
  )).rows[0];
  const created = await pool.query<{ id: string }>(
    `INSERT INTO neha_conversations (customer_id, status, assigned_to_id, assigned_to_role)
     VALUES ($1, 'open', $2, $3) RETURNING id`,
    [userId, owner?.email ?? null, owner ? (owner.role === "partner" ? "partner" : "admin") : null],
  );
  const id = created.rows[0].id;
  await pool.query(
    `INSERT INTO neha_messages (conversation_id, sender_type, sender_name, message) VALUES ($1, 'system', 'Scorenow', $2)`,
    [id, "You are chatting with the Scorenow credit team. An expert will reply here shortly."],
  );
  return id;
};
