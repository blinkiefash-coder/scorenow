import { pool } from "./database.js";

export const PARTNER_TYPES = ["Individual / Freelancer", "Proprietorship", "Company / Agency"] as const;
export const PARTNER_APPLICATION_STATUSES = ["submitted", "approved", "rejected"] as const;
export const PARTNER_DOCUMENT_TYPES = ["pan_card", "aadhaar", "selfie", "address_proof", "bank_proof"] as const;

export type PartnerApplicationStatus = (typeof PARTNER_APPLICATION_STATUSES)[number];
export type PartnerDocumentType = (typeof PARTNER_DOCUMENT_TYPES)[number];

export type PartnerApplicationInput = {
  fullName: string;
  mobile: string;
  email: string;
  partnerType: string;
  businessName: string;
  city: string;
  pinCode: string;
  address: string;
  pan: string;
  aadhaarLast4: string;
  accountHolder: string;
  accountNumber: string;
  ifsc: string;
};

export type PartnerApplicationDocumentInput = {
  documentType: PartnerDocumentType;
  fileName: string;
  mimeType: string;
  content: Buffer;
};

type ApplicationRow = {
  id: string;
  status: PartnerApplicationStatus;
  full_name: string;
  mobile: string;
  email: string;
  partner_type: string;
  business_name: string;
  city: string;
  pin_code: string;
  address: string;
  pan: string;
  aadhaar_last4: string;
  account_holder: string;
  account_number: string;
  ifsc: string;
  review_note: string | null;
  reviewed_by: string | null;
  reviewed_at: Date | null;
  created_at: Date;
  documents?: Array<{ id: string; documentType: PartnerDocumentType; fileName: string; mimeType: string; size: number }>;
};

export const partnerApplicationReference = (id: string | number) => `SN-P-${String(id).padStart(7, "0")}`;

export const partnerApplicationDatabaseId = (reference: string) => {
  const match = /^SN-P-(\d{7,})$/.exec(reference);
  return match ? String(Number(match[1])) : null;
};

const toApplication = (row: ApplicationRow) => ({
  reference: partnerApplicationReference(row.id),
  status: row.status,
  fullName: row.full_name,
  mobile: row.mobile,
  email: row.email,
  partnerType: row.partner_type,
  businessName: row.business_name,
  city: row.city,
  pinCode: row.pin_code,
  address: row.address,
  pan: row.pan,
  aadhaarLast4: row.aadhaar_last4,
  accountHolder: row.account_holder,
  accountNumber: row.account_number,
  ifsc: row.ifsc,
  reviewNote: row.review_note,
  reviewedBy: row.reviewed_by,
  reviewedAt: row.reviewed_at,
  createdAt: row.created_at,
  documents: row.documents ?? [],
});

export type PartnerApplication = ReturnType<typeof toApplication>;

