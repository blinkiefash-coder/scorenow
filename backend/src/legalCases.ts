import { pool } from "./database.js";

export const LEGAL_CASE_STATUSES = [
  "New Case",
  "Document Verification",
  "Legal Review",
  "Drafting in Progress",
  "Ready for Approval",
  "Complaint Submitted",
  "Awaiting Response",
  "Reply Received",
  "Reply Under Review",
  "Reminder / Escalation",
  "Resolution Received",
  "Customer Confirmation",
  "Closed",
] as const;

export const LEGAL_CASE_PRIORITIES = ["High", "Medium", "Low"] as const;
export const LEGAL_CASE_ESCALATIONS = ["None", "Grievance Officer", "RBI CMS"] as const;
export const LEGAL_CASE_CATEGORIES = [
  "Incorrect ownership",
  "Incorrect balance",
  "Overdue amount",
  "DPD / payment history",
  "Account status",
  "Duplicate account",
  "Incorrect date",
  "Wrong account type",
  "Settled / written-off status",
  "Closed account still showing active",
  "Unauthorised enquiry",
] as const;
export const LEGAL_DOCUMENT_TYPES = [
  "Identity & KYC",
  "Customer authorisation letter",
  "Credit report",
  "Loan / card statement or agreement",
  "Complaint copy and acknowledgement",
  "Bank reply",
  "RBI CMS acknowledgement",
  "Resolution evidence",
  "Other",
] as const;

export type LegalCaseInput = {
  clientName: string;
  institution: string;
  category: (typeof LEGAL_CASE_CATEGORIES)[number];
  status: (typeof LEGAL_CASE_STATUSES)[number];
  escalation: (typeof LEGAL_CASE_ESCALATIONS)[number];
  rbi: boolean;
  priority: (typeof LEGAL_CASE_PRIORITIES)[number];
  assignedTo: string;
  openedOn: string;
  dueOn: string;
  department: string;
  notes: string;
};

type CaseRow = {
  id: string;
  case_ref: string;
  client_name: string;
  institution: string;
  category: LegalCaseInput["category"];
  status: LegalCaseInput["status"];
  escalation: LegalCaseInput["escalation"];
  rbi: boolean;
  priority: LegalCaseInput["priority"];
  assigned_to: string;
  opened_on: string;
  due_on: string;
  department: string;
  notes: string;
  created_at: Date;
  updated_at: Date;
};

const CASE_REF_SQL = `'LG-' || LPAD(id::text, GREATEST(5, LENGTH(id::text)), '0')`;
const CASE_FIELDS = `id::text, ${CASE_REF_SQL} AS case_ref,
  client_name, institution, category, status, escalation, rbi, priority, assigned_to,
  to_char(opened_on, 'YYYY-MM-DD') AS opened_on, to_char(due_on, 'YYYY-MM-DD') AS due_on,
  department, notes, created_at, updated_at`;

const toCase = (row: CaseRow) => ({
  id: row.case_ref,
  clientName: row.client_name,
  institution: row.institution,
  category: row.category,
  status: row.status,
  escalation: row.escalation,
  rbi: row.rbi,
  priority: row.priority,
  assignedTo: row.assigned_to,
  openedOn: row.opened_on,
  dueOn: row.due_on,
  department: row.department,
  notes: row.notes,
  createdAt: row.created_at,
  updatedAt: row.updated_at,
});

export const legalCaseDatabaseId = (caseRef: string) => {
  const match = /^LG-(\d{5,})$/.exec(caseRef);
  return match?.[1] ?? null;
};

