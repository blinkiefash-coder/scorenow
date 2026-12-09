// Pure finance rules. Money is handled as integer paise (BigInt) so no floating-point arithmetic is ever used.

export const parsePaise = (value: string | number | null | undefined): bigint | null => {
  const text = String(value ?? "").trim();
  if (!/^\d{1,12}(\.\d{1,2})?$/.test(text)) return null;
  const [rupees, fraction = ""] = text.split(".");
  return BigInt(rupees) * 100n + BigInt(fraction.padEnd(2, "0"));
};

export const formatPaise = (paise: bigint): string => {
  const negative = paise < 0n;
  const abs = negative ? -paise : paise;
  return `${negative ? "-" : ""}${abs / 100n}.${String(abs % 100n).padStart(2, "0")}`;
};

export type InvoiceFigures = {
  total: string;
  paid: string; // successful payments allocated to the invoice
  refunded: string; // successful refunds allocated to the invoice
  adjusted: string; // credit notes and other valid adjustments
  pendingPayments: number;
  pendingRefunds: number;
  failedPayments: number;
  dueDate: string; // YYYY-MM-DD
  hold: "disputed" | "written_off" | "on_hold" | "closed" | null;
};

export const INVOICE_STATUSES = [
  "unpaid", "partially_paid", "paid", "overdue", "payment_pending", "payment_failed",
  "refund_pending", "partially_refunded", "refunded", "disputed", "written_off", "on_hold", "closed",
] as const;
export type InvoiceStatus = (typeof INVOICE_STATUSES)[number];

// Balance uses only successful allocated payments and valid adjustments. Pending or failed attempts never count.
export const computeBalance = (figures: Pick<InvoiceFigures, "total" | "paid" | "refunded" | "adjusted">) => {
  const total = parsePaise(figures.total) ?? 0n;
  const paid = parsePaise(figures.paid) ?? 0n;
  const refunded = parsePaise(figures.refunded) ?? 0n;
  const adjusted = parsePaise(figures.adjusted) ?? 0n;
  const netPaid = paid - refunded;
  const balance = total - adjusted - netPaid;
  return { total, netPaid, balance: balance < 0n ? 0n : balance, paidPercent: total > 0n ? Number((netPaid * 10000n) / total) / 100 : 0 };
};

export const deriveInvoiceStatus = (figures: InvoiceFigures, today: string): InvoiceStatus => {
  if (figures.hold) return figures.hold;
  const { balance, netPaid } = computeBalance(figures);
  const paid = parsePaise(figures.paid) ?? 0n;
  const refunded = parsePaise(figures.refunded) ?? 0n;
  if (figures.pendingRefunds > 0) return "refund_pending";
  if (refunded > 0n && refunded >= paid) return "refunded";
  if (refunded > 0n) return "partially_refunded";
  if (balance === 0n) return "paid";
  if (figures.pendingPayments > 0) return "payment_pending";
  if (figures.dueDate < today) return "overdue";
  if (netPaid > 0n) return "partially_paid";
  if (figures.failedPayments > 0) return "payment_failed";
  return "unpaid";
};

export type ReminderCheck = { ok: true } | { ok: false; reason: string };

const STOP_STATUSES: InvoiceStatus[] = ["paid", "disputed", "written_off", "on_hold", "closed", "refunded"];

// Decides whether a reminder may go out right now. Always run on the server just before sending.
export const checkReminderEligibility = ({ status, balancePaise, lastReminderAt, now, quietHours, optedOut }: {
  status: InvoiceStatus; balancePaise: bigint; lastReminderAt: Date | null; now: Date; quietHours: number; optedOut: boolean;
}): ReminderCheck => {
  if (STOP_STATUSES.includes(status)) return { ok: false, reason: `Reminders are stopped for ${status.replace("_", " ")} invoices.` };
  if (balancePaise <= 0n) return { ok: false, reason: "Nothing is outstanding on this invoice." };
  if (optedOut) return { ok: false, reason: "The customer has opted out of reminders." };
  if (lastReminderAt && now.getTime() - lastReminderAt.getTime() < quietHours * 3600_000) {
    return { ok: false, reason: `A reminder was already sent within the last ${quietHours} hours.` };
  }
  return { ok: true };
};

export type ReminderTemplate = { key: string; label: string; build: (data: { name: string; number: string; balance: string; dueDate: string; link: string }) => string };

// For a gateway payment that is still being confirmed the customer is told to wait, never to pay again.
export const REMINDER_TEMPLATES: ReminderTemplate[] = [
  { key: "unpaid", label: "Payment due", build: (d) => `Hi ${d.name}, invoice ${d.number} has ₹${d.balance} outstanding, due on ${d.dueDate}. You can pay securely here: ${d.link}` },
  { key: "partially_paid", label: "Partially paid", build: (d) => `Hi ${d.name}, thank you for your payment towards invoice ${d.number}. The remaining balance is ₹${d.balance}, due on ${d.dueDate}. Pay securely here: ${d.link}` },
  { key: "overdue", label: "Overdue", build: (d) => `Hi ${d.name}, invoice ${d.number} is overdue. The outstanding balance is ₹${d.balance} (was due on ${d.dueDate}). Please pay here: ${d.link}` },
  { key: "payment_pending", label: "Payment being confirmed", build: (d) => `Hi ${d.name}, we are still confirming your recent payment for invoice ${d.number}. Please wait and check the status here before trying again: ${d.link}` },
];

export const templateForStatus = (status: InvoiceStatus) =>
  status === "payment_pending" ? "payment_pending" : status === "overdue" ? "overdue" : status === "partially_paid" ? "partially_paid" : "unpaid";

export const AGEING_BUCKETS = ["current", "1-30", "31-60", "61-90", "90+"] as const;
export type AgeingBucket = (typeof AGEING_BUCKETS)[number];

export const ageingBucket = (dueDate: string, today: string): AgeingBucket => {
  const days = Math.floor((Date.parse(`${today}T00:00:00Z`) - Date.parse(`${dueDate}T00:00:00Z`)) / 86400000);
  return days <= 0 ? "current" : days <= 30 ? "1-30" : days <= 60 ? "31-60" : days <= 90 ? "61-90" : "90+";
};

// Fixed or percentage commission with an optional cap and minimum threshold, all in paise.
export const calculateCommission = ({ basePaise, kind, value, capPaise, thresholdPaise }: {
  basePaise: bigint; kind: "fixed" | "percent"; value: string; capPaise?: bigint | null; thresholdPaise?: bigint | null;
}): bigint => {
  if (thresholdPaise && basePaise < thresholdPaise) return 0n;
  let amount: bigint;
  if (kind === "fixed") amount = parsePaise(value) ?? 0n;
  else {
    const basisPoints = parsePaise(value) ?? 0n; // percent with two decimals, e.g. 12.50 => 1250
    amount = (basePaise * basisPoints) / 10000n;
  }
  return capPaise && amount > capPaise ? capPaise : amount;
};
