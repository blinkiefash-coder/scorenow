import { Router } from "express";
import { pool } from "./database.js";
import { AGEING_BUCKETS, ageingBucket, checkReminderEligibility, computeBalance, deriveInvoiceStatus, formatPaise, INVOICE_STATUSES, parsePaise, REMINDER_TEMPLATES, templateForStatus, } from "./financeMath.js";
export const EXPENSE_CATEGORIES = ["People", "Technology", "Marketing", "Office/admin", "Operations", "Professional services", "Banking/gateway", "Other"];
const PAYMENT_METHODS = ["bank_transfer", "upi", "cash", "cheque", "gateway", "card"];
const CHANNELS = ["in_app", "email", "whatsapp", "sms"];
let mailer = null;
let notifier = null;
export const setFinanceMailer = (send) => { mailer = send; };
export const setFinanceNotifier = (send) => { notifier = send; };
const DEFAULT_SETTINGS = {
    reminder_quiet_hours: "24",
    reminder_cadence_days: "3,7,14",
    second_approval_limit: "100000",
    invoice_prefix: "SN",
    financial_year_start_month: "4",
    separation_of_duties: "standard",
    public_base_url: "",
    business_name: "",
    business_gstin: "",
    business_address: "",
};
const GST_RATES = ["0", "5", "12", "18", "28"];
const GSTIN_PATTERN = /^\d{2}[A-Z]{5}\d{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/;
const escapeHtml = (value) => String(value ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
export const initializeFinance = async () => {
    await pool.query(`
    CREATE TABLE IF NOT EXISTS finance_settings (key TEXT PRIMARY KEY, value TEXT NOT NULL, updated_by TEXT, updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW())`);
    await pool.query(`
    CREATE TABLE IF NOT EXISTS finance_invoices (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      number TEXT NOT NULL UNIQUE,
      user_id UUID REFERENCES users(id) ON DELETE SET NULL,
      customer_name TEXT NOT NULL,
      customer_email TEXT,
      customer_mobile TEXT,
      description TEXT NOT NULL DEFAULT '',
      currency CHAR(3) NOT NULL DEFAULT 'INR',
      total NUMERIC(14,2) NOT NULL CHECK (total > 0),
      tax_amount NUMERIC(14,2) NOT NULL DEFAULT 0,
      issue_date DATE NOT NULL DEFAULT CURRENT_DATE,
      due_date DATE NOT NULL,
      payment_terms TEXT NOT NULL DEFAULT '',
      hold TEXT CHECK (hold IN ('disputed', 'written_off', 'on_hold', 'closed')),
      follow_up_owner TEXT,
      next_follow_up DATE,
      reminders_opted_out BOOLEAN NOT NULL DEFAULT FALSE,
      is_demo BOOLEAN NOT NULL DEFAULT FALSE,
      created_by TEXT NOT NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )`);
    await pool.query(`ALTER TABLE finance_invoices ADD COLUMN IF NOT EXISTS bill_type TEXT NOT NULL DEFAULT 'non_gst'`);
    await pool.query(`ALTER TABLE finance_invoices ADD COLUMN IF NOT EXISTS gst_rate NUMERIC(5,2) NOT NULL DEFAULT 0`);
    await pool.query(`ALTER TABLE finance_invoices ADD COLUMN IF NOT EXISTS supply_type TEXT NOT NULL DEFAULT 'intra'`);
    await pool.query(`ALTER TABLE finance_invoices ADD COLUMN IF NOT EXISTS customer_gstin TEXT`);
    await pool.query(`ALTER TABLE finance_invoices ADD COLUMN IF NOT EXISTS customer_address TEXT`);
    await pool.query(`CREATE INDEX IF NOT EXISTS finance_invoices_due_idx ON finance_invoices (due_date)`);
    await pool.query(`CREATE INDEX IF NOT EXISTS finance_invoices_customer_idx ON finance_invoices (lower(customer_name))`);
    await pool.query(`
    CREATE TABLE IF NOT EXISTS finance_payments (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      kind TEXT NOT NULL DEFAULT 'payment' CHECK (kind IN ('payment', 'refund')),
      amount NUMERIC(14,2) NOT NULL CHECK (amount > 0),
      method TEXT NOT NULL,
      status TEXT NOT NULL CHECK (status IN ('pending', 'success', 'failed')),
      reference TEXT,
      proof_note TEXT,
      idempotency_key TEXT UNIQUE,
      received_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      recorded_by TEXT NOT NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )`);
    await pool.query(`CREATE UNIQUE INDEX IF NOT EXISTS finance_payments_reference_idx ON finance_payments (method, reference) WHERE reference IS NOT NULL AND kind = 'payment'`);
    await pool.query(`
    CREATE TABLE IF NOT EXISTS finance_payment_allocations (
      id BIGSERIAL PRIMARY KEY,
      payment_id UUID NOT NULL REFERENCES finance_payments(id),
      invoice_id UUID NOT NULL REFERENCES finance_invoices(id),
      amount NUMERIC(14,2) NOT NULL CHECK (amount > 0),
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )`);
    await pool.query(`CREATE INDEX IF NOT EXISTS finance_alloc_invoice_idx ON finance_payment_allocations (invoice_id)`);
    await pool.query(`
    CREATE TABLE IF NOT EXISTS finance_adjustments (
      id BIGSERIAL PRIMARY KEY,
      invoice_id UUID NOT NULL REFERENCES finance_invoices(id),
      kind TEXT NOT NULL CHECK (kind IN ('credit_note')),
      amount NUMERIC(14,2) NOT NULL CHECK (amount > 0),
      reason TEXT NOT NULL,
      created_by TEXT NOT NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )`);
    await pool.query(`
    CREATE TABLE IF NOT EXISTS finance_communications (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      invoice_id UUID NOT NULL REFERENCES finance_invoices(id),
      customer_name TEXT NOT NULL,
      channel TEXT NOT NULL,
      template_key TEXT NOT NULL,
      message TEXT NOT NULL,
      balance_snapshot NUMERIC(14,2) NOT NULL,
      status TEXT NOT NULL CHECK (status IN ('queued', 'sent', 'delivered', 'failed', 'cancelled')),
      detail TEXT,
      sent_by TEXT NOT NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )`);
    await pool.query(`CREATE INDEX IF NOT EXISTS finance_comms_invoice_idx ON finance_communications (invoice_id, created_at DESC)`);
    await pool.query(`
    CREATE TABLE IF NOT EXISTS finance_expenses (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      category TEXT NOT NULL,
      department TEXT NOT NULL DEFAULT '',
      description TEXT NOT NULL,
      payee TEXT NOT NULL,
      requester_email TEXT NOT NULL,
      amount NUMERIC(14,2) NOT NULL CHECK (amount > 0),
      tax_amount NUMERIC(14,2) NOT NULL DEFAULT 0,
      status TEXT NOT NULL DEFAULT 'submitted' CHECK (status IN ('submitted', 'verified', 'awaiting_second_approval', 'approved', 'paid', 'rejected')),
      attachment_note TEXT,
      payment_method TEXT,
      payment_reference TEXT,
      verified_by TEXT, approved_by TEXT, second_approved_by TEXT, paid_by TEXT, rejected_reason TEXT,
      created_by TEXT NOT NULL,
      incurred_on DATE NOT NULL DEFAULT CURRENT_DATE,
      paid_on DATE,
      is_demo BOOLEAN NOT NULL DEFAULT FALSE,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )`);
    await pool.query(`CREATE INDEX IF NOT EXISTS finance_expenses_status_idx ON finance_expenses (status, incurred_on DESC)`);
    await pool.query(`
    CREATE TABLE IF NOT EXISTS finance_vendors (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      name TEXT NOT NULL UNIQUE,
      contact_email TEXT, contact_phone TEXT,
      tax_id TEXT, bank_account_last4 TEXT, bank_ifsc TEXT,
      payment_terms_days INTEGER NOT NULL DEFAULT 30,
      verified BOOLEAN NOT NULL DEFAULT FALSE,
      created_by TEXT NOT NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )`);
    await pool.query(`
    CREATE TABLE IF NOT EXISTS finance_vendor_bills (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      vendor_id UUID NOT NULL REFERENCES finance_vendors(id),
      bill_number TEXT NOT NULL,
      category TEXT NOT NULL DEFAULT 'Other',
      amount NUMERIC(14,2) NOT NULL CHECK (amount > 0),
      bill_date DATE NOT NULL DEFAULT CURRENT_DATE,
      due_date DATE NOT NULL,
      recurring TEXT CHECK (recurring IN ('monthly', 'quarterly', 'yearly')),
      status TEXT NOT NULL DEFAULT 'submitted' CHECK (status IN ('submitted', 'approved', 'paid', 'rejected')),
      approved_by TEXT, paid_by TEXT, payment_reference TEXT, paid_on DATE,
      created_by TEXT NOT NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      UNIQUE (vendor_id, bill_number)
    )`);
    await pool.query(`
    CREATE TABLE IF NOT EXISTS finance_budgets (
      id BIGSERIAL PRIMARY KEY,
      category TEXT NOT NULL,
      period TEXT NOT NULL CHECK (period ~ '^[0-9]{4}-[0-9]{2}$'),
      amount NUMERIC(14,2) NOT NULL CHECK (amount >= 0),
      warn_percent INTEGER NOT NULL DEFAULT 80 CHECK (warn_percent BETWEEN 1 AND 100),
      updated_by TEXT NOT NULL,
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      UNIQUE (category, period)
    )`);
    await pool.query(`
    CREATE TABLE IF NOT EXISTS finance_reconciliations (
      id BIGSERIAL PRIMARY KEY,
      payment_id UUID NOT NULL REFERENCES payments(id),
      bank_reference TEXT NOT NULL,
      bank_amount NUMERIC(14,2) NOT NULL,
      bank_date DATE NOT NULL,
      matched_by TEXT NOT NULL,
      matched_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      unmatched_by TEXT, unmatched_reason TEXT, unmatched_at TIMESTAMPTZ
    )`);
    await pool.query(`CREATE UNIQUE INDEX IF NOT EXISTS finance_recon_active_idx ON finance_reconciliations (payment_id) WHERE unmatched_at IS NULL`);
    await pool.query(`CREATE UNIQUE INDEX IF NOT EXISTS finance_recon_bankref_idx ON finance_reconciliations (bank_reference) WHERE unmatched_at IS NULL`);
    await pool.query(`CREATE TABLE IF NOT EXISTS finance_export_log (id BIGSERIAL PRIMARY KEY, admin_id TEXT NOT NULL, report TEXT NOT NULL, filters JSONB, created_at TIMESTAMPTZ NOT NULL DEFAULT NOW())`);
};
export class FinanceError extends Error {
    status;
    constructor(message, status = 400) {
        super(message);
        this.status = status;
    }
}
const getSettings = async () => {
    const { rows } = await pool.query(`SELECT key, value FROM finance_settings`);
    return { ...DEFAULT_SETTINGS, ...Object.fromEntries(rows.map((row) => [row.key, row.value])) };
};
const todayIso = () => new Date().toISOString().slice(0, 10);
const isUuid = (value) => /^[0-9a-f-]{36}$/i.test(value);
const isDate = (value) => typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(Date.parse(value));
const text = (value, max = 500) => String(value ?? "").trim().slice(0, max);
const money = (value, label = "Amount") => {
    const paise = parsePaise(typeof value === "number" ? String(value) : String(value ?? ""));
    if (paise === null || paise <= 0n)
        throw new FinanceError(`${label} must be a positive amount with up to 2 decimals.`);
    return formatPaise(paise);
};
const moneyOrZero = (value) => (value === undefined || value === null || value === "" ? "0.00" : money(value, "Tax amount"));
const INVOICE_SELECT = `
  SELECT i.*, COALESCE(f.paid, 0)::text AS paid, COALESCE(f.refunded, 0)::text AS refunded, COALESCE(adj.adjusted, 0)::text AS adjusted,
         COALESCE(f.pending_payments, 0)::int AS pending_payments, COALESCE(f.pending_refunds, 0)::int AS pending_refunds,
         COALESCE(f.failed_payments, 0)::int AS failed_payments, f.last_payment_at,
         (SELECT MAX(c.created_at) FROM finance_communications c WHERE c.invoice_id = i.id AND c.status IN ('sent', 'delivered', 'queued')) AS last_reminder_at
  FROM finance_invoices i
  LEFT JOIN LATERAL (
    SELECT SUM(a.amount) FILTER (WHERE p.status = 'success' AND p.kind = 'payment') AS paid,
           SUM(a.amount) FILTER (WHERE p.status = 'success' AND p.kind = 'refund') AS refunded,
           COUNT(*) FILTER (WHERE p.status = 'pending' AND p.kind = 'payment') AS pending_payments,
           COUNT(*) FILTER (WHERE p.status = 'pending' AND p.kind = 'refund') AS pending_refunds,
           COUNT(*) FILTER (WHERE p.status = 'failed' AND p.kind = 'payment') AS failed_payments,
           MAX(p.received_at) FILTER (WHERE p.status = 'success' AND p.kind = 'payment') AS last_payment_at
    FROM finance_payment_allocations a JOIN finance_payments p ON p.id = a.payment_id WHERE a.invoice_id = i.id
  ) f ON TRUE
  LEFT JOIN LATERAL (SELECT SUM(amount) AS adjusted FROM finance_adjustments WHERE invoice_id = i.id) adj ON TRUE`;
const dateText = (value) => (value instanceof Date ? value.toISOString().slice(0, 10) : String(value).slice(0, 10));
const presentInvoice = (row) => {
    const figures = {
        total: row.total, paid: row.paid, refunded: row.refunded, adjusted: row.adjusted, pendingPayments: row.pending_payments,
        pendingRefunds: row.pending_refunds, failedPayments: row.failed_payments, dueDate: dateText(row.due_date), hold: row.hold,
    };
    const { balance, netPaid, paidPercent } = computeBalance(figures);
    const status = deriveInvoiceStatus(figures, todayIso());
    return {
        ...row, due_date: figures.dueDate, issue_date: dateText(row.issue_date),
        next_follow_up: row.next_follow_up ? dateText(row.next_follow_up) : null,
        status, balance: formatPaise(balance), net_paid: formatPaise(netPaid), paid_percent: paidPercent, reminders_opted_out: Boolean(row.reminders_opted_out),
        balance_paise: balance,
    };
};
const publicInvoice = ({ balance_paise: _omit, ...invoice }) => invoice;
const loadInvoice = async (id, client = pool, lock = false) => {
    if (!isUuid(id))
        throw new FinanceError("Choose a valid invoice.", 404);
    // The row lock keeps concurrent payments from allocating against the same balance.
    if (lock)
        await client.query(`SELECT id FROM finance_invoices WHERE id = $1 FOR UPDATE`, [id]);
    const { rows } = await client.query(`${INVOICE_SELECT} WHERE i.id = $1`, [id]);
    if (!rows[0])
        throw new FinanceError("Invoice not found.", 404);
    return presentInvoice(rows[0]);
};
const nextInvoiceNumber = async (client) => {
    const settings = await getSettings();
    const now = new Date();
    const startMonth = Math.min(12, Math.max(1, Number(settings.financial_year_start_month) || 4));
    const startYear = now.getUTCMonth() + 1 >= startMonth ? now.getUTCFullYear() : now.getUTCFullYear() - 1;
    const fy = `${String(startYear).slice(2)}${String(startYear + 1).slice(2)}`;
    const prefix = `${settings.invoice_prefix.replace(/[^A-Za-z0-9]/g, "").slice(0, 8) || "INV"}/${fy}/`;
    await client.query(`SELECT pg_advisory_xact_lock(hashtext('finance_invoice_number'))`);
    const { rows } = await client.query(`SELECT COALESCE(MAX(SPLIT_PART(number, '/', 3)::int), 0) + 1 AS n FROM finance_invoices WHERE number LIKE $1`, [`${prefix}%`]);
    return `${prefix}${String(rows[0].n).padStart(4, "0")}`;
};
// ---------- Channels and reminders ----------
const channelStatus = () => {
    const smtpReal = Boolean(process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS) && process.env.EMAIL_PREVIEW !== "true";
    return {
        in_app: { configured: Boolean(notifier), label: "In-app notification", note: "Sent to customers who have a ScoreNow account linked to the invoice." },
        email: { configured: smtpReal && Boolean(mailer), label: "Email", note: smtpReal ? "Sent through your SMTP account. Delivery receipts are not available." : "SMTP is not configured." },
        whatsapp: { configured: false, label: "WhatsApp", note: "Not configured. Connect an approved WhatsApp Business provider and templates to enable it." },
        sms: { configured: false, label: "SMS", note: "Not configured. Connect an SMS provider with DLT-registered templates to enable it." },
    };
};
const paymentLink = async (invoiceId) => {
    const base = (await getSettings()).public_base_url.replace(/\/+$/, "");
    return base ? `${base}/pay/${invoiceId}` : "";
};
const buildReminder = async (invoice, templateKey) => {
    const key = templateKey && REMINDER_TEMPLATES.some((t) => t.key === templateKey) ? templateKey : templateForStatus(invoice.status);
    const template = REMINDER_TEMPLATES.find((t) => t.key === key);
    const link = await paymentLink(String(invoice.id));
    // Only the outstanding balance is ever quoted, never the original invoice total.
    const message = template.build({ name: String(invoice.customer_name), number: String(invoice.number), balance: invoice.balance, dueDate: invoice.due_date, link: link || "(payment link not configured)" });
    return { templateKey: key, templateLabel: template.label, message, link, balance: invoice.balance };
};
const sendReminder = async (invoiceId, channel, actor, templateKey) => {
    const invoice = await loadInvoice(invoiceId); // fresh read: status and balance are re-validated right before sending
    const settings = await getSettings();
    const eligibility = checkReminderEligibility({
        status: invoice.status, balancePaise: invoice.balance_paise, lastReminderAt: invoice.last_reminder_at, now: new Date(),
        quietHours: Number(settings.reminder_quiet_hours) || 0, optedOut: invoice.reminders_opted_out,
    });
    if (!eligibility.ok)
        throw new FinanceError(eligibility.reason, 409);
    const channels = channelStatus();
    if (!channels[channel].configured)
        throw new FinanceError(`${channels[channel].label} is not configured, so nothing was sent.`, 409);
    if (!(await paymentLink(String(invoice.id))))
        throw new FinanceError("Set the public website address in Finance Settings so reminders can include a secure payment link.", 409);
    const built = await buildReminder(invoice, templateKey);
    let status = "sent";
    let detail = "";
    try {
        if (channel === "in_app") {
            if (!invoice.user_id || !notifier)
                throw new Error("This customer has no linked ScoreNow account.");
            await notifier(String(invoice.user_id), `Payment reminder: ${invoice.number}`, built.message);
            detail = "Added to the customer's in-app notifications.";
        }
        else if (channel === "email") {
            if (!invoice.customer_email || !mailer)
                throw new Error("This customer has no email address on file.");
            const accepted = await mailer(String(invoice.customer_email), `Payment reminder for invoice ${invoice.number}`, built.message);
            if (!accepted)
                throw new Error("The mail server did not accept the message.");
            detail = "Accepted by the mail server.";
        }
    }
    catch (error) {
        status = "failed";
        detail = error instanceof Error ? error.message : "Sending failed.";
    }
    const { rows } = await pool.query(`INSERT INTO finance_communications (invoice_id, customer_name, channel, template_key, message, balance_snapshot, status, detail, sent_by)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9) RETURNING id`, [invoice.id, invoice.customer_name, channel, built.templateKey, built.message, invoice.balance, status, detail, actor]);
    return { id: rows[0].id, status, detail, balance: invoice.balance };
};
// ---------- Reporting helpers ----------
const periodRange = (period) => {
    const now = new Date();
    const y = now.getUTCFullYear();
    const m = now.getUTCMonth();
    const iso = (d) => d.toISOString().slice(0, 10);
    if (period === "quarter") {
        const q = Math.floor(m / 3) * 3;
        return { from: iso(new Date(Date.UTC(y, q, 1))), to: iso(new Date(Date.UTC(y, q + 3, 0))) };
    }
    if (period === "year")
        return { from: `${y}-01-01`, to: `${y}-12-31` };
    return { from: iso(new Date(Date.UTC(y, m, 1))), to: iso(new Date(Date.UTC(y, m + 1, 0))) };
};
// One row per money movement across the whole product, so the register and every report read the same data.
const TRANSACTIONS_SQL = `
  SELECT 'PAY-' || UPPER(LEFT(p.id::text, 8)) AS txn_id, COALESCE(p.paid_at, p.created_at) AS occurred_at,
         COALESCE(NULLIF(TRIM(u.full_name), ''), u.email, 'Customer') AS party, 'customer_receipt' AS type,
         (p.amount + p.gst_amount) AS amount, p.currency AS currency, p.gateway AS method, COALESCE(p.gateway_payment_id, p.gateway_order_id) AS reference,
         CASE p.status WHEN 'paid' THEN 'success' WHEN 'failed' THEN 'failed' ELSE 'pending' END AS status,
         'inflow' AS direction, COALESCE(p.invoice_number, '') AS source_ref, p.id::text AS source_id
  FROM payments p JOIN users u ON u.id = p.user_id
  UNION ALL
  SELECT 'FPY-' || UPPER(LEFT(fp.id::text, 8)), fp.received_at, i.customer_name,
         CASE fp.kind WHEN 'refund' THEN 'refund' ELSE 'invoice_payment' END, fp.amount, i.currency, fp.method, fp.reference, fp.status,
         CASE fp.kind WHEN 'refund' THEN 'outflow' ELSE 'inflow' END, i.number, fp.id::text
  FROM finance_payments fp JOIN finance_payment_allocations a ON a.payment_id = fp.id JOIN finance_invoices i ON i.id = a.invoice_id
  UNION ALL
  SELECT 'RFD-' || r.id, COALESCE(r.decided_at, r.created_at), COALESCE(NULLIF(TRIM(u.full_name), ''), u.email, 'Customer'), 'refund',
         (p.amount + p.gst_amount), p.currency, p.gateway, p.gateway_payment_id,
         CASE r.status WHEN 'processed' THEN 'success' WHEN 'rejected' THEN 'failed' ELSE 'pending' END, 'outflow', COALESCE(p.invoice_number, ''), r.id::text
  FROM refund_requests r JOIN payments p ON p.id = r.payment_id JOIN users u ON u.id = r.user_id
  UNION ALL
  SELECT 'PAYR-' || h.month || '-' || UPPER(LEFT(MD5(h.email), 4)), COALESCE(h.paid_on::timestamptz, h.updated_at), COALESCE(a.full_name, h.email), 'payroll',
         h.net::numeric, 'INR', 'bank_transfer', NULL, CASE h.status WHEN 'paid' THEN 'success' ELSE 'pending' END, 'outflow', h.month, h.month || ':' || h.email
  FROM hr_payroll h LEFT JOIN admin_accounts a ON a.email = h.email
  UNION ALL
  SELECT 'COM-' || UPPER(LEFT(c.id::text, 8)), COALESCE(c.paid_at, c.created_at), c.payee_email, 'commission_payout',
         (c.amount_paise / 100.0)::numeric(14,2), 'INR', 'bank_transfer', NULL, CASE c.status WHEN 'paid' THEN 'success' ELSE 'pending' END, 'outflow', c.source, c.id::text
  FROM partner_commissions c
  UNION ALL
  SELECT 'EXP-' || UPPER(LEFT(e.id::text, 8)), COALESCE(e.paid_on::timestamptz, e.created_at), e.payee, 'expense', e.amount, 'INR', COALESCE(e.payment_method, ''), e.payment_reference,
         CASE e.status WHEN 'paid' THEN 'success' WHEN 'rejected' THEN 'failed' ELSE 'pending' END, 'outflow', e.category, e.id::text
  FROM finance_expenses e
  UNION ALL
  SELECT 'VBL-' || UPPER(LEFT(b.id::text, 8)), COALESCE(b.paid_on::timestamptz, b.created_at), v.name, 'vendor_payment', b.amount, 'INR', 'bank_transfer', b.payment_reference,
         CASE b.status WHEN 'paid' THEN 'success' WHEN 'rejected' THEN 'failed' ELSE 'pending' END, 'outflow', b.bill_number, b.id::text
  FROM finance_vendor_bills b JOIN finance_vendors v ON v.id = b.vendor_id`;
const csvCell = (value) => {
    const raw = value instanceof Date ? value.toISOString() : String(value ?? "");
    // Leading formula characters are neutralised so spreadsheets do not execute exported text.
    const safe = /^[=+\-@]/.test(raw) ? `'${raw}` : raw;
    return `"${safe.replaceAll('"', '""')}"`;
};
const toCsv = (rows) => {
    if (!rows.length)
        return "";
    const headers = Object.keys(rows[0]);
    return [headers.join(","), ...rows.map((row) => headers.map((header) => csvCell(row[header])).join(","))].join("\n");
};
export const getCustomerBilling = async (userId, email, mobile) => {
    const { rows } = await pool.query(`${INVOICE_SELECT} WHERE i.user_id = $1 OR ($2::text IS NOT NULL AND lower(i.customer_email) = lower($2)) OR ($3::text IS NOT NULL AND i.customer_mobile = $3)
     ORDER BY i.created_at DESC LIMIT 50`, [userId, email, mobile]);
    const invoices = rows.map(presentInvoice);
    let billed = 0n;
    let received = 0n;
    let pending = 0n;
    for (const inv of invoices) {
        billed += parsePaise(inv.total) ?? 0n;
        received += parsePaise(inv.net_paid) ?? 0n;
        if (!["written_off", "closed"].includes(inv.status))
            pending += inv.balance_paise;
    }
    return {
        summary: { billed: formatPaise(billed), received: formatPaise(received), pending: formatPaise(pending) },
        invoices: invoices.map(publicInvoice),
    };
};
export const createFinanceRouter = ({ requireAdmin, requireOwner, actor, audit }) => {
    const router = Router();
    router.use(requireAdmin, requireOwner);
    const route = (handler) => (request, response) => {
        handler(request, response).catch((error) => {
            if (error instanceof FinanceError) {
                response.status(error.status).json({ message: error.message });
                return;
            }
            const code = error.code;
            if (code === "23505") {
                response.status(409).json({ message: "This record already exists (duplicate reference or number)." });
                return;
            }
            console.error("Finance request failed", error);
            response.status(500).json({ message: "Something went wrong. Please try again." });
        });
    };
    const param = (request, name) => String(request.params[name] ?? "");
    // ----- Settings -----
    router.get("/settings", route(async (_request, response) => {
        response.json({ settings: await getSettings(), channels: channelStatus(), categories: EXPENSE_CATEGORIES });
    }));
    router.put("/settings", route(async (request, response) => {
        const body = (request.body ?? {});
        const next = {};
        for (const key of Object.keys(DEFAULT_SETTINGS))
            if (body[key] !== undefined)
                next[key] = text(body[key], 200);
        if (next.reminder_quiet_hours !== undefined && !/^\d{1,3}$/.test(next.reminder_quiet_hours))
            throw new FinanceError("Quiet period must be a number of hours.");
        if (next.second_approval_limit !== undefined && parsePaise(next.second_approval_limit) === null)
            throw new FinanceError("Second-approval limit must be an amount.");
        if (next.financial_year_start_month !== undefined && !/^(1[0-2]|[1-9])$/.test(next.financial_year_start_month))
            throw new FinanceError("Financial year start must be a month from 1 to 12.");
        if (next.separation_of_duties !== undefined && !["standard", "strict"].includes(next.separation_of_duties))
            throw new FinanceError("Choose a valid approval mode.");
        if (next.public_base_url && !/^https:\/\/[^\s]+$/i.test(next.public_base_url))
            throw new FinanceError("The website address must start with https://");
        if (next.reminder_cadence_days !== undefined && !/^\d{1,3}(,\d{1,3}){0,5}$/.test(next.reminder_cadence_days))
            throw new FinanceError("Cadence is a comma-separated list of days, for example 3,7,14.");
        const before = await getSettings();
        for (const [key, value] of Object.entries(next)) {
            await pool.query(`INSERT INTO finance_settings (key, value, updated_by) VALUES ($1, $2, $3) ON CONFLICT (key) DO UPDATE SET value = $2, updated_by = $3, updated_at = NOW()`, [key, value, actor(response)]);
        }
        audit(request, response, "finance.settings.update", { type: "finance_settings", details: { before: Object.fromEntries(Object.keys(next).map((k) => [k, before[k]])), after: next } });
        response.json({ settings: await getSettings() });
    }));
    // ----- Overview -----
    router.get("/overview", route(async (request, response) => {
        const period = ["month", "quarter", "year"].includes(String(request.query.period)) ? String(request.query.period) : "month";
        const { from, to } = periodRange(period);
        const range = [from, to];
        const one = async (sql, params = range) => Number((await pool.query(sql, params)).rows[0]?.v ?? 0);
        const [gatewayGross, gatewayNet, invoiceCash, invoiceRefunds, gatewayRefunds, expenses, payroll, commissions, vendors, refundsPending, payrollPayable, commissionPayable] = await Promise.all([
            one(`SELECT SUM(amount + gst_amount) AS v FROM payments WHERE status = 'paid' AND paid_at::date BETWEEN $1 AND $2`),
            one(`SELECT SUM(amount) AS v FROM payments WHERE status = 'paid' AND paid_at::date BETWEEN $1 AND $2`),
            one(`SELECT SUM(amount) AS v FROM finance_payments WHERE kind = 'payment' AND status = 'success' AND received_at::date BETWEEN $1 AND $2`),
            one(`SELECT SUM(amount) AS v FROM finance_payments WHERE kind = 'refund' AND status = 'success' AND received_at::date BETWEEN $1 AND $2`),
            one(`SELECT SUM(p.amount + p.gst_amount) AS v FROM refund_requests r JOIN payments p ON p.id = r.payment_id WHERE r.status = 'processed' AND r.decided_at::date BETWEEN $1 AND $2`),
            one(`SELECT SUM(amount) AS v FROM finance_expenses WHERE status = 'paid' AND paid_on BETWEEN $1 AND $2`),
            one(`SELECT SUM(net) AS v FROM hr_payroll WHERE status = 'paid' AND paid_on BETWEEN $1 AND $2`),
            one(`SELECT SUM(amount_paise) / 100.0 AS v FROM partner_commissions WHERE status = 'paid' AND paid_at::date BETWEEN $1 AND $2`),
            one(`SELECT SUM(amount) AS v FROM finance_vendor_bills WHERE status = 'paid' AND paid_on BETWEEN $1 AND $2`),
            one(`SELECT SUM(p.amount + p.gst_amount) AS v FROM refund_requests r JOIN payments p ON p.id = r.payment_id WHERE r.status IN ('pending', 'approved')`, []),
            one(`SELECT SUM(net) AS v FROM hr_payroll WHERE status = 'draft'`, []),
            one(`SELECT SUM(amount_paise) / 100.0 AS v FROM partner_commissions WHERE status = 'pending'`, []),
        ]);
        const bankMatched = await one(`SELECT SUM(bank_amount) AS v FROM finance_reconciliations WHERE unmatched_at IS NULL AND bank_date BETWEEN $1 AND $2`);
        const grossCollections = gatewayGross + invoiceCash;
        const refunds = invoiceRefunds + gatewayRefunds;
        const revenue = gatewayNet + invoiceCash - invoiceRefunds;
        const totalExpenses = expenses + payroll + commissions + vendors;
        const num = (v) => v.toFixed(2);
        const invoices = (await pool.query(`${INVOICE_SELECT} ORDER BY i.due_date ASC LIMIT 1000`)).rows.map(presentInvoice);
        const open = invoices.filter((inv) => inv.balance_paise > 0n && !["written_off", "closed"].includes(inv.status));
        const outstanding = open.reduce((sum, inv) => sum + inv.balance_paise, 0n);
        const collection = {};
        for (const inv of invoices) {
            const entry = collection[inv.status] ?? { count: 0, amount: "0.00" };
            entry.count += 1;
            entry.amount = formatPaise((parsePaise(entry.amount) ?? 0n) + inv.balance_paise);
            collection[inv.status] = entry;
        }
        const settings = await getSettings();
        const reminderQueue = open.filter((inv) => checkReminderEligibility({
            status: inv.status, balancePaise: inv.balance_paise, lastReminderAt: inv.last_reminder_at, now: new Date(),
            quietHours: Number(settings.reminder_quiet_hours) || 0, optedOut: inv.reminders_opted_out,
        }).ok && (inv.status === "overdue" || inv.status === "partially_paid" || inv.status === "payment_pending")).slice(0, 8).map(publicInvoice);
        const trend = (await pool.query(`
      WITH months AS (SELECT to_char(d, 'YYYY-MM') AS month FROM generate_series(date_trunc('month', CURRENT_DATE) - INTERVAL '5 months', date_trunc('month', CURRENT_DATE), INTERVAL '1 month') d)
      SELECT m.month,
        (COALESCE((SELECT SUM(amount) FROM payments WHERE status = 'paid' AND to_char(paid_at, 'YYYY-MM') = m.month), 0)
         + COALESCE((SELECT SUM(amount) FROM finance_payments WHERE kind = 'payment' AND status = 'success' AND to_char(received_at, 'YYYY-MM') = m.month), 0))::text AS revenue,
        (COALESCE((SELECT SUM(amount) FROM finance_expenses WHERE status = 'paid' AND to_char(paid_on, 'YYYY-MM') = m.month), 0)
         + COALESCE((SELECT SUM(net) FROM hr_payroll WHERE status = 'paid' AND to_char(paid_on, 'YYYY-MM') = m.month), 0)
         + COALESCE((SELECT SUM(amount_paise) / 100.0 FROM partner_commissions WHERE status = 'paid' AND to_char(paid_at, 'YYYY-MM') = m.month), 0)
         + COALESCE((SELECT SUM(amount) FROM finance_vendor_bills WHERE status = 'paid' AND to_char(paid_on, 'YYYY-MM') = m.month), 0))::text AS expense
      FROM months m ORDER BY m.month`)).rows;
        const revenueBreakdown = (await pool.query(`
      SELECT COALESCE(plan_id, CASE WHEN report_bureau IS NOT NULL THEN 'Credit report' ELSE 'Other' END) AS label, SUM(amount)::text AS amount
      FROM payments WHERE status = 'paid' AND paid_at::date BETWEEN $1 AND $2 GROUP BY 1 ORDER BY SUM(amount) DESC LIMIT 6`, range)).rows;
        const expenseBreakdown = (await pool.query(`
      SELECT label, amount::text FROM (
        SELECT category AS label, SUM(amount) AS amount FROM finance_expenses WHERE status = 'paid' AND paid_on BETWEEN $1 AND $2 GROUP BY 1
        UNION ALL SELECT 'Payroll', SUM(net) FROM hr_payroll WHERE status = 'paid' AND paid_on BETWEEN $1 AND $2
        UNION ALL SELECT 'Commissions', SUM(amount_paise) / 100.0 FROM partner_commissions WHERE status = 'paid' AND paid_at::date BETWEEN $1 AND $2
        UNION ALL SELECT 'Vendors', SUM(amount) FROM finance_vendor_bills WHERE status = 'paid' AND paid_on BETWEEN $1 AND $2
      ) x WHERE amount IS NOT NULL AND amount > 0 ORDER BY amount DESC`, range)).rows;
        const upcoming = (await pool.query(`
      SELECT 'Vendor bill' AS kind, v.name AS label, b.amount::text AS amount, b.due_date::text AS due FROM finance_vendor_bills b JOIN finance_vendors v ON v.id = b.vendor_id
        WHERE b.status IN ('submitted', 'approved') AND b.due_date <= CURRENT_DATE + 14
      UNION ALL SELECT 'Expense', e.payee, e.amount::text, e.incurred_on::text FROM finance_expenses e WHERE e.status = 'approved'
      ORDER BY due LIMIT 8`)).rows;
        const approvals = (await pool.query(`
      SELECT 'Expenses to review' AS kind, COUNT(*)::text AS n FROM finance_expenses WHERE status IN ('submitted', 'verified', 'awaiting_second_approval')
      UNION ALL SELECT 'Vendor bills to approve', COUNT(*)::text FROM finance_vendor_bills WHERE status = 'submitted'
      UNION ALL SELECT 'Refunds to decide', COUNT(*)::text FROM refund_requests WHERE status = 'pending'`)).rows.filter((row) => Number(row.n) > 0);
        const failedPayments = await one(`SELECT COUNT(*) AS v FROM payments WHERE status = 'failed' AND created_at > NOW() - INTERVAL '7 days'`, []);
        const alerts = [];
        const overdueCount = open.filter((inv) => inv.status === "overdue").length;
        if (overdueCount)
            alerts.push({ tone: "danger", text: `${overdueCount} invoice${overdueCount === 1 ? " is" : "s are"} overdue`, section: "finDues" });
        if (failedPayments)
            alerts.push({ tone: "warn", text: `${failedPayments} failed payment attempt${failedPayments === 1 ? "" : "s"} in the last 7 days`, section: "finTransactions" });
        if (refundsPending)
            alerts.push({ tone: "warn", text: `Refunds worth ₹${num(refundsPending)} are waiting for a decision`, section: "finTransactions" });
        const recent = (await pool.query(`SELECT * FROM (${TRANSACTIONS_SQL}) t ORDER BY occurred_at DESC LIMIT 8`)).rows;
        response.json({
            period, from, to, generatedAt: new Date().toISOString(),
            kpis: {
                grossCollections: num(grossCollections), netCollections: num(grossCollections - refunds), recognisedRevenue: num(revenue), expenses: num(totalExpenses),
                netProfit: num(revenue - totalExpenses), reconciledBank: bankMatched ? num(bankMatched) : null, outstandingDues: formatPaise(outstanding),
                payrollPayable: num(payrollPayable), commissionPayable: num(commissionPayable), refundsPending: num(refundsPending),
            },
            notes: {
                grossCollections: "Cash received through the gateway (including GST) and recorded invoice payments.",
                recognisedRevenue: "Collections excluding GST, less refunds. Treated as revenue when paid; confirm your policy with your CA.",
                reconciledBank: bankMatched ? "Bank credits matched to gateway payments." : "No bank credits matched yet. Bank statement import is not connected.",
            },
            trend, revenueBreakdown, expenseBreakdown, collection, upcoming, approvals, alerts, recent, reminderQueue,
        });
    }));
    // ----- Transactions -----
    const transactionFilter = (query) => {
        const where = [];
        const params = [];
        const add = (sql, value) => { params.push(value); where.push(sql.replace("?", `$${params.length}`)); };
        if (text(query.type))
            add("type = ?", text(query.type));
        if (text(query.status))
            add("status = ?", text(query.status));
        if (isDate(query.from))
            add("occurred_at::date >= ?", query.from);
        if (isDate(query.to))
            add("occurred_at::date <= ?", query.to);
        const q = text(query.q, 100);
        if (q)
            add("(party ILIKE ? OR txn_id ILIKE ? OR COALESCE(reference, '') ILIKE ? OR source_ref ILIKE ?)".replaceAll("?", "$" + (params.length + 1)), `%${q}%`);
        return { clause: where.length ? `WHERE ${where.join(" AND ")}` : "", params };
    };
    router.get("/transactions", route(async (request, response) => {
        const page = Math.max(1, Number(request.query.page) || 1);
        const { clause, params } = transactionFilter(request.query);
        const [rows, totals] = await Promise.all([
            pool.query(`SELECT * FROM (${TRANSACTIONS_SQL}) t ${clause} ORDER BY occurred_at DESC LIMIT 25 OFFSET ${(page - 1) * 25}`, params),
            pool.query(`SELECT COUNT(*)::text AS n,
        COALESCE(SUM(amount) FILTER (WHERE direction = 'inflow' AND status = 'success'), 0)::text AS inflow,
        COALESCE(SUM(amount) FILTER (WHERE direction = 'outflow' AND status = 'success'), 0)::text AS outflow FROM (${TRANSACTIONS_SQL}) t ${clause}`, params),
        ]);
        response.json({ transactions: rows.rows, total: Number(totals.rows[0].n), inflow: totals.rows[0].inflow, outflow: totals.rows[0].outflow, page, pageSize: 25 });
    }));
    router.get("/transactions/export", route(async (request, response) => {
        const { clause, params } = transactionFilter(request.query);
        const { rows } = await pool.query(`SELECT txn_id, occurred_at, party, type, amount, currency, method, reference, status, source_ref FROM (${TRANSACTIONS_SQL}) t ${clause} ORDER BY occurred_at DESC LIMIT 10000`, params);
        await pool.query(`INSERT INTO finance_export_log (admin_id, report, filters) VALUES ($1, 'transactions', $2)`, [actor(response), JSON.stringify(request.query)]);
        audit(request, response, "finance.export", { type: "transactions", details: { rows: rows.length } });
        response.set({ "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="transactions-${todayIso()}.csv"` }).send(toCsv(rows));
    }));
    // Suggestions for the "Customer name" box: platform customers plus people already billed.
    router.get("/customer-lookup", route(async (request, response) => {
        const q = text(request.query.q, 100);
        const like = `%${q.replace(/[\\%_]/g, "\\$&")}%`;
        const [platform, billed] = await Promise.all([
            pool.query(`SELECT id::text, full_name AS name, email, mobile FROM users
          WHERE $1 = '%%' OR full_name ILIKE $1 OR email ILIKE $1 OR mobile ILIKE $1
          ORDER BY full_name LIMIT 8`, [like]),
            pool.query(`SELECT DISTINCT ON (lower(customer_name), coalesce(customer_email, customer_mobile, ''))
                customer_name AS name, customer_email AS email, customer_mobile AS mobile, customer_gstin AS gstin, user_id::text
           FROM finance_invoices
          WHERE $1 = '%%' OR customer_name ILIKE $1 OR customer_email ILIKE $1 OR customer_mobile ILIKE $1
          ORDER BY lower(customer_name), coalesce(customer_email, customer_mobile, ''), created_at DESC LIMIT 8`, [like]),
        ]);
        const seen = new Set();
        const results = [];
        const add = (name, email, mobile, gstin, userId, source) => {
            const key = (email || mobile || name).toLowerCase();
            if (!name || seen.has(key))
                return;
            seen.add(key);
            results.push({ name, email, mobile, gstin, userId, source });
        };
        for (const row of billed.rows)
            add(row.name, row.email, row.mobile, row.gstin, row.user_id, "billed");
        for (const row of platform.rows)
            add(row.name, row.email, row.mobile, null, row.id, "customer");
        response.json({ customers: results.slice(0, 10) });
    }));
    // ----- Customer ledger: billed / received / pending per customer -----
    router.get("/customers", route(async (request, response) => {
        const q = text(request.query.q, 100).toLowerCase();
        const { rows } = await pool.query(`${INVOICE_SELECT} ORDER BY i.created_at DESC LIMIT 2000`);
        const groups = new Map();
        for (const inv of rows.map(presentInvoice)) {
            const key = String(inv.customer_email || inv.customer_mobile || inv.customer_name).toLowerCase();
            const g = groups.get(key) ?? { key, name: inv.customer_name, email: inv.customer_email, mobile: inv.customer_mobile, billed: 0n, paid: 0n, pending: 0n, invoices: 0, last_payment_at: null, items: [] };
            const open = !["written_off", "closed"].includes(inv.status);
            g.billed += parsePaise(inv.total) ?? 0n;
            g.paid += parsePaise(inv.net_paid) ?? 0n;
            if (open)
                g.pending += inv.balance_paise;
            g.invoices += 1;
            if (inv.last_payment_at && (!g.last_payment_at || inv.last_payment_at > g.last_payment_at))
                g.last_payment_at = inv.last_payment_at;
            g.items.push(publicInvoice(inv));
            groups.set(key, g);
        }
        let customers = [...groups.values()];
        if (q)
            customers = customers.filter((c) => `${c.name} ${c.email ?? ""} ${c.mobile ?? ""}`.toLowerCase().includes(q));
        customers.sort((a, b) => (b.pending > a.pending ? 1 : b.pending < a.pending ? -1 : 0));
        const sum = (pick) => formatPaise(customers.reduce((t, c) => t + pick(c), 0n));
        response.json({
            customers: customers.map((c) => ({ ...c, billed: formatPaise(c.billed), paid: formatPaise(c.paid), pending: formatPaise(c.pending) })),
            totals: { billed: sum((c) => c.billed), paid: sum((c) => c.paid), pending: sum((c) => c.pending) },
        });
    }));
    // ----- Invoices and dues -----
    router.get("/invoices", route(async (request, response) => {
        const status = text(request.query.status);
        const q = text(request.query.q, 100).toLowerCase();
        const duesOnly = request.query.dues === "1";
        const { rows } = await pool.query(`${INVOICE_SELECT} ORDER BY i.created_at DESC LIMIT 1000`);
        let invoices = rows.map(presentInvoice);
        if (duesOnly)
            invoices = invoices.filter((inv) => inv.balance_paise > 0n && !["written_off", "closed", "refunded"].includes(inv.status));
        if (status && INVOICE_STATUSES.includes(status))
            invoices = invoices.filter((inv) => inv.status === status);
        if (q)
            invoices = invoices.filter((inv) => `${inv.number} ${inv.customer_name} ${inv.customer_email ?? ""} ${inv.customer_mobile ?? ""}`.toLowerCase().includes(q));
        const today = todayIso();
        const ageing = Object.fromEntries(AGEING_BUCKETS.map((bucket) => [bucket, 0n]));
        for (const inv of invoices)
            if (inv.balance_paise > 0n)
                ageing[ageingBucket(inv.due_date, today)] += inv.balance_paise;
        response.json({
            invoices: invoices.slice(0, 200).map(publicInvoice),
            summary: {
                count: invoices.length,
                outstanding: formatPaise(invoices.reduce((sum, inv) => sum + inv.balance_paise, 0n)),
                ageing: Object.fromEntries(Object.entries(ageing).map(([k, v]) => [k, formatPaise(v)])),
            },
        });
    }));
    router.post("/invoices", route(async (request, response) => {
        const body = (request.body ?? {});
        const customerName = text(body.customerName, 150);
        const billType = text(body.billType, 10) === "gst" ? "gst" : "non_gst";
        const gstRate = billType === "gst" ? text(body.gstRate, 5) || "18" : "0";
        if (!GST_RATES.includes(gstRate))
            throw new FinanceError("Choose a GST rate.");
        const gstin = text(body.customerGstin, 15).toUpperCase();
        if (gstin && !GSTIN_PATTERN.test(gstin))
            throw new FinanceError("Enter a valid 15-character customer GSTIN, or leave it empty.");
        // For GST bills the entered amount is the value before GST; GST is added on top in whole paise.
        const base = parsePaise(money(body.total, "Amount")) ?? 0n;
        const gstPaise = (base * BigInt(gstRate) * 2n + 100n) / 200n;
        const total = formatPaise(base + gstPaise);
        const gstAmount = formatPaise(gstPaise);
        if (customerName.length < 2)
            throw new FinanceError("Enter the customer's name.");
        if (!isDate(body.dueDate))
            throw new FinanceError("Choose a due date.");
        const email = text(body.customerEmail, 200).toLowerCase();
        if (email && !/^\S+@\S+\.\S+$/.test(email))
            throw new FinanceError("Enter a valid customer email.");
        let userId = null;
        if (email)
            userId = (await pool.query(`SELECT id FROM users WHERE lower(email) = $1`, [email])).rows[0]?.id ?? null;
        const paidNow = body.paidNow === undefined || body.paidNow === "" || body.paidNow === null ? null : money(body.paidNow, "Amount received");
        if (paidNow && (parsePaise(paidNow) ?? 0n) > (parsePaise(total) ?? 0n))
            throw new FinanceError("Amount received is more than the amount to be paid.");
        const payMethod = text(body.method, 30) || "upi";
        if (paidNow && !PAYMENT_METHODS.includes(payMethod))
            throw new FinanceError("Choose how it was received.");
        const client = await pool.connect();
        try {
            await client.query("BEGIN");
            const number = await nextInvoiceNumber(client);
            const { rows } = await client.query(`INSERT INTO finance_invoices (number, user_id, customer_name, customer_email, customer_mobile, description, total, tax_amount, due_date, payment_terms, follow_up_owner, created_by, bill_type, gst_rate, supply_type, customer_gstin, customer_address)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17) RETURNING id`, [number, userId, customerName, email || null, text(body.customerMobile, 20) || null, text(body.description, 500), total, gstAmount, body.dueDate,
                text(body.paymentTerms, 200), text(body.followUpOwner, 120) || null, actor(response), billType, gstRate,
                text(body.supplyType, 10) === "inter" ? "inter" : "intra", gstin || null, text(body.customerAddress, 300) || null]);
            if (paidNow) {
                const pay = await client.query(`INSERT INTO finance_payments (kind, amount, method, status, reference, proof_note, idempotency_key, recorded_by) VALUES ('payment', $1, $2, 'success', $3, 'Recorded with the customer record', $4, $5) RETURNING id`, [paidNow, payMethod, text(body.reference, 120) || null, text(body.idempotencyKey, 100) || null, actor(response)]);
                await client.query(`INSERT INTO finance_payment_allocations (payment_id, invoice_id, amount) VALUES ($1, $2, $3)`, [pay.rows[0].id, rows[0].id, paidNow]);
            }
            await client.query("COMMIT");
            audit(request, response, "finance.invoice.create", { type: "invoice", id: rows[0].id, details: { number, total } });
            response.status(201).json({ id: rows[0].id, number });
        }
        catch (error) {
            await client.query("ROLLBACK");
            throw error;
        }
        finally {
            client.release();
        }
    }));
    // Printable bill: "Tax Invoice" with the GST split for GST bills, a plain invoice otherwise.
    router.get("/invoices/:id/bill", route(async (request, response) => {
        const inv = await loadInvoice(param(request, "id"));
        const settings = await getSettings();
        const gst = inv.bill_type === "gst";
        const gstPaise = parsePaise(String(inv.tax_amount)) ?? 0n;
        const totalPaise = parsePaise(String(inv.total)) ?? 0n;
        const taxable = formatPaise(totalPaise - gstPaise);
        const half = formatPaise(gstPaise / 2n);
        const rate = Number(inv.gst_rate);
        const row = (name, value) => `<tr><td>${name}</td><td class="r">₹${escapeHtml(value)}</td></tr>`;
        const taxRows = !gst ? "" : inv.supply_type === "inter"
            ? row(`IGST @ ${rate}%`, formatPaise(gstPaise))
            : row(`CGST @ ${rate / 2}%`, half) + row(`SGST @ ${rate / 2}%`, formatPaise(gstPaise - gstPaise / 2n));
        const html = `<!doctype html><html><head><meta charset="utf-8"><title>${escapeHtml(inv.number)}</title><style>
body{font:14px/1.5 system-ui,sans-serif;color:#0c1f55;max-width:760px;margin:24px auto;padding:0 16px}h1{margin:0;font-size:22px}table{width:100%;border-collapse:collapse;margin:14px 0}
td,th{padding:8px;border-bottom:1px solid #dcdde6;text-align:left}.r{text-align:right}.top{display:flex;justify-content:space-between;gap:16px;flex-wrap:wrap}small{color:#5e6a85}
.total td{font-weight:700;font-size:16px}@media print{button{display:none}}</style></head><body>
<button onclick="window.print()">Print / Save as PDF</button>
<div class="top"><div><h1>${gst ? "Tax Invoice" : "Invoice"}</h1><small>${gst ? "" : "GST not charged on this invoice"}</small></div>
<div class="r"><b>${escapeHtml(settings.business_name || "ScoreNow")}</b><br>${settings.business_gstin ? `GSTIN: ${escapeHtml(settings.business_gstin)}<br>` : ""}${escapeHtml(settings.business_address)}</div></div>
<p><b>Invoice no:</b> ${escapeHtml(inv.number)}<br><b>Date:</b> ${escapeHtml(inv.issue_date)}<br><b>Due date:</b> ${escapeHtml(inv.due_date)}</p>
<p><b>Billed to</b><br>${escapeHtml(inv.customer_name)}<br>${escapeHtml(inv.customer_address ?? "")}${inv.customer_address ? "<br>" : ""}${inv.customer_gstin ? `GSTIN: ${escapeHtml(inv.customer_gstin)}<br>` : ""}${escapeHtml(inv.customer_email ?? "")} ${escapeHtml(inv.customer_mobile ?? "")}</p>
<table><tr><th>Description</th><th class="r">Amount</th></tr>${row(escapeHtml(inv.description || "Services"), taxable)}${taxRows}
<tr class="total"><td>Total</td><td class="r">₹${escapeHtml(inv.total)}</td></tr>${row("Received so far", inv.net_paid)}<tr class="total"><td>Balance due</td><td class="r">₹${escapeHtml(inv.balance)}</td></tr></table>
${gst && !settings.business_gstin ? "<p><small>Add your business GSTIN in Finance Settings so it appears on this tax invoice.</small></p>" : ""}</body></html>`;
        audit(request, response, "finance.invoice.bill_view", { type: "invoice", id: String(inv.id) });
        response.type("html").send(html);
    }));
    router.get("/invoices/:id", route(async (request, response) => {
        const invoice = await loadInvoice(param(request, "id"));
        const [payments, adjustments, communications] = await Promise.all([
            pool.query(`SELECT p.id, p.kind, p.amount::text AS amount, p.method, p.status, p.reference, p.proof_note, p.received_at, p.recorded_by, a.amount::text AS allocated
                  FROM finance_payment_allocations a JOIN finance_payments p ON p.id = a.payment_id WHERE a.invoice_id = $1 ORDER BY p.received_at DESC`, [invoice.id]),
            pool.query(`SELECT id, kind, amount::text AS amount, reason, created_by, created_at FROM finance_adjustments WHERE invoice_id = $1 ORDER BY created_at DESC`, [invoice.id]),
            pool.query(`SELECT id, channel, template_key, message, balance_snapshot::text AS balance_snapshot, status, detail, sent_by, created_at FROM finance_communications WHERE invoice_id = $1 ORDER BY created_at DESC LIMIT 30`, [invoice.id]),
        ]);
        response.json({ invoice: publicInvoice(invoice), payments: payments.rows, adjustments: adjustments.rows, communications: communications.rows });
    }));
    // Recording a payment: the invoice row is locked, the balance is recomputed on the server and an over-payment is refused.
    router.post("/invoices/:id/payments", route(async (request, response) => {
        const body = (request.body ?? {});
        const amount = money(body.amount);
        const method = text(body.method, 30);
        const status = text(body.status, 20) || "success";
        const reference = text(body.reference, 120) || null;
        const idempotencyKey = text(body.idempotencyKey, 100) || null;
        if (!PAYMENT_METHODS.includes(method))
            throw new FinanceError("Choose a payment method.");
        if (!["success", "pending", "failed"].includes(status))
            throw new FinanceError("Choose a valid payment status.");
        if (method === "bank_transfer" && status === "success" && !reference && !text(body.proofNote))
            throw new FinanceError("Add the bank reference or a note describing the proof for manual bank payments.");
        const client = await pool.connect();
        try {
            await client.query("BEGIN");
            const q = client;
            const invoice = await loadInvoice(param(request, "id"), q, true);
            if (invoice.hold === "closed" || invoice.hold === "written_off")
                throw new FinanceError(`This invoice is ${String(invoice.hold).replace("_", " ")}.`, 409);
            if (idempotencyKey) {
                const existing = await client.query(`SELECT id FROM finance_payments WHERE idempotency_key = $1`, [idempotencyKey]);
                if (existing.rows[0]) {
                    await client.query("ROLLBACK");
                    response.json({ id: existing.rows[0].id, duplicate: true });
                    return;
                }
            }
            if (status === "success" && (parsePaise(amount) ?? 0n) > invoice.balance_paise)
                throw new FinanceError(`The amount is more than the outstanding balance of ₹${invoice.balance}.`, 409);
            const { rows } = await client.query(`INSERT INTO finance_payments (kind, amount, method, status, reference, proof_note, idempotency_key, recorded_by) VALUES ('payment', $1, $2, $3, $4, $5, $6, $7) RETURNING id`, [amount, method, status, reference, text(body.proofNote, 500) || null, idempotencyKey, actor(response)]);
            await client.query(`INSERT INTO finance_payment_allocations (payment_id, invoice_id, amount) VALUES ($1, $2, $3)`, [rows[0].id, invoice.id, amount]);
            await client.query("COMMIT");
            audit(request, response, "finance.payment.record", { type: "invoice", id: String(invoice.id), details: { amount, method, status, reference } });
            response.status(201).json({ id: rows[0].id });
        }
        catch (error) {
            await client.query("ROLLBACK");
            throw error;
        }
        finally {
            client.release();
        }
    }));
    router.post("/invoices/:id/payments/:paymentId/status", route(async (request, response) => {
        const status = text(request.body?.status, 20);
        if (!["success", "failed"].includes(status))
            throw new FinanceError("Choose success or failed.");
        if (!isUuid(param(request, "paymentId")))
            throw new FinanceError("Payment not found.", 404);
        const client = await pool.connect();
        try {
            await client.query("BEGIN");
            const q = client;
            const invoice = await loadInvoice(param(request, "id"), q, true);
            const { rows } = await client.query(`SELECT p.amount::text, p.kind, p.status FROM finance_payments p JOIN finance_payment_allocations a ON a.payment_id = p.id
         WHERE p.id = $1 AND a.invoice_id = $2 FOR UPDATE OF p`, [param(request, "paymentId"), invoice.id]);
            const payment = rows[0];
            if (!payment)
                throw new FinanceError("Payment not found on this invoice.", 404);
            if (payment.status !== "pending")
                throw new FinanceError("Only pending payments can be confirmed or failed.", 409);
            if (status === "success") {
                const limit = payment.kind === "payment" ? invoice.balance_paise : (parsePaise(invoice.net_paid) ?? 0n);
                if ((parsePaise(payment.amount) ?? 0n) > limit)
                    throw new FinanceError("Confirming this would exceed what can be allocated to the invoice.", 409);
            }
            await client.query(`UPDATE finance_payments SET status = $2 WHERE id = $1`, [param(request, "paymentId"), status]);
            await client.query("COMMIT");
            audit(request, response, "finance.payment.status", { type: "payment", id: param(request, "paymentId"), details: { from: "pending", to: status } });
            response.json({ ok: true });
        }
        catch (error) {
            await client.query("ROLLBACK");
            throw error;
        }
        finally {
            client.release();
        }
    }));
    router.post("/invoices/:id/refunds", route(async (request, response) => {
        const body = (request.body ?? {});
        const amount = money(body.amount, "Refund amount");
        const reason = text(body.reason, 300);
        if (reason.length < 3)
            throw new FinanceError("Add a reason for the refund.");
        const client = await pool.connect();
        try {
            await client.query("BEGIN");
            const invoice = await loadInvoice(param(request, "id"), client, true);
            if ((parsePaise(amount) ?? 0n) > (parsePaise(invoice.net_paid) ?? 0n))
                throw new FinanceError("The refund is more than the amount paid on this invoice.", 409);
            const { rows } = await client.query(`INSERT INTO finance_payments (kind, amount, method, status, proof_note, recorded_by) VALUES ('refund', $1, 'bank_transfer', 'pending', $2, $3) RETURNING id`, [amount, reason, actor(response)]);
            await client.query(`INSERT INTO finance_payment_allocations (payment_id, invoice_id, amount) VALUES ($1, $2, $3)`, [rows[0].id, invoice.id, amount]);
            await client.query("COMMIT");
            audit(request, response, "finance.refund.request", { type: "invoice", id: String(invoice.id), details: { amount, reason } });
            response.status(201).json({ id: rows[0].id });
        }
        catch (error) {
            await client.query("ROLLBACK");
            throw error;
        }
        finally {
            client.release();
        }
    }));
    router.post("/invoices/:id/adjustments", route(async (request, response) => {
        const body = (request.body ?? {});
        const amount = money(body.amount, "Credit note amount");
        const reason = text(body.reason, 300);
        if (reason.length < 3)
            throw new FinanceError("Add a reason for the credit note.");
        const client = await pool.connect();
        try {
            await client.query("BEGIN");
            const invoice = await loadInvoice(param(request, "id"), client, true);
            if ((parsePaise(amount) ?? 0n) > invoice.balance_paise)
                throw new FinanceError("The credit note is more than the outstanding balance.", 409);
            await client.query(`INSERT INTO finance_adjustments (invoice_id, kind, amount, reason, created_by) VALUES ($1, 'credit_note', $2, $3, $4)`, [invoice.id, amount, reason, actor(response)]);
            await client.query("COMMIT");
            audit(request, response, "finance.invoice.credit_note", { type: "invoice", id: String(invoice.id), details: { amount, reason } });
            response.status(201).json({ ok: true });
        }
        catch (error) {
            await client.query("ROLLBACK");
            throw error;
        }
        finally {
            client.release();
        }
    }));
    router.post("/invoices/:id/extend-due", route(async (request, response) => {
        const body = (request.body ?? {});
        const reason = text(body.reason, 300);
        if (!isDate(body.dueDate))
            throw new FinanceError("Choose the new due date.");
        if (reason.length < 3)
            throw new FinanceError("Add the reason for extending the due date.");
        const invoice = await loadInvoice(param(request, "id"));
        if (body.dueDate <= invoice.due_date)
            throw new FinanceError("The new due date must be later than the current one.");
        await pool.query(`UPDATE finance_invoices SET due_date = $2 WHERE id = $1`, [invoice.id, body.dueDate]);
        audit(request, response, "finance.invoice.extend_due", { type: "invoice", id: String(invoice.id), details: { before: invoice.due_date, after: body.dueDate, reason } });
        response.json({ ok: true });
    }));
    router.post("/invoices/:id/follow-up", route(async (request, response) => {
        const body = (request.body ?? {});
        const hold = text(body.hold, 20);
        if (hold && !["disputed", "written_off", "on_hold", "closed"].includes(hold))
            throw new FinanceError("Choose a valid hold.");
        if (body.nextFollowUp && !isDate(body.nextFollowUp))
            throw new FinanceError("Choose a valid follow-up date.");
        const invoice = await loadInvoice(param(request, "id"));
        await pool.query(`UPDATE finance_invoices SET follow_up_owner = $2, next_follow_up = $3, hold = $4, reminders_opted_out = $5 WHERE id = $1`, [invoice.id, text(body.owner, 120) || null, body.nextFollowUp || null, hold || null, Boolean(body.optedOut)]);
        audit(request, response, "finance.invoice.follow_up", { type: "invoice", id: String(invoice.id), details: { before: { hold: invoice.hold, owner: invoice.follow_up_owner }, after: { hold: hold || null, owner: body.owner } } });
        response.json({ ok: true });
    }));
    router.get("/invoices/:id/reminder-preview", route(async (request, response) => {
        const invoice = await loadInvoice(param(request, "id"));
        const settings = await getSettings();
        const eligibility = checkReminderEligibility({
            status: invoice.status, balancePaise: invoice.balance_paise, lastReminderAt: invoice.last_reminder_at, now: new Date(),
            quietHours: Number(settings.reminder_quiet_hours) || 0, optedOut: invoice.reminders_opted_out,
        });
        const built = await buildReminder(invoice, text(request.query.template, 30));
        response.json({
            ...built, eligibility, channels: channelStatus(), templates: REMINDER_TEMPLATES.map((t) => ({ key: t.key, label: t.label })),
            recipient: { name: invoice.customer_name, email: invoice.customer_email, hasAccount: Boolean(invoice.user_id) },
            invoice: { number: invoice.number, total: invoice.total, paid: invoice.net_paid, balance: invoice.balance, dueDate: invoice.due_date, status: invoice.status },
        });
    }));
    router.post("/invoices/:id/reminders", route(async (request, response) => {
        const body = (request.body ?? {});
        const channel = text(body.channel, 20);
        if (!CHANNELS.includes(channel))
            throw new FinanceError("Choose a channel.");
        const result = await sendReminder(param(request, "id"), channel, actor(response), text(body.template, 30) || undefined);
        audit(request, response, "finance.reminder.send", { type: "invoice", id: param(request, "id"), details: { channel, status: result.status, balance: result.balance } });
        response.status(result.status === "sent" ? 201 : 502).json(result.status === "sent" ? result : { message: result.detail, ...result });
    }));
    router.post("/reminders/bulk", route(async (request, response) => {
        const body = (request.body ?? {});
        const ids = Array.isArray(body.invoiceIds) ? body.invoiceIds.map(String).filter(isUuid).slice(0, 25) : [];
        const channel = text(body.channel, 20);
        if (!ids.length || !CHANNELS.includes(channel))
            throw new FinanceError("Select up to 25 invoices and a channel.");
        const results = [];
        for (const id of ids) {
            try {
                const r = await sendReminder(id, channel, actor(response));
                results.push({ id, ok: r.status === "sent", message: r.detail });
            }
            catch (error) {
                results.push({ id, ok: false, message: error instanceof Error ? error.message : "Failed" });
            }
        }
        audit(request, response, "finance.reminder.bulk", { type: "invoice", details: { channel, requested: ids.length, sent: results.filter((r) => r.ok).length } });
        response.json({ results });
    }));
    // ----- Expenses -----
    router.get("/expenses", route(async (request, response) => {
        const status = text(request.query.status, 30);
        const { rows } = await pool.query(`SELECT id, category, department, description, payee, requester_email, amount::text, tax_amount::text, status, attachment_note, payment_method, payment_reference,
              verified_by, approved_by, second_approved_by, paid_by, rejected_reason, incurred_on, paid_on, created_at
       FROM finance_expenses WHERE ($1 = '' OR status = $1) ORDER BY created_at DESC LIMIT 200`, [status]);
        const settings = await getSettings();
        response.json({ expenses: rows, categories: EXPENSE_CATEGORIES, secondApprovalLimit: settings.second_approval_limit });
    }));
    router.post("/expenses", route(async (request, response) => {
        const body = (request.body ?? {});
        const category = text(body.category, 40);
        if (!EXPENSE_CATEGORIES.includes(category))
            throw new FinanceError("Choose a category.");
        const requester = text(body.requesterEmail, 200).toLowerCase() || actor(response);
        const description = text(body.description, 300);
        const payee = text(body.payee, 150);
        if (description.length < 3 || payee.length < 2)
            throw new FinanceError("Add a description and the payee.");
        const { rows } = await pool.query(`INSERT INTO finance_expenses (category, department, description, payee, requester_email, amount, tax_amount, attachment_note, incurred_on, created_by)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10) RETURNING id`, [category, text(body.department, 80), description, payee, requester, money(body.amount), moneyOrZero(body.taxAmount), text(body.attachmentNote, 300) || null,
            isDate(body.incurredOn) ? body.incurredOn : todayIso(), actor(response)]);
        audit(request, response, "finance.expense.create", { type: "expense", id: rows[0].id, details: { category, amount: body.amount } });
        response.status(201).json({ id: rows[0].id });
    }));
    router.post("/expenses/:id/:action", route(async (request, response) => {
        const action = param(request, "action");
        const me = actor(response);
        if (!isUuid(param(request, "id")))
            throw new FinanceError("Expense not found.", 404);
        const client = await pool.connect();
        try {
            await client.query("BEGIN");
            const { rows } = await client.query(`SELECT * FROM finance_expenses WHERE id = $1 FOR UPDATE`, [param(request, "id")]);
            const expense = rows[0];
            if (!expense)
                throw new FinanceError("Expense not found.", 404);
            const settings = await getSettings();
            const limit = parsePaise(settings.second_approval_limit) ?? 0n;
            const needsSecond = limit > 0n && (parsePaise(expense.amount) ?? 0n) > limit;
            const strict = settings.separation_of_duties === "strict";
            if (["verify", "approve"].includes(action) && (expense.requester_email === me || (strict && expense.created_by === me))) {
                throw new FinanceError("You cannot review or approve your own expense request.", 403);
            }
            const reason = text(request.body?.reason, 300);
            let sql = "";
            let params = [];
            if (action === "verify" && expense.status === "submitted") {
                sql = `status = 'verified', verified_by = $2`;
                params = [me];
            }
            else if (action === "approve" && expense.status === "verified") {
                sql = needsSecond ? `status = 'awaiting_second_approval', approved_by = $2` : `status = 'approved', approved_by = $2`;
                params = [me];
            }
            else if (action === "approve" && expense.status === "awaiting_second_approval") {
                if (expense.approved_by === me)
                    throw new FinanceError("A different admin must give the second approval.", 403);
                sql = `status = 'approved', second_approved_by = $2`;
                params = [me];
            }
            else if (action === "reject" && ["submitted", "verified", "awaiting_second_approval"].includes(expense.status)) {
                if (reason.length < 3)
                    throw new FinanceError("Add a reason for rejecting.");
                sql = `status = 'rejected', rejected_reason = $2`;
                params = [reason];
            }
            else if (action === "pay" && expense.status === "approved") {
                const method = text(request.body?.method, 30);
                const reference = text(request.body?.reference, 120);
                if (!method || !reference)
                    throw new FinanceError("Add the payment method and the bank/UTR reference.");
                if (expense.approved_by === me && strict)
                    throw new FinanceError("The person who approved this must not also confirm the payment.", 403);
                sql = `status = 'paid', paid_by = $2, payment_method = $3, payment_reference = $4, paid_on = CURRENT_DATE`;
                params = [me, method, reference];
            }
            else
                throw new FinanceError("This action is not available at the expense's current stage.", 409);
            await client.query(`UPDATE finance_expenses SET ${sql} WHERE id = $1`, [expense.id, ...params]);
            await client.query("COMMIT");
            audit(request, response, `finance.expense.${action}`, { type: "expense", id: expense.id, details: { before: expense.status, reason: reason || undefined } });
            response.json({ ok: true });
        }
        catch (error) {
            await client.query("ROLLBACK");
            throw error;
        }
        finally {
            client.release();
        }
    }));
    // ----- Vendors -----
    router.get("/vendors", route(async (_request, response) => {
        const vendors = (await pool.query(`SELECT id, name, contact_email, contact_phone, tax_id, bank_account_last4, bank_ifsc, payment_terms_days, verified FROM finance_vendors ORDER BY name`)).rows;
        const bills = (await pool.query(`SELECT b.id, b.vendor_id, v.name AS vendor, b.bill_number, b.category, b.amount::text, b.bill_date, b.due_date, b.recurring, b.status, b.approved_by, b.paid_by, b.payment_reference, b.paid_on
                                     FROM finance_vendor_bills b JOIN finance_vendors v ON v.id = b.vendor_id ORDER BY b.due_date ASC LIMIT 300`)).rows;
        const today = todayIso();
        const ageing = Object.fromEntries(AGEING_BUCKETS.map((bucket) => [bucket, 0n]));
        for (const bill of bills)
            if (bill.status !== "paid" && bill.status !== "rejected")
                ageing[ageingBucket(dateText(bill.due_date), today)] += parsePaise(bill.amount) ?? 0n;
        const renewals = bills.filter((b) => b.recurring && b.status === "paid").slice(0, 5);
        response.json({ vendors, bills, ageing: Object.fromEntries(Object.entries(ageing).map(([k, v]) => [k, formatPaise(v)])), renewals, categories: EXPENSE_CATEGORIES });
    }));
    router.post("/vendors", route(async (request, response) => {
        const body = (request.body ?? {});
        const name = text(body.name, 150);
        if (name.length < 2)
            throw new FinanceError("Enter the vendor name.");
        const last4 = text(body.bankAccountLast4, 4);
        if (last4 && !/^\d{4}$/.test(last4))
            throw new FinanceError("Enter only the last 4 digits of the bank account.");
        const days = Math.min(365, Math.max(0, Number(body.paymentTermsDays) || 30));
        const { rows } = await pool.query(`INSERT INTO finance_vendors (name, contact_email, contact_phone, tax_id, bank_account_last4, bank_ifsc, payment_terms_days, created_by) VALUES ($1, $2, $3, $4, $5, $6, $7, $8) RETURNING id`, [name, text(body.contactEmail, 200) || null, text(body.contactPhone, 20) || null, text(body.taxId, 30).toUpperCase() || null, last4 || null, text(body.bankIfsc, 15).toUpperCase() || null, days, actor(response)]);
        audit(request, response, "finance.vendor.create", { type: "vendor", id: rows[0].id, details: { name } });
        response.status(201).json({ id: rows[0].id });
    }));
    router.post("/vendor-bills", route(async (request, response) => {
        const body = (request.body ?? {});
        if (!isUuid(text(body.vendorId, 40)))
            throw new FinanceError("Choose a vendor.");
        const billNumber = text(body.billNumber, 60);
        if (!billNumber)
            throw new FinanceError("Enter the bill number.");
        if (!isDate(body.dueDate))
            throw new FinanceError("Choose the due date.");
        const recurring = text(body.recurring, 20);
        if (recurring && !["monthly", "quarterly", "yearly"].includes(recurring))
            throw new FinanceError("Choose a valid recurrence.");
        const { rows } = await pool.query(`INSERT INTO finance_vendor_bills (vendor_id, bill_number, category, amount, due_date, recurring, created_by) VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING id`, [body.vendorId, billNumber, EXPENSE_CATEGORIES.includes(text(body.category)) ? text(body.category) : "Other", money(body.amount), body.dueDate, recurring || null, actor(response)]);
        audit(request, response, "finance.vendor_bill.create", { type: "vendor_bill", id: rows[0].id, details: { billNumber, amount: body.amount } });
        response.status(201).json({ id: rows[0].id });
    }));
    router.post("/vendor-bills/:id/:action", route(async (request, response) => {
        const action = param(request, "action");
        const me = actor(response);
        if (!isUuid(param(request, "id")))
            throw new FinanceError("Bill not found.", 404);
        const client = await pool.connect();
        try {
            await client.query("BEGIN");
            const bill = (await client.query(`SELECT b.*, v.verified FROM finance_vendor_bills b JOIN finance_vendors v ON v.id = b.vendor_id WHERE b.id = $1 FOR UPDATE OF b`, [param(request, "id")])).rows[0];
            if (!bill)
                throw new FinanceError("Bill not found.", 404);
            const strict = (await getSettings()).separation_of_duties === "strict";
            if (action === "approve" && bill.status === "submitted") {
                if (strict && bill.created_by === me)
                    throw new FinanceError("The person who entered this bill cannot approve it.", 403);
                await client.query(`UPDATE finance_vendor_bills SET status = 'approved', approved_by = $2 WHERE id = $1`, [bill.id, me]);
            }
            else if (action === "reject" && bill.status === "submitted") {
                await client.query(`UPDATE finance_vendor_bills SET status = 'rejected' WHERE id = $1`, [bill.id]);
            }
            else if (action === "pay" && bill.status === "approved") {
                const reference = text(request.body?.reference, 120);
                if (!reference)
                    throw new FinanceError("Add the bank/UTR reference.");
                if (strict && bill.approved_by === me)
                    throw new FinanceError("The approver must not also confirm the payment.", 403);
                await client.query(`UPDATE finance_vendor_bills SET status = 'paid', paid_by = $2, payment_reference = $3, paid_on = CURRENT_DATE WHERE id = $1`, [bill.id, me, reference]);
            }
            else
                throw new FinanceError("This action is not available at the bill's current stage.", 409);
            await client.query("COMMIT");
            audit(request, response, `finance.vendor_bill.${action}`, { type: "vendor_bill", id: bill.id, details: { before: bill.status } });
            response.json({ ok: true });
        }
        catch (error) {
            await client.query("ROLLBACK");
            throw error;
        }
        finally {
            client.release();
        }
    }));
    // ----- Commissions and payroll (read-only views over existing modules) -----
    router.get("/commissions", route(async (_request, response) => {
        const { rows } = await pool.query(`SELECT c.id, c.payee_email, COALESCE(a.full_name, c.payee_email) AS payee_name, a.role AS payee_role, (c.amount_paise / 100.0)::numeric(14,2)::text AS amount,
              c.status, c.source, c.note, c.created_at, c.paid_at FROM partner_commissions c LEFT JOIN admin_accounts a ON a.email = c.payee_email ORDER BY c.created_at DESC LIMIT 300`);
        const sum = (status) => rows.filter((r) => r.status === status).reduce((t, r) => t + (parsePaise(r.amount) ?? 0n), 0n);
        response.json({ commissions: rows, totals: { pending: formatPaise(sum("pending")), paid: formatPaise(sum("paid")) } });
    }));
    router.get("/payroll", route(async (request, response) => {
        const month = /^\d{4}-\d{2}$/.test(text(request.query.month, 7)) ? text(request.query.month, 7) : todayIso().slice(0, 7);
        const { rows } = await pool.query(`SELECT h.email, COALESCE(a.full_name, h.email) AS name, h.salary, h.earned, h.lop_amount, h.reimbursements, h.advances, h.bonus, h.other_deductions, h.net, h.status, h.paid_on
       FROM hr_payroll h LEFT JOIN admin_accounts a ON a.email = h.email WHERE h.month = $1 ORDER BY name`, [month]);
        const months = (await pool.query(`SELECT DISTINCT month FROM hr_payroll ORDER BY month DESC LIMIT 12`)).rows.map((r) => r.month);
        const sum = (status) => rows.filter((r) => r.status === status).reduce((t, r) => t + Number(r.net), 0);
        response.json({ month, months, rows, totals: { payable: sum("draft"), paid: sum("paid") } });
    }));
    // ----- Reconciliation -----
    router.get("/reconciliation", route(async (_request, response) => {
        const { rows } = await pool.query(`SELECT p.id, p.gateway, p.gateway_payment_id, p.paid_at, (p.amount + p.gst_amount)::text AS expected, COALESCE(NULLIF(TRIM(u.full_name), ''), u.email) AS customer,
              r.id AS match_id, r.bank_reference, r.bank_amount::text AS bank_amount, r.bank_date
       FROM payments p JOIN users u ON u.id = p.user_id LEFT JOIN finance_reconciliations r ON r.payment_id = p.id AND r.unmatched_at IS NULL
       WHERE p.status = 'paid' ORDER BY p.paid_at DESC LIMIT 200`);
        const items = rows.map((row) => {
            const expected = parsePaise(row.expected) ?? 0n;
            const bank = row.bank_amount ? parsePaise(row.bank_amount) ?? 0n : null;
            return { ...row, state: bank === null ? "unmatched" : bank === expected ? "matched" : bank < expected ? "short" : "excess" };
        });
        const count = (state) => items.filter((i) => i.state === state).length;
        response.json({
            items, summary: { unmatched: count("unmatched"), matched: count("matched"), short: count("short"), excess: count("excess") },
            bankImport: { configured: false, note: "Bank statement import and Razorpay settlement sync are not connected. Match bank credits by hand until they are." },
        });
    }));
    router.post("/reconciliation/match", route(async (request, response) => {
        const body = (request.body ?? {});
        if (!isUuid(text(body.paymentId, 40)))
            throw new FinanceError("Choose a payment.");
        const reference = text(body.bankReference, 120);
        if (!reference || !isDate(body.bankDate))
            throw new FinanceError("Enter the bank reference and credit date.");
        const payment = (await pool.query(`SELECT id FROM payments WHERE id = $1 AND status = 'paid'`, [body.paymentId])).rows[0];
        if (!payment)
            throw new FinanceError("Only paid payments can be matched.", 404);
        const { rows } = await pool.query(`INSERT INTO finance_reconciliations (payment_id, bank_reference, bank_amount, bank_date, matched_by) VALUES ($1, $2, $3, $4, $5) RETURNING id`, [body.paymentId, reference, money(body.bankAmount, "Bank amount"), body.bankDate, actor(response)]);
        audit(request, response, "finance.reconciliation.match", { type: "payment", id: String(body.paymentId), details: { reference } });
        response.status(201).json({ id: rows[0].id });
    }));
    router.post("/reconciliation/:id/unmatch", route(async (request, response) => {
        const reason = text(request.body?.reason, 300);
        if (reason.length < 3)
            throw new FinanceError("Add the reason for un-matching.");
        const result = await pool.query(`UPDATE finance_reconciliations SET unmatched_at = NOW(), unmatched_by = $2, unmatched_reason = $3 WHERE id = $1 AND unmatched_at IS NULL`, [Number(param(request, "id")) || 0, actor(response), reason]);
        if (!result.rowCount)
            throw new FinanceError("Match not found.", 404);
        audit(request, response, "finance.reconciliation.unmatch", { type: "reconciliation", id: param(request, "id"), details: { reason } });
        response.json({ ok: true });
    }));
    // ----- Budgets -----
    router.get("/budgets", route(async (request, response) => {
        const period = /^\d{4}-\d{2}$/.test(text(request.query.period, 7)) ? text(request.query.period, 7) : todayIso().slice(0, 7);
        const budgets = (await pool.query(`SELECT category, amount::text, warn_percent FROM finance_budgets WHERE period = $1`, [period])).rows;
        const actuals = (await pool.query(`SELECT category, COALESCE(SUM(amount) FILTER (WHERE status = 'paid'), 0)::text AS actual, COALESCE(SUM(amount) FILTER (WHERE status IN ('approved', 'awaiting_second_approval', 'verified')), 0)::text AS committed
       FROM finance_expenses WHERE to_char(incurred_on, 'YYYY-MM') = $1 GROUP BY category`, [period])).rows;
        const rows = EXPENSE_CATEGORIES.map((category) => {
            const budget = budgets.find((b) => b.category === category);
            const actual = actuals.find((a) => a.category === category);
            const budgetPaise = parsePaise(budget?.amount ?? "0") ?? 0n;
            const spent = parsePaise(actual?.actual ?? "0") ?? 0n;
            const committed = parsePaise(actual?.committed ?? "0") ?? 0n;
            const used = budgetPaise > 0n ? Number(((spent + committed) * 10000n) / budgetPaise) / 100 : null;
            return { category, budget: formatPaise(budgetPaise), actual: formatPaise(spent), committed: formatPaise(committed), remaining: formatPaise(budgetPaise - spent - committed), usedPercent: used, warnPercent: budget?.warn_percent ?? 80 };
        });
        response.json({ period, rows });
    }));
    router.put("/budgets", route(async (request, response) => {
        const body = (request.body ?? {});
        const category = text(body.category, 40);
        const period = text(body.period, 7);
        if (!EXPENSE_CATEGORIES.includes(category) || !/^\d{4}-\d{2}$/.test(period))
            throw new FinanceError("Choose a category and month.");
        const amount = parsePaise(String(body.amount ?? ""));
        if (amount === null)
            throw new FinanceError("Enter the budget amount.");
        const warn = Math.min(100, Math.max(1, Number(body.warnPercent) || 80));
        const before = (await pool.query(`SELECT amount::text FROM finance_budgets WHERE category = $1 AND period = $2`, [category, period])).rows[0];
        await pool.query(`INSERT INTO finance_budgets (category, period, amount, warn_percent, updated_by) VALUES ($1, $2, $3, $4, $5)
                      ON CONFLICT (category, period) DO UPDATE SET amount = $3, warn_percent = $4, updated_by = $5, updated_at = NOW()`, [category, period, formatPaise(amount), warn, actor(response)]);
        audit(request, response, "finance.budget.set", { type: "budget", id: `${category}:${period}`, details: { before: before?.amount ?? null, after: formatPaise(amount) } });
        response.json({ ok: true });
    }));
    // ----- Reports -----
    router.get("/reports/:kind", route(async (request, response) => {
        const kind = param(request, "kind");
        const from = isDate(request.query.from) ? request.query.from : periodRange("month").from;
        const to = isDate(request.query.to) ? request.query.to : periodRange("month").to;
        const range = [from, to];
        let rows = [];
        if (kind === "revenue")
            rows = (await pool.query(`SELECT to_char(paid_at, 'YYYY-MM-DD') AS date, COUNT(*)::int AS payments, SUM(amount)::text AS revenue_ex_gst, SUM(gst_amount)::text AS gst, SUM(amount + gst_amount)::text AS gross FROM payments WHERE status = 'paid' AND paid_at::date BETWEEN $1 AND $2 GROUP BY 1 ORDER BY 1`, range)).rows;
        else if (kind === "expenses")
            rows = (await pool.query(`SELECT category, COUNT(*)::int AS entries, SUM(amount)::text AS amount, SUM(tax_amount)::text AS tax FROM finance_expenses WHERE status = 'paid' AND paid_on BETWEEN $1 AND $2 GROUP BY 1 ORDER BY 3 DESC`, range)).rows;
        else if (kind === "refunds")
            rows = (await pool.query(`SELECT r.id, r.status, r.reason, (p.amount + p.gst_amount)::text AS amount, r.created_at, r.decided_at FROM refund_requests r JOIN payments p ON p.id = r.payment_id WHERE r.created_at::date BETWEEN $1 AND $2 ORDER BY r.created_at DESC`, range)).rows;
        else if (kind === "commissions")
            rows = (await pool.query(`SELECT payee_email, status, source, (amount_paise / 100.0)::numeric(14,2)::text AS amount, created_at, paid_at FROM partner_commissions WHERE created_at::date BETWEEN $1 AND $2 ORDER BY created_at DESC`, range)).rows;
        else if (kind === "payroll")
            rows = (await pool.query(`SELECT month, email, net, status, paid_on FROM hr_payroll WHERE month BETWEEN $1 AND $2 ORDER BY month DESC, email`, [from.slice(0, 7), to.slice(0, 7)])).rows;
        else if (kind === "tax")
            rows = (await pool.query(`SELECT 'GST collected on customer payments' AS item, COALESCE(SUM(gst_amount), 0)::text AS amount FROM payments WHERE status = 'paid' AND paid_at::date BETWEEN $1 AND $2
                                                      UNION ALL SELECT 'Tax on paid expenses (input, to be reviewed)', COALESCE(SUM(tax_amount), 0)::text FROM finance_expenses WHERE status = 'paid' AND paid_on BETWEEN $1 AND $2`, range)).rows;
        else if (kind === "ageing") {
            const invoices = (await pool.query(`${INVOICE_SELECT} ORDER BY i.due_date`)).rows.map(presentInvoice).filter((inv) => inv.balance_paise > 0n && !["written_off", "closed"].includes(inv.status));
            const today = todayIso();
            rows = invoices.map((inv) => ({ invoice: inv.number, customer: inv.customer_name, due_date: inv.due_date, balance: inv.balance, bucket: ageingBucket(inv.due_date, today) }));
        }
        else if (kind === "pnl") {
            const [rev, exp] = await Promise.all([
                pool.query(`SELECT (COALESCE((SELECT SUM(amount) FROM payments WHERE status = 'paid' AND paid_at::date BETWEEN $1 AND $2), 0) + COALESCE((SELECT SUM(amount) FROM finance_payments WHERE kind = 'payment' AND status = 'success' AND received_at::date BETWEEN $1 AND $2), 0))::text AS v`, range),
                pool.query(`SELECT 'Operating expenses' AS label, COALESCE(SUM(amount), 0)::text AS v FROM finance_expenses WHERE status = 'paid' AND paid_on BETWEEN $1 AND $2
          UNION ALL SELECT 'Payroll', COALESCE(SUM(net), 0)::text FROM hr_payroll WHERE status = 'paid' AND paid_on BETWEEN $1 AND $2
          UNION ALL SELECT 'Commissions', (COALESCE(SUM(amount_paise), 0) / 100.0)::numeric(14,2)::text FROM partner_commissions WHERE status = 'paid' AND paid_at::date BETWEEN $1 AND $2
          UNION ALL SELECT 'Vendor payments', COALESCE(SUM(amount), 0)::text FROM finance_vendor_bills WHERE status = 'paid' AND paid_on BETWEEN $1 AND $2`, range),
            ]);
            const revenue = parsePaise(rev.rows[0].v) ?? 0n;
            const expenseTotal = exp.rows.reduce((t, r) => t + (parsePaise(r.v) ?? 0n), 0n);
            rows = [{ line: "Revenue (ex GST, less refunds not included)", amount: formatPaise(revenue) }, ...exp.rows.map((r) => ({ line: r.label, amount: `-${formatPaise(parsePaise(r.v) ?? 0n)}` })), { line: "Net profit / (loss)", amount: formatPaise(revenue - expenseTotal) }];
        }
        else if (kind === "cashflow")
            rows = (await pool.query(`SELECT to_char(occurred_at, 'YYYY-MM') AS month, COALESCE(SUM(amount) FILTER (WHERE direction = 'inflow'), 0)::text AS inflow, COALESCE(SUM(amount) FILTER (WHERE direction = 'outflow'), 0)::text AS outflow
                                                              FROM (${TRANSACTIONS_SQL}) t WHERE status = 'success' AND occurred_at::date BETWEEN $1 AND $2 GROUP BY 1 ORDER BY 1`, range)).rows;
        else if (kind === "gateway")
            rows = (await pool.query(`SELECT p.gateway, p.gateway_payment_id, p.status, (p.amount + p.gst_amount)::text AS amount, p.paid_at, r.bank_reference, r.bank_amount::text AS bank_amount FROM payments p LEFT JOIN finance_reconciliations r ON r.payment_id = p.id AND r.unmatched_at IS NULL WHERE p.created_at::date BETWEEN $1 AND $2 ORDER BY p.created_at DESC`, range)).rows;
        else if (kind === "budget")
            rows = (await pool.query(`SELECT b.period, b.category, b.amount::text AS budget, COALESCE((SELECT SUM(e.amount) FROM finance_expenses e WHERE e.category = b.category AND e.status = 'paid' AND to_char(e.incurred_on, 'YYYY-MM') = b.period), 0)::text AS actual FROM finance_budgets b WHERE b.period BETWEEN $1 AND $2 ORDER BY b.period, b.category`, [from.slice(0, 7), to.slice(0, 7)])).rows;
        else
            throw new FinanceError("Unknown report.", 404);
        if (request.query.format === "csv") {
            await pool.query(`INSERT INTO finance_export_log (admin_id, report, filters) VALUES ($1, $2, $3)`, [actor(response), kind, JSON.stringify({ from, to })]);
            audit(request, response, "finance.export", { type: "report", id: kind, details: { from, to, rows: rows.length } });
            response.set({ "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="${kind}-${from}-${to}.csv"` }).send(toCsv(rows));
            return;
        }
        response.json({ kind, from, to, rows });
    }));
    return router;
};