export const initializeLegalCases = async () => {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS legal_cases (
      id BIGSERIAL PRIMARY KEY,
      client_name TEXT NOT NULL,
      institution TEXT NOT NULL,
      category TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'New Case',
      escalation TEXT NOT NULL DEFAULT 'None',
      rbi BOOLEAN NOT NULL DEFAULT FALSE,
      priority TEXT NOT NULL DEFAULT 'Medium',
      assigned_to TEXT NOT NULL DEFAULT '',
      opened_on DATE NOT NULL DEFAULT CURRENT_DATE,
      due_on DATE NOT NULL DEFAULT CURRENT_DATE,
      department TEXT NOT NULL DEFAULT '',
      notes TEXT NOT NULL DEFAULT '',
      created_by TEXT NOT NULL,
      updated_by TEXT NOT NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      CHECK (category IN ('Incorrect ownership', 'Incorrect balance', 'Overdue amount', 'DPD / payment history',
        'Account status', 'Duplicate account', 'Incorrect date', 'Wrong account type',
        'Settled / written-off status', 'Closed account still showing active', 'Unauthorised enquiry')),
      CHECK (status IN ('New Case', 'Document Verification', 'Legal Review', 'Drafting in Progress',
        'Ready for Approval', 'Complaint Submitted', 'Awaiting Response', 'Reply Received',
        'Reply Under Review', 'Reminder / Escalation', 'Resolution Received',
        'Customer Confirmation', 'Closed')),
      CHECK (priority IN ('High', 'Medium', 'Low')),
      CHECK (escalation IN ('None', 'Grievance Officer', 'RBI CMS'))
    )
  `);
  await pool.query(`CREATE INDEX IF NOT EXISTS legal_cases_status_due_idx ON legal_cases (status, due_on)`);
  await pool.query(`
    CREATE TABLE IF NOT EXISTS legal_case_documents (
      id BIGSERIAL PRIMARY KEY,
      case_id BIGINT NOT NULL REFERENCES legal_cases(id) ON DELETE CASCADE,
      document_type TEXT NOT NULL,
      file_name TEXT NOT NULL,
      mime_type TEXT NOT NULL,
      content BYTEA NOT NULL,
      uploaded_by TEXT NOT NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      CHECK (document_type IN ('Identity & KYC', 'Customer authorisation letter', 'Credit report',
        'Loan / card statement or agreement', 'Complaint copy and acknowledgement', 'Bank reply',
        'RBI CMS acknowledgement', 'Resolution evidence', 'Other'))
    )
  `);
  await pool.query(`CREATE INDEX IF NOT EXISTS legal_case_documents_case_idx ON legal_case_documents (case_id, created_at DESC)`);
};

export const listLegalCases = async ({ q = "", status = "" }: { q?: string; status?: string } = {}) => {
  const { rows } = await pool.query<CaseRow>(
    `SELECT ${CASE_FIELDS} FROM legal_cases
     WHERE ($1 = '' OR status = $1)
       AND ($2 = '' OR (${CASE_REF_SQL}) ILIKE '%' || $2 || '%'
         OR client_name ILIKE '%' || $2 || '%' OR institution ILIKE '%' || $2 || '%')
     ORDER BY due_on ASC, created_at DESC LIMIT 1000`,
    [status, q],
  );
  return rows.map(toCase);
};

export const getLegalCase = async (caseRef: string) => {
  const id = legalCaseDatabaseId(caseRef);
  if (!id) return null;
  const { rows } = await pool.query<CaseRow>(
    `SELECT ${CASE_FIELDS} FROM legal_cases WHERE id = $1::bigint`,
    [id],
  );
  return rows[0] ? toCase(rows[0]) : null;
};

export const createLegalCase = async (input: LegalCaseInput, actor: string) => {
  const { rows } = await pool.query<CaseRow>(
    `INSERT INTO legal_cases
      (client_name, institution, category, status, escalation, rbi, priority, assigned_to,
       opened_on, due_on, department, notes, created_by, updated_by)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $13)
     RETURNING ${CASE_FIELDS}`,
    [
      input.clientName, input.institution, input.category, input.status, input.escalation, input.rbi,
      input.priority, input.assignedTo, input.openedOn, input.dueOn, input.department, input.notes, actor,
    ],
  );
  return toCase(rows[0]);
};

export const updateLegalCase = async (caseRef: string, input: LegalCaseInput, actor: string) => {
  const id = legalCaseDatabaseId(caseRef);
  if (!id) return null;
  const { rows } = await pool.query<CaseRow>(
    `UPDATE legal_cases SET client_name = $2, institution = $3, category = $4, status = $5,
       escalation = $6, rbi = $7, priority = $8, assigned_to = $9, opened_on = $10,
       due_on = $11, department = $12, notes = $13, updated_by = $14, updated_at = NOW()
     WHERE id = $1::bigint
     RETURNING ${CASE_FIELDS}`,
    [
      id, input.clientName, input.institution, input.category, input.status, input.escalation, input.rbi,
      input.priority, input.assignedTo, input.openedOn, input.dueOn, input.department, input.notes, actor,
    ],
  );
  return rows[0] ? toCase(rows[0]) : null;
};

export const getLegalCaseDocuments = async (caseRef: string) => {
  const id = legalCaseDatabaseId(caseRef);
  if (!id) return null;
  const { rows } = await pool.query<{ id: string; document_type: string; file_name: string; mime_type: string; size: string; uploaded_by: string; created_at: Date }>(
    `SELECT d.id::text, d.document_type, d.file_name, d.mime_type, octet_length(d.content)::text AS size, d.uploaded_by, d.created_at
     FROM legal_case_documents d JOIN legal_cases c ON c.id = d.case_id
     WHERE c.id = $1::bigint ORDER BY d.created_at DESC`,
    [id],
  );
  return rows.map((row) => ({
    id: row.id,
    type: row.document_type,
    fileName: row.file_name,
    mimeType: row.mime_type,
    size: Number(row.size),
    uploadedBy: row.uploaded_by,
    createdAt: row.created_at,
  }));
};

export const addLegalCaseDocument = async (
  caseRef: string,
  document: { type: (typeof LEGAL_DOCUMENT_TYPES)[number]; fileName: string; mimeType: string; content: Buffer },
  actor: string,
) => {
  const id = legalCaseDatabaseId(caseRef);
  if (!id) return null;
  const { rows } = await pool.query(
    `INSERT INTO legal_case_documents (case_id, document_type, file_name, mime_type, content, uploaded_by)
     SELECT id, $2, $3, $4, $5, $6 FROM legal_cases WHERE id = $1::bigint
     RETURNING id::text, document_type AS type, file_name AS "fileName", mime_type AS "mimeType",
       octet_length(content)::text AS size, uploaded_by AS "uploadedBy", created_at AS "createdAt"`,
    [id, document.type, document.fileName, document.mimeType, document.content, actor],
  );
  return rows[0] ? { ...rows[0], size: Number(rows[0].size) } : null;
};

export const getLegalCaseDocument = async (caseRef: string, documentId: string) => {
  const id = legalCaseDatabaseId(caseRef);
  if (!id || !/^\d+$/.test(documentId)) return null;
  const { rows } = await pool.query<{ file_name: string; mime_type: string; content: Buffer }>(
    `SELECT d.file_name, d.mime_type, d.content FROM legal_case_documents d
     JOIN legal_cases c ON c.id = d.case_id WHERE c.id = $1::bigint AND d.id = $2::bigint`,
    [id, documentId],
  );
  return rows[0] ?? null;
};
