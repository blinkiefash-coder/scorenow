export const BUREAUS = ["cibil", "equifax", "experian", "crif"] as const;
export type Bureau = (typeof BUREAUS)[number];

export const bureauNames: Record<Bureau, string> = {
  cibil: "TransUnion CIBIL",
  equifax: "Equifax",
  experian: "Experian",
  crif: "CRIF",
};

export const isBureau = (value: unknown): value is Bureau =>
  typeof value === "string" && (BUREAUS as readonly string[]).includes(value);

const payprimeToken = () => process.env.PAYPRIME_API_TOKEN || process.env.CIBIL_API_TOKEN;

export const payprimeUrl = (path: string) =>
  `${(process.env.PAYPRIME_API_BASE_URL || "https://api.payprime.in").replace(/\/+$/, "")}${path}`;

// Payprime v1 (/api/v1/credit-reports/:bureau) authenticates with client headers instead of a body token.
// It is used whenever both credentials are set; otherwise the legacy token endpoints stay in use.
const payprimeV1Credentials = () => {
  const clientId = process.env.PAYPRIME_CLIENT_ID?.trim();
  const clientSecret = process.env.PAYPRIME_CLIENT_SECRET?.trim();
  return clientId && clientSecret ? { clientId, clientSecret } : null;
};

export const isPayprimeV1 = () => payprimeV1Credentials() !== null;

const payprimeV1Headers = () => {
  const credentials = payprimeV1Credentials();
  return credentials ? { "X-Client-Id": credentials.clientId, "X-Client-Secret": credentials.clientSecret } : null;
};

const isPayprimeHost = (hostname: string) => {
  try {
    return hostname === new URL(payprimeUrl("/")).hostname;
  } catch {
    return false;
  }
};

const providerConfig = (bureau: Bureau) => {
  if (isPayprimeV1()) {
    return { url: payprimeUrl(`/api/v1/credit-reports/${bureau}`), token: "v1" };
  }
  if (bureau === "cibil") {
    return { url: process.env.CIBIL_API_URL || payprimeUrl("/api/cibil-report"), token: process.env.CIBIL_API_TOKEN || payprimeToken() };
  }
  if (bureau === "equifax") {
    return { url: process.env.EQUIFAX_API_URL || payprimeUrl("/api/equifax-ccr"), token: process.env.EQUIFAX_API_TOKEN || payprimeToken() };
  }
  if (bureau === "experian") {
    return { url: process.env.EXPERIAN_API_URL || payprimeUrl("/api/experian-report"), token: process.env.EXPERIAN_API_TOKEN || payprimeToken() };
  }
  return { url: process.env.CRIF_API_URL || payprimeUrl("/api/crif-report"), token: process.env.CRIF_API_TOKEN || payprimeToken() };
};

export const isBureauAvailable = (bureau: Bureau) => {
  const { url, token } = providerConfig(bureau);
  return Boolean(url && token);
};

// TransUnion CIBIL state codes used in the `region` field.
export const stateCodes: Record<string, string> = {
  "Jammu and Kashmir": "01",
  "Himachal Pradesh": "02",
  "Punjab": "03",
  "Chandigarh": "04",
  "Uttarakhand": "05",
  "Haryana": "06",
  "Delhi": "07",
  "Rajasthan": "08",
  "Uttar Pradesh": "09",
  "Bihar": "10",
  "Sikkim": "11",
  "Arunachal Pradesh": "12",
  "Nagaland": "13",
  "Manipur": "14",
  "Mizoram": "15",
  "Tripura": "16",
  "Meghalaya": "17",
  "Assam": "18",
  "West Bengal": "19",
  "Jharkhand": "20",
  "Odisha": "21",
  "Chhattisgarh": "22",
  "Madhya Pradesh": "23",
  "Gujarat": "24",
  "Daman and Diu": "25",
  "Dadra and Nagar Haveli": "26",
  "Maharashtra": "27",
  "Andhra Pradesh": "28",
  "Karnataka": "29",
  "Goa": "30",
  "Lakshadweep": "31",
  "Kerala": "32",
  "Tamil Nadu": "33",
  "Puducherry": "34",
  "Andaman and Nicobar Islands": "35",
  "Telangana": "36",
  "Ladakh": "38",
};

