import { pool } from "./database.js";

export const PARTNER_TICKET_CATEGORIES = [
  "Application or lead issue", "Payout or commission", "Wallet or payments", "Documents or KYC", "Login or account",
  "Technical issue", "Other", "Callback request", "Plan upgrade", "Grievance",
] as const;
export const FEEDBACK_TOPICS = ["Partner Dashboard", "Commission and payouts", "Relationship manager", "Knowledge Hub", "Something else"] as const;
export const WALLET_MIN_TOPUP_RUPEES = 100;
export const WALLET_MAX_TOPUP_RUPEES = 200000;

export const initializePartnerWorkspace = async () => {
  // Partner tickets share the helpline queue so the support team answers them in one place.
  await pool.query(`ALTER TABLE support_tickets ADD COLUMN IF NOT EXISTS requester_email TEXT`);
  await pool.query(`ALTER TABLE support_tickets ADD COLUMN IF NOT EXISTS category TEXT`);
  await pool.query(`ALTER TABLE support_tickets ADD COLUMN IF NOT EXISTS source TEXT NOT NULL DEFAULT 'customer'`);
  await pool.query(`CREATE INDEX IF NOT EXISTS support_tickets_partner_idx ON support_tickets (lower(requester_email), created_at DESC) WHERE source = 'partner'`);
  await pool.query(`
    CREATE TABLE IF NOT EXISTS partner_wallet_transactions (
      id BIGSERIAL PRIMARY KEY,
      partner_email TEXT NOT NULL,
      kind TEXT NOT NULL CHECK (kind IN ('topup', 'spend', 'refund', 'adjustment')),
      amount_paise BIGINT NOT NULL,
      status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'completed', 'failed')),
      description TEXT NOT NULL,
      gateway TEXT NOT NULL DEFAULT 'razorpay',
      gateway_order_id TEXT UNIQUE,
      gateway_payment_id TEXT UNIQUE,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      completed_at TIMESTAMPTZ
    )
  `);
  await pool.query(`CREATE INDEX IF NOT EXISTS partner_wallet_tx_partner_idx ON partner_wallet_transactions (lower(partner_email), created_at DESC)`);
  await pool.query(`
    CREATE TABLE IF NOT EXISTS partner_feedback (
      id BIGSERIAL PRIMARY KEY,
      partner_email TEXT NOT NULL,
      rating SMALLINT NOT NULL CHECK (rating BETWEEN 1 AND 5),
      topic TEXT NOT NULL,
      comments TEXT NOT NULL DEFAULT '',
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `);
};

export const getPartnerProfile = async (email: string) => {
  const { rows } = await pool.query<{
    email: string; full_name: string; role: string; status: string; area: string | null; created_at: Date; parent_email: string | null;
  }>(`SELECT email, full_name, role, status, area, created_at, parent_email FROM admin_accounts WHERE lower(email) = lower($1)`, [email]);
  const account = rows[0];
  if (!account) return null;
  // Partners who joined through the KYC application have verified business details on file.
  const application = await pool.query<{
    mobile: string; partner_type: string; business_name: string; city: string; pin_code: string; pan: string; reviewed_at: Date | null;
  }>(
    `SELECT mobile, partner_type, business_name, city, pin_code, pan, reviewed_at FROM partner_applications
     WHERE lower(email) = lower($1) AND status = 'approved' ORDER BY reviewed_at DESC NULLS LAST LIMIT 1`,
    [email],
  ).then((result) => result.rows[0] ?? null).catch(() => null);
  return {
    email: account.email,
    fullName: account.full_name,
    role: account.role,
    status: account.status,
    area: account.area,
    partnerSince: account.created_at,
    parentEmail: account.parent_email,
    kyc: application ? {
      verified: true,
      mobile: application.mobile,
      partnerType: application.partner_type,
      businessName: application.business_name,
      city: application.city,
      pinCode: application.pin_code,
      panMasked: `XXXXXX${application.pan.slice(-4)}`,
      verifiedAt: application.reviewed_at,
    } : { verified: false },
  };
};

export const createPartnerTicket = async ({ email, name, category, priority, subject, message }: {
  email: string; name: string; category: string; priority: "low" | "normal" | "high"; subject: string; message: string;
}) => {
  const { rows } = await pool.query<{ id: string }>(
    `INSERT INTO support_tickets (requester_name, requester_mobile, requester_email, subject, message, status, priority, category, source, created_by)
     VALUES ($1, '', $2, $3, $4, 'open', $5, $6, 'partner', $2) RETURNING id`,
    [name, email.toLowerCase(), subject, message, priority, category],
  );
  return rows[0].id;
};

export const listPartnerTickets = async (email: string) => {
  const { rows } = await pool.query(
    `SELECT t.id, t.subject, t.message, t.status, t.priority, t.category, t.created_at AS "createdAt", t.updated_at AS "updatedAt",
            (SELECT COUNT(*)::int FROM support_ticket_comments c WHERE c.ticket_id = t.id AND c.author_type = 'admin') AS "teamReplies",
            (SELECT MIN(c.created_at) FROM support_ticket_comments c WHERE c.ticket_id = t.id AND c.author_type = 'admin') AS "firstReplyAt"
     FROM support_tickets t WHERE t.source = 'partner' AND lower(t.requester_email) = lower($1)
     ORDER BY t.created_at DESC LIMIT 200`,
    [email],
  );
  return rows;
};

