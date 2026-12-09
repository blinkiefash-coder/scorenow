import assert from "node:assert/strict";
import { test } from "node:test";
import { ageingBucket, calculateCommission, checkReminderEligibility, computeBalance, deriveInvoiceStatus, formatPaise, parsePaise, } from "./financeMath.js";
const base = {
    total: "10000.00", paid: "0", refunded: "0", adjusted: "0", pendingPayments: 0, pendingRefunds: 0, failedPayments: 0, dueDate: "2030-01-31", hold: null,
};
const today = "2030-01-10";
test("money parsing is exact and rejects bad input", () => {
    assert.equal(parsePaise("0.10"), 10n);
    assert.equal(parsePaise("1999.5"), 199950n);
    assert.equal(parsePaise("-5"), null);
    assert.equal(parsePaise("1.234"), null);
    assert.equal(formatPaise(parsePaise("4000")), "4000.00");
});
test("scenario A: Rs 4,000 of Rs 10,000 leaves Rs 6,000 and Partially Paid", () => {
    const figures = { ...base, paid: "4000" };
    assert.equal(formatPaise(computeBalance(figures).balance), "6000.00");
    assert.equal(deriveInvoiceStatus(figures, today), "partially_paid");
});
test("scenario B: a further Rs 2,000 payment leaves Rs 4,000", () => {
    assert.equal(formatPaise(computeBalance({ ...base, paid: "6000" }).balance), "4000.00");
});
test("scenario C: a pending gateway payment does not reduce the balance", () => {
    const figures = { ...base, paid: "4000", pendingPayments: 1 };
    assert.equal(formatPaise(computeBalance(figures).balance), "6000.00");
    assert.equal(deriveInvoiceStatus(figures, today), "payment_pending");
});
test("failed attempts do not reduce the balance", () => {
    const figures = { ...base, failedPayments: 2 };
    assert.equal(formatPaise(computeBalance(figures).balance), "10000.00");
    assert.equal(deriveInvoiceStatus(figures, today), "payment_failed");
});
test("full payment is paid; credit notes count; overdue is detected", () => {
    assert.equal(deriveInvoiceStatus({ ...base, paid: "10000" }, today), "paid");
    assert.equal(deriveInvoiceStatus({ ...base, paid: "7000", adjusted: "3000" }, today), "paid");
    assert.equal(deriveInvoiceStatus({ ...base, dueDate: "2030-01-01" }, today), "overdue");
    assert.equal(deriveInvoiceStatus({ ...base, paid: "1000", dueDate: "2030-01-01" }, today), "overdue");
});
test("refunds reverse payments", () => {
    assert.equal(formatPaise(computeBalance({ ...base, paid: "10000", refunded: "2500" }).balance), "2500.00");
    assert.equal(deriveInvoiceStatus({ ...base, paid: "10000", refunded: "2500" }, today), "partially_refunded");
    assert.equal(deriveInvoiceStatus({ ...base, paid: "10000", refunded: "10000" }, today), "refunded");
    assert.equal(deriveInvoiceStatus({ ...base, paid: "10000", pendingRefunds: 1 }, today), "refund_pending");
});
test("holds override calculated status", () => {
    assert.equal(deriveInvoiceStatus({ ...base, hold: "disputed" }, today), "disputed");
});
test("reminder eligibility: stops, quiet period, opt-out", () => {
    const now = new Date("2030-01-10T12:00:00Z");
    const ok = { status: "overdue", balancePaise: 600000n, lastReminderAt: null, now, quietHours: 24, optedOut: false };
    assert.deepEqual(checkReminderEligibility(ok), { ok: true });
    assert.equal(checkReminderEligibility({ ...ok, status: "paid" }).ok, false);
    assert.equal(checkReminderEligibility({ ...ok, status: "disputed" }).ok, false);
    assert.equal(checkReminderEligibility({ ...ok, optedOut: true }).ok, false);
    assert.equal(checkReminderEligibility({ ...ok, balancePaise: 0n }).ok, false);
    assert.equal(checkReminderEligibility({ ...ok, lastReminderAt: new Date("2030-01-10T06:00:00Z") }).ok, false);
    assert.equal(checkReminderEligibility({ ...ok, lastReminderAt: new Date("2030-01-08T06:00:00Z") }).ok, true);
});
test("ageing buckets", () => {
    assert.equal(ageingBucket("2030-01-20", today), "current");
    assert.equal(ageingBucket("2030-01-01", today), "1-30");
    assert.equal(ageingBucket("2029-11-20", today), "31-60");
    assert.equal(ageingBucket("2029-10-20", today), "61-90");
    assert.equal(ageingBucket("2029-01-01", today), "90+");
});
test("commission: fixed, percent, cap and threshold", () => {
    assert.equal(calculateCommission({ basePaise: 100000n, kind: "fixed", value: "50" }), 5000n);
    assert.equal(calculateCommission({ basePaise: 100000n, kind: "percent", value: "12.5" }), 12500n);
    assert.equal(calculateCommission({ basePaise: 100000n, kind: "percent", value: "20", capPaise: 10000n }), 10000n);
    assert.equal(calculateCommission({ basePaise: 100000n, kind: "percent", value: "20", thresholdPaise: 200000n }), 0n);
});