export const equifaxStateCodes: Record<string, string> = {
  "Andaman and Nicobar Islands": "AN",
  "Andhra Pradesh": "AP",
  "Arunachal Pradesh": "AR",
  "Assam": "AS",
  "Bihar": "BR",
  "Chandigarh": "CH",
  "Chhattisgarh": "CG",
  "Dadra and Nagar Haveli": "DN",
  "Daman and Diu": "DD",
  "Delhi": "DL",
  "Goa": "GA",
  "Gujarat": "GJ",
  "Haryana": "HR",
  "Himachal Pradesh": "HP",
  "Jammu and Kashmir": "JK",
  "Jharkhand": "JH",
  "Karnataka": "KA",
  "Kerala": "KL",
  "Lakshadweep": "LD",
  "Madhya Pradesh": "MP",
  "Maharashtra": "MH",
  "Manipur": "MN",
  "Meghalaya": "ML",
  "Mizoram": "MZ",
  "Nagaland": "NL",
  "Odisha": "OR",
  "Puducherry": "PY",
  "Punjab": "PB",
  "Rajasthan": "RJ",
  "Sikkim": "SK",
  "Tamil Nadu": "TN",
  "Telangana": "TG",
  "Tripura": "TR",
  "Uttar Pradesh": "UP",
  "Uttarakhand": "UL",
  "West Bengal": "WB",
};

export type Applicant = {
  fullName: string;
  pan: string;
  dateOfBirth: string;
  gender: string | null;
  addressLine1: string | null;
  city: string | null;
  state: string | null;
  pincode: string | null;
  email: string | null;
  mobile: string;
};

// Equifax and CIBIL need address, email, DOB; Experian only needs name, PAN and mobile.
export const missingApplicantFields = (bureau: Bureau, applicant: Applicant) => {
  const missing: string[] = [];
  if (bureau === "experian" || bureau === "crif") return missing;
  if (!applicant.addressLine1) missing.push("address");
  if (!applicant.city) missing.push("city");
  if (!applicant.state || (bureau === "equifax" && !equifaxStateCodes[applicant.state])) missing.push("state");
  if (!applicant.pincode || !/^\d{6}$/.test(applicant.pincode)) missing.push("PIN code");
  if (!applicant.dateOfBirth) missing.push("date of birth");
  if (bureau === "cibil") {
    if (!applicant.email) missing.push("email");
    if (applicant.gender !== "male" && applicant.gender !== "female") missing.push("gender (male/female)");
  }
  return missing;
};

export const scoreBand = (score: number | null) => {
  if (score === null) return null;
  if (score >= 750) return "Excellent";
  if (score >= 700) return "Good";
  if (score >= 650) return "Fair";
  return "Needs attention";
};

const MAX_PDF_BYTES = 20 * 1024 * 1024;

const liveDocumentUrl = (value: unknown) => {
  if (typeof value !== "string") return null;
  try {
    const url = new URL(value);
    const signedAt = url.searchParams.get("X-Amz-Date");
    const expiresIn = Number(url.searchParams.get("X-Amz-Expires"));
    if (signedAt && expiresIn) {
      const iso = signedAt.replace(/^(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})(\d{2})Z$/, "$1-$2-$3T$4:$5:$6Z");
      if (Date.parse(iso) + expiresIn * 1000 < Date.now()) return null;
    }
    return value;
  } catch {
    return null;
  }
};

const reportData = (raw: unknown): Record<string, unknown> | null => {
  const data = (raw as { data?: { data?: unknown } } | null)?.data?.data;
  return data && typeof data === "object" ? data as Record<string, unknown> : null;
};

