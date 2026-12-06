import { pool } from "./database.js";

// "Build Score" requests from the mobile app. Each request lands in the agent CRM as a lead
// (source "Mobile app"), and the customer follows its progress through the lead's status.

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

type Goal = keyof typeof SCORE_BUILD_GOALS;
type PreferredTime = keyof typeof SCORE_BUILD_TIMES;

const CUSTOMER_STATUS: Record<string, string> = {
  new: "requested",
  contacted: "contacted",
  follow_up: "in_progress",
  converted: "completed",
  lost: "closed",
};

export class ScoreBuildError extends Error {
  constructor(message: string, readonly status = 400) { super(message); }
}

export const initializeScoreBuilding = async () => {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS score_build_requests (
      id BIGSERIAL PRIMARY KEY,
      user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      lead_id BIGINT REFERENCES crm_leads(id) ON DELETE SET NULL,
      goal TEXT NOT NULL CHECK (goal IN ('improve_score', 'fix_errors', 'loan_ready', 'other')),
      preferred_time TEXT NOT NULL CHECK (preferred_time IN ('morning', 'afternoon', 'evening', 'anytime')),
      note TEXT,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `);
  await pool.query(`CREATE INDEX IF NOT EXISTS score_build_requests_user_idx ON score_build_requests (user_id, created_at DESC)`);
};

type RequestRow = {
  id: string; goal: Goal; preferred_time: PreferredTime; note: string | null; created_at: string;
  lead_status: string | null; lead_updated_at: string | null;
};

const toCustomerRequest = (row: RequestRow) => ({
  id: row.id,
  goal: row.goal,
  goalLabel: SCORE_BUILD_GOALS[row.goal].label,
  preferredTime: row.preferred_time,
  preferredTimeLabel: SCORE_BUILD_TIMES[row.preferred_time],
  note: row.note,
  status: CUSTOMER_STATUS[row.lead_status ?? "new"] ?? "requested",
  createdAt: row.created_at,
  updatedAt: row.lead_updated_at ?? row.created_at,
});

export const listScoreBuildRequests = async (userId: string) => {
  const { rows } = await pool.query<RequestRow>(
    `SELECT r.id::text AS id, r.goal, r.preferred_time, r.note, r.created_at, l.status AS lead_status, l.updated_at AS lead_updated_at
       FROM score_build_requests r LEFT JOIN crm_leads l ON l.id = r.lead_id
      WHERE r.user_id = $1 ORDER BY r.created_at DESC LIMIT 20`,
    [userId],
  );
  return rows.map(toCustomerRequest);
};

export const createScoreBuildRequest = async (userId: string, input: Record<string, unknown>) => {
  const goal = String(input.goal || "") as Goal;
  const preferredTime = String(input.preferredTime || "") as PreferredTime;
  const note = String(input.note || "").trim().slice(0, 500) || null;
  if (!(goal in SCORE_BUILD_GOALS)) throw new ScoreBuildError("Choose what you would like help with.");
  if (!(preferredTime in SCORE_BUILD_TIMES)) throw new ScoreBuildError("Choose a preferred time for our call.");

  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const user = (await client.query<{ full_name: string; mobile: string; email: string | null }>(
      `SELECT full_name, mobile, email FROM users WHERE id = $1`, [userId],
    )).rows[0];
    if (!user) throw new ScoreBuildError("Your account could not be found.", 404);

    // One open request at a time keeps the agent queue clean.
    const open = await client.query(
      `SELECT 1 FROM score_build_requests r JOIN crm_leads l ON l.id = r.lead_id
        WHERE r.user_id = $1 AND l.status IN ('new', 'contacted', 'follow_up') LIMIT 1`,
      [userId],
    );
    if (open.rowCount) throw new ScoreBuildError("You already have an open request. Our expert will contact you soon.", 409);

    const { product, label } = SCORE_BUILD_GOALS[goal];
    // Reuse the customer's open lead (e.g. one synced from sign-up) so agents see a single record.
    const existing = await client.query<{ id: string }>(
      `SELECT id::text AS id FROM crm_leads WHERE user_id = $1 AND status IN ('new', 'contacted', 'follow_up')
        ORDER BY created_at DESC LIMIT 1 FOR UPDATE`,
      [userId],
    );
    let leadId: string;
    if (existing.rows[0]) {
      leadId = existing.rows[0].id;
      await client.query(
        `UPDATE crm_leads SET product = $2, next_call = CURRENT_DATE, updated_at = NOW() WHERE id = $1`,
        [leadId, product],
      );
    } else {
      leadId = (await client.query<{ id: string }>(
        `INSERT INTO crm_leads (name, phone, email, product, source, status, user_id, created_by)
         VALUES ($1, $2, $3, $4, 'Mobile app', 'new', $5, 'customer') RETURNING id::text AS id`,
        [user.full_name || "Customer", user.mobile, user.email, product, userId],
      )).rows[0].id;
    }
    await client.query(
      `INSERT INTO crm_lead_synced_users (user_id) VALUES ($1) ON CONFLICT DO NOTHING`,
      [userId],
    );
    await client.query(
      `INSERT INTO crm_lead_log (lead_id, body, created_by) VALUES ($1, $2, 'customer')`,
      [leadId, [
        `Build Score request from the mobile app: ${label}.`,
        `Preferred call time: ${SCORE_BUILD_TIMES[preferredTime]}.`,
        note ? `Customer note: ${note}` : "",
      ].filter(Boolean).join(" ")],
    );
    const row = (await client.query<RequestRow>(
      `INSERT INTO score_build_requests (user_id, lead_id, goal, preferred_time, note)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING id::text AS id, goal, preferred_time, note, created_at, 'new' AS lead_status, NULL::timestamptz AS lead_updated_at`,
      [userId, leadId, goal, preferredTime, note],
    )).rows[0];
    await client.query("COMMIT");
    return toCustomerRequest(row);
  } catch (error) {
    await client.query("ROLLBACK").catch(() => undefined);
    throw error;
  } finally {
    client.release();
  }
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

// "Check eligibility" on a loan, card or FD in the app: the request goes to the admin lead desk.
const ENQUIRY_PRODUCTS = { loan: "Loan assistance", card: "Credit card", fd: "Fixed deposit" } as const;
type EnquiryCategory = keyof typeof ENQUIRY_PRODUCTS;

export const createProductEnquiry = async (userId: string, input: Record<string, unknown>) => {
  const category = String(input.category || "") as EnquiryCategory;
  const provider = String(input.provider || "").trim().slice(0, 80);
  const name = String(input.name || "").trim().slice(0, 120);
  if (!(category in ENQUIRY_PRODUCTS) || !provider || !name) {
    throw new ScoreBuildError("Choose a product to check eligibility.");
  }
  const product = ENQUIRY_PRODUCTS[category];
  const note = `Eligibility request from the mobile app: ${name} (${provider}).`;

  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const user = (await client.query<{ full_name: string; mobile: string; email: string | null }>(
      `SELECT full_name, mobile, email FROM users WHERE id = $1`, [userId],
    )).rows[0];
    if (!user) throw new ScoreBuildError("Your account could not be found.", 404);

    const open = (await client.query<{ id: string }>(
      `SELECT id::text AS id FROM crm_leads WHERE user_id = $1 AND status IN ('new', 'contacted', 'follow_up')
        ORDER BY created_at DESC LIMIT 1 FOR UPDATE`,
      [userId],
    )).rows[0];
    if (open) {
      // Tapping the same product again within a day should not flood the lead log.
      const repeat = await client.query(
        `SELECT 1 FROM crm_lead_log WHERE lead_id = $1 AND body = $2 AND created_at > NOW() - INTERVAL '1 day'`,
        [open.id, note],
      );
      if (!repeat.rowCount) {
        await client.query(`INSERT INTO crm_lead_log (lead_id, body, created_by) VALUES ($1, $2, 'customer')`, [open.id, note]);
        await client.query(`UPDATE crm_leads SET next_call = CURRENT_DATE, updated_at = NOW() WHERE id = $1`, [open.id]);
      }
    } else {
      const leadId = (await client.query<{ id: string }>(
        `INSERT INTO crm_leads (name, phone, email, product, source, status, user_id, created_by)
         VALUES ($1, $2, $3, $4, 'Mobile app', 'new', $5, 'customer') RETURNING id::text AS id`,
        [user.full_name || "Customer", user.mobile, user.email, product, userId],
      )).rows[0].id;
      await client.query(`INSERT INTO crm_lead_synced_users (user_id) VALUES ($1) ON CONFLICT DO NOTHING`, [userId]);
      await client.query(`INSERT INTO crm_lead_log (lead_id, body, created_by) VALUES ($1, $2, 'customer')`, [leadId, note]);
    }
    await client.query("COMMIT");
  } catch (error) {
    await client.query("ROLLBACK").catch(() => undefined);
    throw error;
  } finally {
    client.release();
  }
};