export const initializePartnerApplications = async () => {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS partner_applications (
      id BIGSERIAL PRIMARY KEY,
      status TEXT NOT NULL DEFAULT 'submitted' CHECK (status IN ('submitted', 'approved', 'rejected')),
      full_name TEXT NOT NULL,
      mobile TEXT NOT NULL,
      email TEXT NOT NULL,
      partner_type TEXT NOT NULL,
      business_name TEXT NOT NULL,
      city TEXT NOT NULL,
      pin_code TEXT NOT NULL,
      address TEXT NOT NULL,
      pan TEXT NOT NULL,
      aadhaar_last4 TEXT NOT NULL,
      account_holder TEXT NOT NULL,
      account_number TEXT NOT NULL,
      ifsc TEXT NOT NULL,
      review_note TEXT,
      reviewed_by TEXT,
      reviewed_at TIMESTAMPTZ,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `);
  // One open application per email; a rejected applicant may apply again.
  await pool.query(`CREATE UNIQUE INDEX IF NOT EXISTS partner_applications_open_email_idx ON partner_applications (lower(email)) WHERE status = 'submitted'`);
  await pool.query(`CREATE INDEX IF NOT EXISTS partner_applications_status_idx ON partner_applications (status, created_at DESC)`);
  await pool.query(`
    CREATE TABLE IF NOT EXISTS partner_application_documents (
      id BIGSERIAL PRIMARY KEY,
      application_id BIGINT NOT NULL REFERENCES partner_applications(id) ON DELETE CASCADE,
      document_type TEXT NOT NULL CHECK (document_type IN ('pan_card', 'aadhaar', 'selfie', 'address_proof', 'bank_proof')),
      file_name TEXT NOT NULL,
      mime_type TEXT NOT NULL,
      content BYTEA NOT NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `);
  await pool.query(`CREATE INDEX IF NOT EXISTS partner_application_documents_app_idx ON partner_application_documents (application_id)`);
};

export class PartnerApplicationConflict extends Error {}

export const createPartnerApplication = async (input: PartnerApplicationInput, documents: PartnerApplicationDocumentInput[]) => {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const { rows } = await client.query<{ id: string }>(
      `INSERT INTO partner_applications
         (full_name, mobile, email, partner_type, business_name, city, pin_code, address, pan, aadhaar_last4, account_holder, account_number, ifsc)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13)
       RETURNING id`,
      [input.fullName, input.mobile, input.email, input.partnerType, input.businessName, input.city, input.pinCode,
        input.address, input.pan, input.aadhaarLast4, input.accountHolder, input.accountNumber, input.ifsc],
    );
    const id = rows[0].id;
    for (const document of documents) {
      await client.query(
        `INSERT INTO partner_application_documents (application_id, document_type, file_name, mime_type, content)
         VALUES ($1, $2, $3, $4, $5)`,
        [id, document.documentType, document.fileName, document.mimeType, document.content],
      );
    }
    await client.query("COMMIT");
    return partnerApplicationReference(id);
  } catch (error) {
    await client.query("ROLLBACK");
    if (error && typeof error === "object" && "code" in error && error.code === "23505") {
      throw new PartnerApplicationConflict("An application for this email is already under review.");
    }
    throw error;
  } finally {
    client.release();
  }
};

const APPLICATION_SELECT = `
  SELECT a.*, COALESCE((
    SELECT json_agg(json_build_object(
      'id', d.id::text, 'documentType', d.document_type, 'fileName', d.file_name,
      'mimeType', d.mime_type, 'size', octet_length(d.content)) ORDER BY d.id)
    FROM partner_application_documents d WHERE d.application_id = a.id
  ), '[]'::json) AS documents
  FROM partner_applications a`;

export const listPartnerApplications = async (status?: PartnerApplicationStatus) => {
  const { rows } = await pool.query<ApplicationRow>(
    `${APPLICATION_SELECT} ${status ? "WHERE a.status = $1" : ""} ORDER BY a.created_at DESC LIMIT 200`,
    status ? [status] : [],
  );
  return rows.map(toApplication);
};

export const getPartnerApplication = async (reference: string) => {
  const id = partnerApplicationDatabaseId(reference);
  if (!id) return null;
  const { rows } = await pool.query<ApplicationRow>(`${APPLICATION_SELECT} WHERE a.id = $1::bigint`, [id]);
  return rows[0] ? toApplication(rows[0]) : null;
};

export const getPartnerApplicationDocument = async (reference: string, documentId: string) => {
  const id = partnerApplicationDatabaseId(reference);
  if (!id || !/^\d+$/.test(documentId)) return null;
  const { rows } = await pool.query<{ file_name: string; mime_type: string; content: Buffer }>(
    `SELECT file_name, mime_type, content FROM partner_application_documents WHERE application_id = $1::bigint AND id = $2::bigint`,
    [id, documentId],
  );
  return rows[0] ?? null;
};

// Only submitted applications can be decided, so two reviewers can't approve and reject the same one.
export const reviewPartnerApplication = async (reference: string, status: Exclude<PartnerApplicationStatus, "submitted">, reviewer: string, note: string | null) => {
  const id = partnerApplicationDatabaseId(reference);
  if (!id) return null;
  const { rows } = await pool.query<{ id: string }>(
    `UPDATE partner_applications SET status = $2, review_note = $3, reviewed_by = $4, reviewed_at = NOW()
     WHERE id = $1::bigint AND status = 'submitted' RETURNING id`,
    [id, status, note, reviewer],
  );
  return rows[0] ? getPartnerApplication(reference) : null;
};