export const reportPdfUrls = (raw: unknown): string[] => {
  const data = reportData(raw);
  const v1Data = (raw as { payprime_v1?: { data?: Record<string, unknown> } } | null)?.payprime_v1?.data;
  const urls = [
    data?.official_pdf_url,
    ...(Array.isArray(data?.pdfs) ? data.pdfs.map((item) => (item as { url?: unknown } | null)?.url) : []),
    v1Data?.official_pdf_url,
    ...(Array.isArray(v1Data?.pdfs) ? v1Data.pdfs.map((item) => (item as { url?: unknown } | null)?.url) : []),
    data?.pdf_report_url,
    data?.pdf_url,
    v1Data?.pdf_url,
  ];
  return [...new Set(urls.map(liveDocumentUrl).filter((url): url is string => Boolean(url)))];
};

// The provider's signed PDF URL expires, so callers should save its contents on completion.
export const reportPdfUrl = (raw: unknown): string | null => reportPdfUrls(raw)[0] ?? null;

export const livePdfUrl = (raw: unknown): string | null => {
  const data = reportData(raw);
  return liveDocumentUrl(data?.pdf_report_url) ?? liveDocumentUrl(data?.htmlUrl);
};

export const downloadReportPdf = async (url: string | null, bureau?: Bureau): Promise<Buffer | null> => {
  if (!url) return null;
  const parsed = new URL(url);
  const allowedCibilHost = bureau === "cibil" &&
    (parsed.hostname === "cibil.co.in" || parsed.hostname.endsWith(".cibil.co.in"));
  const payprimeApiHost = isPayprimeHost(parsed.hostname);
  // v1 returns signed file links on other Payprime hosts (e.g. login.payprime.in) that need no credentials.
  const payprimeHost = payprimeApiHost || parsed.hostname === "payprime.in" || parsed.hostname.endsWith(".payprime.in");
  if (parsed.protocol !== "https:" || (!/\.amazonaws\.com$/i.test(parsed.hostname) && !allowedCibilHost && !payprimeHost)) {
    console.error(`Unsupported bureau PDF host: ${parsed.hostname}`);
    return null;
  }
  try {
    let response = await fetch(parsed, {
      headers: payprimeHost ? { Accept: "application/pdf", ...(payprimeApiHost ? payprimeV1Headers() ?? {} : {}) } : undefined,
      signal: AbortSignal.timeout(30000),
      redirect: allowedCibilHost ? "error" : payprimeHost ? "manual" : "follow",
    });
    // Payprime may redirect to signed storage; follow once without forwarding the client secret.
    const location = payprimeHost && response.status >= 300 && response.status < 400 ? response.headers.get("location") : null;
    if (location) {
      const target = new URL(location, parsed);
      if (target.protocol !== "https:") return null;
      response = await fetch(target, { signal: AbortSignal.timeout(30000) });
    }
    if (!response.ok) {
      console.error(`Bureau PDF link returned HTTP ${response.status}; it may have expired.`);
      return null;
    }
    if (Number(response.headers.get("content-length")) > MAX_PDF_BYTES) return null;
    const pdf = Buffer.from(await response.arrayBuffer());
    if (pdf.length > MAX_PDF_BYTES || pdf.subarray(0, 5).toString("latin1") !== "%PDF-") return null;
    return pdf;
  } catch (error) {
    console.error("Report PDF download failed", error);
    return null;
  }
};

export const downloadReportPdfFromResponse = async (raw: unknown, bureau?: Bureau): Promise<Buffer | null> => {
  for (const url of reportPdfUrls(raw)) {
    const pdf = await downloadReportPdf(url, bureau);
    if (pdf) return pdf;
  }
  return null;
};

export type BureauResult =
  | { ok: true; providerTxnId: string | null; reportUrl: string | null; raw: unknown; diagnostics: ProviderDiagnostics }
  | { ok: false; message: string; raw: unknown; diagnostics: ProviderDiagnostics | null };

export type ProviderDiagnostics = {
  request: Record<string, unknown>;
  response: { httpStatus: number | null; body: Record<string, unknown> | null };
};