export const getPartnerTicket = async (email: string, id: string) => {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  const { rows } = await pool.query(
    `SELECT id, subject, message, status, priority, category, created_at AS "createdAt", updated_at AS "updatedAt"
     FROM support_tickets WHERE id = $1 AND source = 'partner' AND lower(requester_email) = lower($2)`,
    [id, email],
  );
  if (!rows[0]) return null;
  const comments = await pool.query(
    `SELECT id, author_type AS "authorType", author_name AS "authorName", message, created_at AS "createdAt"
     FROM support_ticket_comments WHERE ticket_id = $1 ORDER BY created_at`,
    [id],
  );
  return { ...rows[0], comments: comments.rows };
};

export const addPartnerTicketComment = async (email: string, name: string, id: string, message: string) => {
  const ticket = await getPartnerTicket(email, id);
  if (!ticket) return null;
  await pool.query(
    `INSERT INTO support_ticket_comments (ticket_id, author_type, author_id, author_name, message) VALUES ($1, 'customer', $2, $3, $4)`,
    [id, email.toLowerCase(), name, message],
  );
  // A partner reply reopens a resolved ticket so the team sees it again.
  await pool.query(`UPDATE support_tickets SET updated_at = NOW(), status = CASE WHEN status IN ('resolved', 'closed') THEN 'open' ELSE status END WHERE id = $1`, [id]);
  return getPartnerTicket(email, id);
};

export const savePartnerFeedback = async (email: string, rating: number, topic: string, comments: string) => {
  await pool.query(`INSERT INTO partner_feedback (partner_email, rating, topic, comments) VALUES ($1, $2, $3, $4)`, [email.toLowerCase(), rating, topic, comments]);
};

export const getPartnerWallet = async (email: string) => {
  const [balance, transactions] = await Promise.all([
    pool.query<{ balance: string }>(
      `SELECT COALESCE(SUM(amount_paise), 0)::text AS balance FROM partner_wallet_transactions WHERE lower(partner_email) = lower($1) AND status = 'completed'`,
      [email],
    ),
    pool.query(
      `SELECT id::text, kind, amount_paise::text AS "amountPaise", status, description, gateway_payment_id AS "paymentId", created_at AS "createdAt", completed_at AS "completedAt"
       FROM partner_wallet_transactions WHERE lower(partner_email) = lower($1) AND status <> 'pending' ORDER BY created_at DESC LIMIT 100`,
      [email],
    ),
  ]);
  return { balancePaise: Number(balance.rows[0].balance), transactions: transactions.rows };
};

export const createWalletTopup = async (email: string, amountPaise: number, orderId: string, gateway: string) => {
  await pool.query(
    `INSERT INTO partner_wallet_transactions (partner_email, kind, amount_paise, status, description, gateway, gateway_order_id)
     VALUES ($1, 'topup', $2, 'pending', 'Money added to wallet', $3, $4)`,
    [email.toLowerCase(), amountPaise, gateway, orderId],
  );
};

export const findWalletTopup = async (email: string, orderId: string) => {
  const { rows } = await pool.query<{ id: string; status: string; gateway: string; amount_paise: string }>(
    `SELECT id::text, status, gateway, amount_paise::text FROM partner_wallet_transactions
     WHERE gateway_order_id = $1 AND lower(partner_email) = lower($2) AND kind = 'topup'`,
    [orderId, email],
  );
  return rows[0] ?? null;
};

// Only a pending top-up can be completed, so a payment is never credited twice.
export const completeWalletTopup = async (id: string, paymentId: string) => {
  const { rowCount } = await pool.query(
    `UPDATE partner_wallet_transactions SET status = 'completed', gateway_payment_id = $2, completed_at = NOW()
     WHERE id = $1::bigint AND status = 'pending'`,
    [id, paymentId],
  );
  return (rowCount ?? 0) > 0;
};

export const failWalletTopup = async (id: string) => {
  await pool.query(`UPDATE partner_wallet_transactions SET status = 'failed' WHERE id = $1::bigint AND status = 'pending'`, [id]);
};

export const listOwnAdminSessions = async (adminId: string) => {
  const { rows } = await pool.query<{ token_hash: string; ip_address: string | null; user_agent: string | null; created_at: Date; expires_at: Date }>(
    `SELECT token_hash, ip_address, user_agent, created_at, expires_at FROM admin_sessions
     WHERE admin_id = $1 AND revoked_at IS NULL AND expires_at > NOW() ORDER BY created_at DESC LIMIT 20`,
    [adminId],
  );
  return rows;
};

export const revokeOtherAdminSessions = async (adminId: string, keepTokenHash: string) => {
  const { rowCount } = await pool.query(
    `UPDATE admin_sessions SET revoked_at = NOW() WHERE admin_id = $1 AND token_hash <> $2 AND revoked_at IS NULL`,
    [adminId, keepTokenHash],
  );
  return rowCount ?? 0;
};