const buildPayload = (bureau: Bureau, token: string, applicant: Applicant, consentIpAddress: string) => {
  const nameParts = applicant.fullName.trim().split(/\s+/);
  const firstName = nameParts.length > 1 ? nameParts.slice(0, -1).join(" ") : nameParts[0];
  const lastName = nameParts.length > 1 ? nameParts[nameParts.length - 1] : nameParts[0];

  if (bureau === "equifax") {
    const consentTimestamp = Math.floor(Date.now() / 1000);
    return {
      token,
      name: applicant.fullName,
      id_type: "pan",
      id_number: applicant.pan,
      phone: applicant.mobile,
      dob: applicant.dateOfBirth,
      state: equifaxStateCodes[applicant.state || ""],
      address: applicant.addressLine1,
      pincode: applicant.pincode,
      consent_text: "I approve TransBnk to capture and process user data based on user consent",
      consent: {
        consentFlag: true,
        consentTimestamp,
        consentIpAddress,
        consentMessageId: "CM_1",
      },
    };
  }
  if (bureau === "experian") {
    return { token, first_name: firstName, last_name: lastName, pan: applicant.pan, phone: applicant.mobile, consent: "Y" };
  }
  if (bureau === "crif") {
    return {
      token,
      first_name: firstName,
      last_name: lastName,
      phone: applicant.mobile,
      consent: true,
    };
  }
  return {
    token,
    first_name: firstName,
    last_name: lastName,
    id_type: "TaxId",
    id_number: applicant.pan,
    street_address: applicant.addressLine1,
    city: applicant.city,
    postal_code: Number(applicant.pincode),
    region: stateCodes[applicant.state || ""],
    address_type: 1,
    email: applicant.email,
    phone: Number(applicant.mobile),
    dob: applicant.dateOfBirth,
    gender: applicant.gender === "female" ? "Female" : "Male",
    legal_copy_status: "Accept",
    user_consent_data_share: true,
  };
};

type PayprimeBody = {
  status?: boolean | string;
  statuscode?: boolean;
  txn_id?: string;
  txn_status?: string;
  message?: string;
  data?: { data?: { htmlUrl?: string; pdf_report_url?: string | null } & Record<string, unknown> };
} & Record<string, unknown>;

type PayprimeV1Body = {
  request_id?: string;
  status?: string;
  code?: string;
  message?: string;
  billable?: boolean;
  charged?: unknown;
  mode?: string;
  detected_ip?: string;
  data?: {
    score?: string | number | null;
    name?: string | null;
    sample?: boolean;
    refunded?: boolean;
    pdf_url?: string | null;
    official_pdf_url?: string | null;
    pdfs?: { name?: string; url?: string }[];
    report?: unknown;
  };
};

// v1 example payloads send every scalar as a string; nested objects are kept as-is.
const toV1Input = (bureau: Bureau, payload: Record<string, unknown>) => {
  // Equifax v1 takes `pan` and a plain consent flag instead of id_type/id_number and the consent object.
  const source = bureau === "equifax"
    ? { name: payload.name, phone: payload.phone, pan: payload.id_number, dob: payload.dob, address: payload.address, state: payload.state, pincode: payload.pincode, consent: true }
    : payload;
  return Object.fromEntries(
    Object.entries(source)
      .filter(([key, value]) => key !== "token" && value !== null && value !== undefined)
      .map(([key, value]) => [key, typeof value === "number" || typeof value === "boolean" ? String(value) : value]),
  );
};

// Reshape a v1 response into the legacy layout ({ status, txn_id, data: { data } }) that the parsers and document capture read.
const fromV1Response = (body: PayprimeV1Body | null): PayprimeBody | null => {
  if (!body) return null;
  const data = body.data ?? {};
  const wrapped = data.report && typeof data.report === "object" ? data.report as Record<string, unknown> : {};
  // v1 nests the bureau payload one level deeper (report.data.cibilData…) than the legacy data.data the parsers read.
  const report = wrapped.data && typeof wrapped.data === "object" && !Array.isArray(wrapped.data)
    ? { ...wrapped, ...wrapped.data as Record<string, unknown> }
    : wrapped;
  const pdfUrl = data.official_pdf_url || data.pdfs?.find((item) => item.url)?.url || data.pdf_url || null;
  const ok = body.status === "success";
  return {
    status: ok ? true : body.status || "failed",
    txn_id: body.request_id,
    txn_status: ok ? "success" : body.status,
    // Payprime reports the caller IP when a live key is used from a non-whitelisted address.
    message: body.code === "IP_NOT_WHITELISTED" && body.detected_ip ? `${body.message} Server IP: ${body.detected_ip}` : body.message,
    code: body.code,
    detected_ip: body.detected_ip,
    mode: body.mode,
    billable: body.billable,
    charged: body.charged,
    payprime_v1: body,
    data: {
      data: {
        ...report,
        pdf_report_url: pdfUrl,
        provider_score: data.score ?? null,
        provider_name: data.name ?? null,
        sample: data.sample ?? false,
      },
    },
  };
};

export type PayprimeCall = { httpStatus: number; body: PayprimeBody | null; url: string };

// Sends one bureau request to Payprime (v1 when client credentials are set, legacy token endpoint otherwise).
export const callPayprime = async (bureau: Bureau, payload: Record<string, unknown>, timeoutMs = 90000): Promise<PayprimeCall> => {
  const { url } = providerConfig(bureau);
  const v1Headers = payprimeV1Headers();
  const body = v1Headers ? { input: { ...toV1Input(bureau, payload), ...(bureau === "cibil" ? { pdf_format: process.env.PAYPRIME_PDF_FORMAT || "both" } : {}) } } : payload;
  if (!v1Headers && !("token" in payload && payload.token)) throw new Error("Token field missing from request payload");
  const jsonBody = JSON.stringify(body);
  console.log(`[${bureau.toUpperCase()}] Sending ${v1Headers ? "v1" : "legacy"} request to ${url}, payload size: ${jsonBody.length} bytes`);
  const response = await fetch(url, {
    method: "POST",
    headers: { Accept: "application/json", "Content-Type": "application/json", ...(v1Headers ?? {}) },
    body: jsonBody,
    signal: AbortSignal.timeout(timeoutMs),
  });
  const json = await response.json().catch(() => null);
  return { httpStatus: response.status, body: v1Headers ? fromV1Response(json as PayprimeV1Body | null) : json as PayprimeBody | null, url };
};

export const fetchBureauReport = async (bureau: Bureau, applicant: Applicant, consentIpAddress: string): Promise<BureauResult> => {
  const { url, token } = providerConfig(bureau);
  if (!url || !token) return { ok: false, message: `${bureauNames[bureau]} API is not configured.`, raw: null, diagnostics: null };

  const payload = buildPayload(bureau, token, applicant, consentIpAddress);
  const diagnostics: ProviderDiagnostics = {
    request: Object.fromEntries(Object.entries(payload).filter(([key]) => key !== "token")),
    response: { httpStatus: null, body: null },
  };

  let call: PayprimeCall;
  try {
    call = await callPayprime(bureau, payload);
  } catch (error) {
    console.error(`${bureau} report request failed`, error);
    diagnostics.response.body = { message: `Unable to reach the ${bureauNames[bureau]} report provider.` };
    return { ok: false, message: `Unable to reach the ${bureauNames[bureau]} report provider.`, raw: null, diagnostics };
  }

  const body = call.body;
  const safeResponseBody = body && Object.fromEntries(
    ["status", "statuscode", "txn_id", "txn_status", "message", "error", "error_code", "code", "mode", "billable", "charged", "detected_ip"]
      .filter((key) => key in body)
      .map((key) => [key, body[key as keyof typeof body]]),
  );
  diagnostics.response = { httpStatus: call.httpStatus, body: safeResponseBody ?? null };

  // Payprime errors come back as HTTP 200 with `status` set to an error string, so only `status: true` counts as success.
  if (call.httpStatus < 200 || call.httpStatus >= 300 || !body || body.status !== true || (body.txn_status && body.txn_status !== "success")) {
    return { ok: false, message: body?.message || `The ${bureauNames[bureau]} provider could not generate your report.`, raw: body, diagnostics };
  }

  return {
    ok: true,
    providerTxnId: body.txn_id ?? null,
    reportUrl: body.data?.data?.htmlUrl ?? (typeof body.data?.data?.pdf_report_url === "string" ? body.data.data.pdf_report_url : null),
    raw: body,
    diagnostics,
  };
};
