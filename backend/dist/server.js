import cors from "cors";
import "dotenv/config";
import { createHash, timingSafeEqual } from "node:crypto";
import express from "express";
import multer from "multer";
import nodemailer from "nodemailer";
import path from "node:path";
import { BUREAUS, bureauNames, fetchBureauReport, isBureau, isBureauAvailable, missingApplicantFields, scoreBand, stateCodes, downloadReportPdf, downloadReportPdfFromResponse, callPayprime, isPayprimeV1, reportPdfUrl, } from "./bureaus.js";
import { completeReportRequest, authenticateCustomerByEmail, authenticateDatabaseAdmin, createDemoReportRequest, createAdminReportAudit, addSupportTicketComment, createAdminSession, completeAdminReportAudit, createOtp, createCustomerInvitation, createAdminInvitation, acceptAdminInvitation, createReportPayment, createSession, failReportRequest, findReportPayment, findReportRequest, findSessionUser, withVerifiedName, findAdminSession, customerScopeOwners, isCustomerInScope, updateAdminAccess, getAdminAccount, assignCustomerToStaff, unassignCustomerFromStaff, listStaffAssignments, listPartnerAgents, setPartnerAgentStatus, assignPartnerCustomer, addCustomerInteraction, listCustomerInteractions, INTERACTION_CHANNELS, INTERACTION_OUTCOMES, extendAdminSession, ADMIN_SESSION_TTL_MS, findUserByEmail, getApplicant, getAdminActivity, getAdminAnalytics, getRevenueReport, getAdminCustomers, getAdminReportDocument, getDashboardStatus, getPrimaryAdminEmail, getPrimaryAdminRow, createPrimaryAdmin, updateAdminCredentials, getReportDetail, getReportPdf, initializeDatabase, startDatabaseKeepAlive, listAdminAccounts, listAdminUsers, listCustomerInvitations, listSupportTickets, markEmailVerified, markPaymentFailed, markPaymentPaidAndCreateRequest, recordPaymentFailure, markReportProcessing, revokeSession, revokeAdminSession, setAdminAccountStatus, setCustomerPassword, setCustomerAccountStatus, updateSupportTicket, createSupportTicket, cancelCustomerInvitation, saveAssessment, saveReportPdf, createSubscriptionPayment, findSubscriptionPayment, activateSubscription, getUserSubscriptions, saveReportDocument, saveAdminReportDocument, saveWebsiteInquiry, saveKycProfile, setUserEmailIfMissing, upsertUserByMobile, verifyOtp, exportAdminActivity, recordAdminAudit, listAdminAudit, getAdminCustomerDetail, getCustomerProfileForEdit, updateCustomerProfile, CustomerEditError, findCustomerForFollowUp, findAdminRetryableReport, getAdminAttention, getWorkNotifications, getFailedOperations, getHealthStats, listPartnerAccounts, getPortalCustomers, getPortalEarnings, getPayoutProfile, savePayoutProfile, listCommissions, createCommission, markCommissionPaid, assignCustomerToOwner, unassignCustomer, CRM_ACTIVITY_KINDS, CRM_STAGES, CrmApplicationConflict, addCrmActivity, closeCrmCustomerCase, createCrmApplication, createCrmTask, createCrmVerificationTask, getCrmApplicationDetail, deleteAdminAccount, getCrmApplicationDocument, getCrmExportRows, getCrmPipeline, getCrmTimeline, listCrmApplicationAssignees, listCrmApplications, listCrmCustomers, listMyCrmVerificationTasks, listOpenCrmTasks, resubmitCrmApplication, reviewCrmVerificationTask, getMyCrmVerificationTask, addMyCrmVerificationComment, setCrmTaskStatus, transitionCrmApplication, updateMyCrmVerificationTask, logApplicationContact, getVerificationTaskUser, updateCrmProfile, submitHealthAssessmentRequest, listHealthAssessmentRequests, updateHealthAssessmentStatus, submitTestimonial, listTestimonials, updateTestimonial, getTestimonialPhoto, setTestimonialPublished, createTestimonial, deleteTestimonial, listSiteContent, saveSiteContent, deleteSiteContent, listPartnerActivity, listCustomerNames, recordPartnerActivity, deleteCustomerAccount, recordConsent, getCurrentConsents, listConsentHistory, getPaymentForUser, listCustomerPayments, createRefundRequest, listRefundRequests, decideRefundRequest, listCustomerNotifications, markCustomerNotificationsRead, savePushToken, listCannedReplies, saveCannedReply, deleteCannedReply, createAdminPasswordReset, acceptAdminPasswordReset, exportRows, getSupportTicketAssignee, createNehaConversation, getNehaConversation, listNehaConversations, listAllNehaConversations, saveNehaMessage, getNehaMessages, updateAgentStatus, getAvailableAgents, shareAdminReportWithCustomer, shareCustomerProgress, getCustomerSharedItems, getSharedReportForCustomer, changeCustomerPassword, CustomerShareError, DEFAULT_CUSTOMER_PASSWORD, listAgentTypes, createAgentType, updateAgentType, deleteAgentType, listAgentsWithTypes, setAgentType, } from "./database.js";
import { createPartnerApplication, getPartnerApplication, getPartnerApplicationDocument, initializePartnerApplications, listPartnerApplications, PARTNER_APPLICATION_STATUSES, PARTNER_TYPES, PartnerApplicationConflict, partnerApplicationDatabaseId, reviewPartnerApplication, } from "./partnerApplications.js";
import { addPartnerTicketComment, completeWalletTopup, createPartnerTicket, createWalletTopup, failWalletTopup, FEEDBACK_TOPICS, findWalletTopup, getPartnerProfile, getPartnerTicket, getPartnerWallet, initializePartnerWorkspace, listOwnAdminSessions, listPartnerTickets, PARTNER_TICKET_CATEGORIES, revokeOtherAdminSessions, savePartnerFeedback, WALLET_MAX_TOPUP_RUPEES, WALLET_MIN_TOPUP_RUPEES, } from "./partnerWorkspace.js";
import { createCallbackRequest, createProductEnquiry, createScoreBuildRequest, initializeScoreBuilding, listAdminCustomerRequests, listCustomerRequests, listScoreBuildRequests, openScoreBuildChat, ScoreBuildError, updateCustomerRequest } from "./customerRequests.js";
import { notifyCustomer } from "./notifications.js";
import { createFinanceRouter, getCustomerBilling, initializeFinance, setFinanceMailer, setFinanceNotifier } from "./finance.js";
import { ticketSla } from "./sla.js";
import { PARTNER_ACTIVITY_CHANNEL, NEHA_MESSAGE_CHANNEL, AGENT_STATUS_CHANNEL, partnerEvents } from "./realtime.js";
import { gstIncluded } from "./subscriptions.js";
import { getCmsAdminState, getCmsAsset, getCmsVersion, getPublishedCms, discardCmsDraft, ensureCmsTables, listCmsAssets, publishCmsDraft, restoreCmsVersion, saveCmsAsset, saveCmsDraftKeepingMobile, saveMobileDraft, validateCmsDoc, validateMobile } from "./cms.js";
import { applyIntegrationOverrides, createWebhook, deleteCollection, deleteRecord, deleteWebhook, ensureCmsApiTables, fireWebhooks, INTEGRATION_KEYS, listCollections, listIntegrations, listRecords, listWebhooks, resetIntegration, saveIntegration, saveRecord, setWebhookActive, testWebhook, upsertCollection, validateCollection, WEBHOOK_EVENTS } from "./cmsApi.js";
import { isSiteContentKey, resolveReportPrice, resolveSubscriptionPlans, validateSiteContent } from "./siteContent.js";
import { generateReportPdf } from "./reportPdf.js";
import { captureBureauDocument, htmlToPdf } from "./bureauDocument.js";
import { verifyFirebaseGoogleToken, verifyFirebasePhoneToken } from "./firebaseAdmin.js";
import { demoReportResponses, isReportsDemoMode } from "./demoReports.js";
import { createRazorpayOrder, isRazorpayConfigured, isSimulatedPayments, isValidPaymentSignature, simulatedId } from "./razorpay.js";
import { PayoutError, payPendingCommissions } from "./payouts.js";
import { normalizeReport } from "./reportParser.js";
import { addHoliday, adjustPayroll, applyLeave, attendanceRegister, cancelLeave, cancelRequest, createRequest, decideLeave, decideRequest, generatePayroll, getHrDashboard, getPayroll, HrError, initializeHr, isHrEmployee, markOwnAttendance, payPayroll, postAnnouncement, removeAnnouncement, removeHoliday, setAttendance, setHrMailer, updateEmployee, updatePolicy, } from "./hr.js";
import { createLead, deleteLead, getLead, initializeLeads, LeadError, listLeads, runLeadAction, setPartnerArea, runLeadEscalation, setLeadMailer } from "./leads.js";
import { addLegalCaseDocument, createLegalCase, getLegalCase, getLegalCaseDocument, getLegalCaseDocuments, initializeLegalCases, LEGAL_CASE_CATEGORIES, LEGAL_CASE_ESCALATIONS, LEGAL_CASE_PRIORITIES, LEGAL_CASE_STATUSES, LEGAL_DOCUMENT_TYPES, legalCaseDatabaseId, listLegalCases, updateLegalCase, } from "./legalCases.js";
const app = express();
const port = Number(process.env.PORT) || 3000;
app.set("trust proxy", 1);
app.disable("x-powered-by");
// Browsers may only call the API from the Scorenow site, local development, and any extra origins in CORS_ORIGINS
// (comma-separated). Requests without an Origin header (webhooks, server-to-server, curl) are unaffected.
const allowedCorsOrigins = new Set([
    "https://scorenow.in",
    "https://www.scorenow.in",
    ...(process.env.CORS_ORIGINS || "").split(",").map((origin) => origin.trim().replace(/\/+$/, "")).filter(Boolean),
]);
const isAllowedCorsOrigin = (origin) => allowedCorsOrigins.has(origin) || /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin);
app.use(cors({ origin: (origin, callback) => callback(null, !origin || isAllowedCorsOrigin(origin)) }));
app.use((_request, response, next) => {
    response.setHeader("X-Content-Type-Options", "nosniff");
    response.setHeader("X-Frame-Options", "DENY");
    response.setHeader("Referrer-Policy", "no-referrer");
    response.setHeader("Strict-Transport-Security", "max-age=31536000");
    next();
});
const defaultJson = express.json();
const cmsJson = express.json({ limit: "2mb" });
// Only the owner-gated CMS draft endpoint accepts large documents.
app.use((request, response, next) => (request.path.startsWith("/api/admin/cms/draft") ? cmsJson : defaultJson)(request, response, next));
const bearerToken = (request) => (request.get("authorization") || "").replace(/^Bearer\s+/i, "").trim();
const requestIpAddress = (request) => request.ip || request.socket.remoteAddress || "0.0.0.0";
const requireUser = async (request, response, next) => {
    const user = await findSessionUser(bearerToken(request)).catch(() => null);
    if (!user) {
        response.status(401).json({ message: "Please log in or sign up to continue." });
        return;
    }
    response.locals.user = user;
    next();
};
const sessionUser = (response) => response.locals.user;
const sessionAdminId = (response) => response.locals.adminId;
const sessionAdminRole = (response) => response.locals.adminRole;
const startSession = (request, userId) => createSession({ userId, ipAddress: request.ip, userAgent: request.get("user-agent") });
const currentReportPrice = async () => resolveReportPrice((await listSiteContent()).report_price);
const currentSubscriptionPlans = async () => resolveSubscriptionPlans((await listSiteContent()).subscription_plans);
const requireAdmin = async (request, response, next) => {
    const token = bearerToken(request);
    const admin = await findAdminSession(token).catch(() => null);
    if (!admin) {
        response.status(401).json({ message: "Admin sign-in is required." });
        return;
    }
    response.locals.adminId = admin.admin_id;
    response.locals.adminRole = admin.role;
    response.locals.adminPermissions = admin.permissions ?? null;
    response.locals.adminCustomerScope = admin.customer_scope ?? "all";
    response.locals.adminExpiresAt = new Date(admin.expires_at).toISOString();
    response.locals.adminAgentType = admin.agent_type ?? null;
    response.locals.adminAgentTypeLabel = admin.agent_type_label ?? null;
    response.locals.adminCanCheckBureau = admin.role === "owner" || admin.role === "manager" || (admin.role === "agent" && admin.can_check_bureau);
    const path = request.baseUrl + request.path;
    if (admin.role === "legal_team" && !/^\/api\/admin\/(?:session(?:\/extend)?|logout|notifications|legal(?:\/.*)?|crm\/(?:my-tasks(?:\/stream|\/[^/]+)?|tasks\/[^/]+\/(?:start|submit|comments)))$/.test(path)) {
        response.status(403).json({ message: "Legal Team accounts can only access legal cases and documents." });
        return;
    }
    // Staff accounts may be narrowed to specific modules by the Super Admin; enforced here for every admin route.
    const module = adminModuleForPath(request.baseUrl + request.path);
    if (module && isStaffRole(admin.role) && !staffModules(admin.role, admin.permissions ?? null).includes(module)) {
        response.status(403).json({ message: "The Super Admin has not given your account access to this area." });
        return;
    }
    next();
};
// Modules each staff role can use at most. The Super Admin can narrow these per account but never widen them.
const STAFF_ROLE_MODULES = {
    manager: ["overview", "customers", "reports", "analytics", "tickets", "failed", "health", "audit", "crm", "content", "monitor", "assessments", "ops"],
    support: ["customers", "tickets", "crm", "assessments", "ops"],
    analyst: ["customers", "analytics", "ops"],
};
const PARTNER_ABILITIES = ["manage_agents", "assign_agents"];
const DEFAULT_PARTNER_ABILITIES = ["assign_agents"];
const isStaffRole = (role) => role === "manager" || role === "support" || role === "analyst";
const staffModules = (role, permissions) => {
    if (!isStaffRole(role))
        return [];
    const base = STAFF_ROLE_MODULES[role];
    return permissions ? base.filter((module) => permissions.includes(module)) : [...base];
};
const partnerAbilities = (permissions) => permissions ? PARTNER_ABILITIES.filter((ability) => permissions.includes(ability)) : [...DEFAULT_PARTNER_ABILITIES];
// Maps an admin API path to the module that guards it. Unmapped paths (sign-in, session, partner portal) are not module-gated.
const ADMIN_MODULE_PREFIXES = [
    ["/api/admin/activity", "overview"],
    ["/api/admin/report-requests", "reports"], ["/api/admin/reports", "reports"], ["/api/admin/customer-reports", "reports"],
    ["/api/admin/customers", "customers"], ["/api/admin/customer-accounts", "customers"], ["/api/admin/customer-invitations", "customers"],
    ["/api/admin/analytics", "analytics"], ["/api/admin/revenue", "analytics"],
    ["/api/admin/tickets", "tickets"], ["/api/admin/canned-replies", "tickets"],
    ["/api/admin/failed-operations", "failed"], ["/api/admin/health-assessment-requests", "assessments"], ["/api/admin/health", "health"],
    ["/api/admin/audit", "audit"],
    ["/api/admin/crm", "crm"],
    ["/api/admin/site-content", "content"],
    ["/api/admin/cms", "content"],
    ["/api/admin/partner-monitor", "monitor"],
    ["/api/admin/refunds", "ops"], ["/api/admin/exports", "ops"],
];
// Agent and partner workflow routes live under /crm but are guarded by their own role checks.
const UNGATED_ADMIN_PATHS = /^\/api\/admin\/crm\/(my-tasks(\/stream)?|my-tasks\/[^/]+|tasks\/[^/]+\/(start|submit|comments))$/;
const adminModuleForPath = (path) => {
    if (UNGATED_ADMIN_PATHS.test(path))
        return null;
    const match = ADMIN_MODULE_PREFIXES.find(([prefix]) => path === prefix || path.startsWith(`${prefix}/`));
    return match ? match[1] : null;
};
const sessionPermissions = (response) => (response.locals.adminPermissions ?? null);
// Customer emails this login may see (null = all). Computed from the verified session only.
const sessionScopeOwners = (response) => customerScopeOwners(sessionAdminId(response), sessionAdminRole(response), (response.locals.adminCustomerScope ?? "all"));
// Rejects requests for a specific customer outside the caller's scope with a 404, so other customers' existence is not revealed.
const requireCustomerInScope = (param = "id") => async (request, response, next) => {
    const userId = String(request.params[param] ?? "");
    if (!/^[0-9a-f-]{36}$/i.test(userId)) {
        response.status(400).json({ message: "Choose a valid customer." });
        return;
    }
    try {
        if (!await isCustomerInScope(userId, await sessionScopeOwners(response))) {
            response.status(404).json({ message: "Customer account not found." });
            return;
        }
        next();
    }
    catch (error) {
        console.error("Customer scope check failed", error);
        response.status(500).json({ message: "Unable to check access to this customer." });
    }
};
const requireAdminRoles = (...roles) => (request, response, next) => {
    if (!roles.includes(sessionAdminRole(response))) {
        response.status(403).json({ message: "Your admin role does not have access to this action." });
        return;
    }
    next();
};
// Bureau checks: Superadmin, Admin, and agents whose agent type allows bureau checks.
const requireBureauAccess = (request, response, next) => {
    if (!response.locals.adminCanCheckBureau) {
        response.status(403).json({ message: "Your agent type does not allow credit bureau checks." });
        return;
    }
    next();
};
const portalPathForRole = (role) => role === "partner" ? "/partner" : role === "legal_team" ? "/legal" : ["agent", "support", "analyst"].includes(role) ? "/employee" : role === "owner" ? "/superadmin" : "/admin";
// Pages the superadmin can open to partner and agent logins. Ids match the admin sidebar section ids.
// Only customer pages can be opened to partners and agents, and those are scoped to their own customers.
const PARTNER_PAGE_IDS = ["customers"];
const PARTNER_ACCESS_KEY = "partner_page_access";
const enabledPartnerPages = async () => {
    const saved = (await listSiteContent())[PARTNER_ACCESS_KEY];
    return Array.isArray(saved) ? saved.filter((page) => PARTNER_PAGE_IDS.includes(page)) : [];
};
// Lets the listed roles through, and partner or agent sessions through when any of the pages is enabled.
const requireAdminOrPartnerPage = (roles, pages) => async (request, response, next) => {
    const role = sessionAdminRole(response);
    if (roles.includes(role)) {
        next();
        return;
    }
    if (role === "partner" || role === "agent") {
        const enabled = await enabledPartnerPages().catch(() => []);
        if (pages.some((page) => enabled.includes(page))) {
            next();
            return;
        }
    }
    response.status(403).json({ message: "Your admin role does not have access to this action." });
};
// Audit writes must never block or fail the admin action they describe.
const auditAdmin = (request, response, action, target = {}) => {
    void recordAdminAudit({
        adminId: sessionAdminId(response) || "unknown",
        action,
        targetType: target.type ?? null,
        targetId: target.id ?? null,
        details: target.details ?? null,
        ipAddress: requestIpAddress(request),
    }).catch((error) => console.error("Admin audit write failed", error));
};
const activityFiltersFrom = (request) => ({
    q: String(request.query.q || "").slice(0, 100),
    paymentStatus: String(request.query.paymentStatus || ""),
    reportStatus: String(request.query.reportStatus || ""),
    bureau: String(request.query.bureau || ""),
    from: String(request.query.from || ""),
    to: String(request.query.to || ""),
});
const csvCell = (value) => {
    const text = value === null || value === undefined ? "" : String(value);
    // Prefix formula-leading characters so spreadsheets do not execute cell content.
    const safe = /^[=+\-@\t\r]/.test(text) ? `'${text}` : text;
    return /[",\n\r]/.test(safe) ? `"${safe.replaceAll('"', '""')}"` : safe;
};
const adminLoginAttempts = new Map();
const MAX_ADMIN_LOGIN_ATTEMPTS = 5;
const ADMIN_LOGIN_WINDOW_MS = 15 * 60 * 1000;
const customerEmailLoginAttempts = new Map();
const equalSecret = (candidate, expected) => timingSafeEqual(createHash("sha256").update(candidate).digest(), createHash("sha256").update(expected).digest());
const canAttemptAdminLogin = (ipAddress) => {
    const now = Date.now();
    const attempt = adminLoginAttempts.get(ipAddress);
    if (!attempt || attempt.resetAt <= now) {
        adminLoginAttempts.set(ipAddress, { count: 1, resetAt: now + ADMIN_LOGIN_WINDOW_MS });
        return true;
    }
    if (attempt.count >= MAX_ADMIN_LOGIN_ATTEMPTS)
        return false;
    attempt.count += 1;
    return true;
};
const canAttemptCustomerEmailLogin = (ipAddress) => {
    const now = Date.now();
    const attempt = customerEmailLoginAttempts.get(ipAddress);
    if (!attempt || attempt.resetAt <= now) {
        customerEmailLoginAttempts.set(ipAddress, { count: 1, resetAt: now + ADMIN_LOGIN_WINDOW_MS });
        return true;
    }
    if (attempt.count >= MAX_ADMIN_LOGIN_ATTEMPTS)
        return false;
    attempt.count += 1;
    return true;
};
const allowedReportTypes = new Set(["application/pdf", "image/jpeg", "image/png"]);
const upload = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: 10 * 1024 * 1024 },
    fileFilter: (_request, file, callback) => {
        if (!allowedReportTypes.has(file.mimetype)) {
            callback(new Error("Only PDF, JPG, and PNG reports are accepted."));
            return;
        }
        callback(null, true);
    },
});
const escapeHtml = (value) => value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
const createMailTransport = () => {
    if (process.env.EMAIL_PREVIEW === "true") {
        return nodemailer.createTransport({ jsonTransport: true });
    }
    const { SMTP_HOST, SMTP_USER, SMTP_PASS } = process.env;
    if (!SMTP_HOST || !SMTP_USER || !SMTP_PASS)
        return null;
    return nodemailer.createTransport({
        host: SMTP_HOST,
        port: Number(process.env.SMTP_PORT) || 587,
        secure: process.env.SMTP_SECURE === "true",
        auth: { user: SMTP_USER, pass: SMTP_PASS },
    });
};
const fieldLabels = {
    businessName: "Business name",
    fullName: "Full name",
    mobile: "Mobile number",
    email: "Email address",
    businessType: "Business type",
    cmr: "Current CMR",
    funding: "Funding requirement",
    city: "City",
    score: "Current credit score",
    goal: "Improvement goal",
};
app.get("/api/health", (_request, response) => {
    response.json({ status: "ok", service: "Scorenow API" });
});
app.post("/api/auth/email/login", async (request, response) => {
    const ipAddress = requestIpAddress(request);
    if (!canAttemptCustomerEmailLogin(ipAddress)) {
        response.status(429).json({ message: "Too many sign-in attempts. Try again in 15 minutes." });
        return;
    }
    const email = String(request.body.email || "").trim().toLowerCase();
    const password = String(request.body.password || "");
    if (!/^\S+@\S+\.\S+$/.test(email) || password.length < 1 || password.length > 128) {
        response.status(400).json({ message: "Enter a valid email address and password." });
        return;
    }
    try {
        const user = await authenticateCustomerByEmail(email, password);
        if (!user) {
            response.status(401).json({ message: "Email or password is incorrect." });
            return;
        }
        customerEmailLoginAttempts.delete(ipAddress);
        response.json({ message: "Signed in successfully.", user: await withVerifiedName(user), token: await startSession(request, user.id) });
    }
    catch (error) {
        console.error("Customer email sign-in failed", error);
        response.status(500).json({ message: "Unable to sign in right now. Please try again." });
    }
});
app.post("/api/admin/login", async (request, response) => {
    const ipAddress = requestIpAddress(request);
    if (!canAttemptAdminLogin(ipAddress)) {
        response.status(429).json({ message: "Too many sign-in attempts. Try again in 15 minutes." });
        return;
    }
    const adminId = process.env.ADMIN_LOGIN_ID || "";
    const password = process.env.ADMIN_PASSWORD || "";
    const pin = process.env.ADMIN_PIN || "";
    const submittedId = String(request.body.id || "").trim();
    const submittedPassword = String(request.body.password || "");
    const submittedPin = String(request.body.pin || "");
    // Independent database round trips run together; each one costs a network hop to the hosted database.
    const [databaseAdmin, primaryAdminRow] = await Promise.all([
        authenticateDatabaseAdmin(submittedId, submittedPassword, submittedPin), getPrimaryAdminRow(),
    ]);
    const envRootValid = Boolean(adminId && password.length >= 12 && /^\d{6}$/.test(pin));
    const hasPrimaryAdmin = Boolean(primaryAdminRow);
    const rootConfigured = envRootValid && !hasPrimaryAdmin;
    const isRootAdmin = rootConfigured &&
        equalSecret(submittedId, adminId) &&
        equalSecret(submittedPassword, password) &&
        equalSecret(submittedPin, pin);
    if (!databaseAdmin && !isRootAdmin) {
        // Only report a configuration problem when no administrator exists at all; otherwise this is an ordinary failed sign-in.
        if (!hasPrimaryAdmin && !envRootValid) {
            response.status(503).json({ message: "No administrator credentials are configured." });
            return;
        }
        void recordAdminAudit({ adminId: submittedId.slice(0, 120) || "unknown", action: "login_failed", ipAddress })
            .catch((error) => console.error("Admin audit write failed", error));
        response.status(401).json({ message: "Invalid admin credentials." });
        return;
    }
    adminLoginAttempts.delete(ipAddress);
    const sessionAdmin = databaseAdmin ?? { adminId, role: "owner" };
    const token = await createAdminSession({
        adminId: sessionAdmin.adminId,
        role: sessionAdmin.role,
        ipAddress,
        userAgent: request.get("user-agent"),
    });
    void recordAdminAudit({ adminId: sessionAdmin.adminId, action: "login", ipAddress })
        .catch((error) => console.error("Admin audit write failed", error));
    if (sessionAdmin.role === "partner" || sessionAdmin.role === "agent") {
        void recordPartnerActivity({ actorEmail: sessionAdmin.adminId, actorRole: sessionAdmin.role, event: "signed_in" });
    }
    response.json({ token, adminId: sessionAdmin.adminId, role: sessionAdmin.role, expiresAt: new Date(Date.now() + ADMIN_SESSION_TTL_MS).toISOString() });
});
app.get("/api/admin/session", requireAdmin, async (request, response) => {
    const role = sessionAdminRole(response);
    const hrAccess = role === "owner" || role === "manager" ? "admin" : role !== "partner" && role !== "legal_team" && await isHrEmployee(sessionAdminId(response)).catch(() => false) ? "self" : null;
    response.json({
        adminId: sessionAdminId(response), role, expiresAt: response.locals.adminExpiresAt,
        modules: isStaffRole(role) ? staffModules(role, sessionPermissions(response)) : null,
        abilities: role === "partner" ? partnerAbilities(sessionPermissions(response)) : [],
        customerScope: response.locals.adminCustomerScope ?? "all",
        agentType: response.locals.adminAgentType ?? null,
        agentTypeLabel: response.locals.adminAgentTypeLabel ?? null,
        canCheckBureau: Boolean(response.locals.adminCanCheckBureau),
        hrAccess,
    });
});
app.post("/api/admin/session/extend", requireAdmin, async (request, response) => {
    const expiresAt = await extendAdminSession(bearerToken(request)).catch(() => null);
    if (!expiresAt) {
        response.status(401).json({ message: "Admin sign-in is required." });
        return;
    }
    response.locals.adminExpiresAt = expiresAt.toISOString();
    response.json({ expiresAt: expiresAt.toISOString() });
});
app.get("/api/admin/activity", requireAdmin, requireAdminRoles("owner", "manager"), async (request, response) => {
    const page = Number(request.query.page ?? 1);
    if (!Number.isSafeInteger(page) || page < 1) {
        response.status(400).json({ message: "Choose a valid activity page." });
        return;
    }
    try {
        response.json(await getAdminActivity(page, activityFiltersFrom(request)));
    }
    catch (error) {
        console.error("Admin activity load failed", error);
        response.status(500).json({ message: "Unable to load admin activity." });
    }
});
app.get("/api/admin/activity/export", requireAdmin, requireAdminRoles("owner", "manager"), async (request, response) => {
    try {
        const filters = activityFiltersFrom(request);
        const rows = await exportAdminActivity(filters);
        const header = ["Payment ID", "Customer", "Mobile (last 4)", "Bureau", "Payment status", "Gateway", "Amount (INR)", "Report status", "Failure reason", "Created at"];
        const lines = rows.map((row) => [row.payment_id, row.customer, row.mobile_last4, row.bureau, row.payment_status, row.gateway,
            row.amount, row.report_status ?? "not requested", row.failure_reason, new Date(row.created_at).toISOString()].map(csvCell).join(","));
        auditAdmin(request, response, "activity_exported", { details: { rows: rows.length, ...filters } });
        response.set({
            "Content-Type": "text/csv; charset=utf-8",
            "Content-Disposition": `attachment; filename="scorenow-activity-${new Date().toISOString().slice(0, 10)}.csv"`,
            "Cache-Control": "private, no-store",
        }).send([header.join(","), ...lines].join("\n"));
    }
    catch (error) {
        console.error("Admin activity export failed", error);
        response.status(500).json({ message: "Unable to export activity." });
    }
});
app.use("/api/admin/finance", createFinanceRouter({
    requireAdmin, requireOwner: requireAdminRoles("owner"), actor: sessionAdminId, audit: auditAdmin,
}));
app.get("/api/admin/notifications", requireAdmin, async (_request, response) => {
    try {
        const items = await getWorkNotifications(sessionAdminId(response), sessionAdminRole(response));
        response.set("Cache-Control", "private, no-store").json({ items, total: items.reduce((sum, item) => sum + item.count, 0) });
    }
    catch (error) {
        console.error("Admin notifications load failed", error);
        response.status(500).json({ message: "Unable to load pending tasks." });
    }
});
app.get("/api/admin/attention", requireAdmin, requireAdminRoles("owner", "manager", "support", "analyst"), async (_request, response) => {
    try {
        response.json(await getAdminAttention());
    }
    catch (error) {
        console.error("Admin attention load failed", error);
        response.status(500).json({ message: "Unable to load items needing attention." });
    }
});
app.get("/api/admin/failed-operations", requireAdmin, requireAdminRoles("owner", "manager"), async (_request, response) => {
    try {
        response.json(await getFailedOperations());
    }
    catch (error) {
        console.error("Admin failed operations load failed", error);
        response.status(500).json({ message: "Unable to load failed operations." });
    }
});
app.post("/api/admin/report-requests/:id/retry", requireAdmin, requireAdminRoles("owner", "manager"), async (request, response) => {
    const requestId = String(request.params.id);
    if (!/^[0-9a-f-]{36}$/i.test(requestId)) {
        response.status(400).json({ message: "Choose a valid report request." });
        return;
    }
    const reportRequest = await findAdminRetryableReport(requestId);
    if (!reportRequest) {
        response.status(409).json({ message: "Only failed or stuck paid report requests can be retried." });
        return;
    }
    try {
        await markReportProcessing(reportRequest.id);
        await runReportFetch(reportRequest.user_id, reportRequest.id, reportRequest.bureau, requestIpAddress(request));
        const updated = await findAdminRetryableReport(requestId);
        const succeeded = !updated;
        auditAdmin(request, response, "report_retried", { type: "customer", id: reportRequest.user_id, details: { requestId, bureau: reportRequest.bureau, succeeded } });
        response.json({ ok: succeeded, message: succeeded ? "Report fetched successfully." : "The bureau still returned an error. Check the failure reason." });
    }
    catch (error) {
        console.error("Admin report retry failed", error);
        auditAdmin(request, response, "report_retried", { type: "customer", id: reportRequest.user_id, details: { requestId, bureau: reportRequest.bureau, succeeded: false } });
        response.status(502).json({ message: "Unable to fetch the report right now." });
    }
});
app.get("/api/admin/health", requireAdmin, requireAdminRoles("owner", "manager"), async (_request, response) => {
    try {
        const stats = await getHealthStats();
        response.json({
            ...stats,
            environment: process.env.NODE_ENV || "development",
            uptimeSeconds: Math.round(process.uptime()),
            payments: { mode: isSimulatedPayments() ? "simulated" : "razorpay", razorpayConfigured: isRazorpayConfigured() },
            reportsDemoMode: isReportsDemoMode(),
            emailConfigured: Boolean(createMailTransport()),
            bureauConfig: BUREAUS.map((id) => ({ bureau: id, name: bureauNames[id], configured: isBureauAvailable(id) })),
        });
    }
    catch (error) {
        console.error("Admin health check failed", error);
        response.status(500).json({ message: "Database is not reachable." });
    }
});
app.get("/api/admin/audit", requireAdmin, requireAdminRoles("owner", "manager"), async (request, response) => {
    const page = Number(request.query.page ?? 1);
    if (!Number.isSafeInteger(page) || page < 1) {
        response.status(400).json({ message: "Choose a valid audit page." });
        return;
    }
    try {
        response.json(await listAdminAudit({ page, action: String(request.query.action || "").slice(0, 60), adminId: String(request.query.admin || "").slice(0, 120) }));
    }
    catch (error) {
        console.error("Admin audit load failed", error);
        response.status(500).json({ message: "Unable to load the audit log." });
    }
});
app.get("/api/admin/customers", requireAdmin, requireAdminOrPartnerPage(["owner", "manager", "support", "analyst"], ["customers"]), async (request, response) => {
    const page = Number(request.query.page ?? 1);
    if (!Number.isSafeInteger(page) || page < 1) {
        response.status(400).json({ message: "Choose a valid customer page." });
        return;
    }
    try {
        response.json(await getAdminCustomers(String(request.query.q || "").slice(0, 100), page, sessionAdminRole(response) === "analyst", await sessionScopeOwners(response)));
    }
    catch (error) {
        console.error("Admin customer search failed", error);
        response.status(500).json({ message: "Unable to search customers." });
    }
});
app.get("/api/admin/customers/:id", requireAdmin, requireAdminOrPartnerPage(["owner", "manager", "support"], ["customers"]), requireCustomerInScope(), async (request, response) => {
    const userId = String(request.params.id);
    if (!/^[0-9a-f-]{36}$/i.test(userId)) {
        response.status(400).json({ message: "Choose a valid customer." });
        return;
    }
    try {
        const detail = await getAdminCustomerDetail(userId, sessionAdminRole(response) === "support");
        if (!detail) {
            response.status(404).json({ message: "Customer account not found." });
            return;
        }
        response.json(detail);
    }
    catch (error) {
        console.error("Admin customer detail failed", error);
        response.status(500).json({ message: "Unable to load this customer." });
    }
});
app.post("/api/admin/customers/:id/follow-up", requireAdmin, requireAdminOrPartnerPage(["owner", "manager", "support"], ["customers"]), requireCustomerInScope(), async (request, response) => {
    const userId = String(request.params.id);
    const note = String(request.body.note || "").trim();
    if (!/^[0-9a-f-]{36}$/i.test(userId) || note.length < 3 || note.length > 2000) {
        response.status(400).json({ message: "Add a follow-up note (3 to 2,000 characters)." });
        return;
    }
    try {
        const customer = await findCustomerForFollowUp(userId);
        if (!customer) {
            response.status(404).json({ message: "Customer account not found." });
            return;
        }
        const stage = String(request.body.stage || "").slice(0, 60);
        const ticketId = await createSupportTicket({
            requesterName: customer.full_name,
            requesterMobile: customer.mobile,
            subject: `Follow-up${stage ? `: ${stage}` : ""}`.slice(0, 180),
            message: note,
            priority: "normal",
            createdBy: `admin:${sessionAdminId(response)}`,
            userId,
        });
        auditAdmin(request, response, "customer_follow_up", { type: "customer", id: userId, details: { ticketId, stage } });
        response.status(201).json({ ticketId, message: "Follow-up ticket created in Helpline tickets." });
    }
    catch (error) {
        console.error("Admin follow-up creation failed", error);
        response.status(500).json({ message: "Unable to create the follow-up." });
    }
});
app.get("/api/admin/customer-accounts", requireAdmin, requireAdminRoles("owner", "manager"), async (_request, response) => {
    try {
        const [customers, invitations] = await Promise.all([listAdminUsers(), listCustomerInvitations()]);
        response.json({ customers, invitations });
    }
    catch (error) {
        console.error("Admin customer accounts load failed", error);
        response.status(500).json({ message: "Unable to load customer accounts." });
    }
});
app.post("/api/admin/customer-invitations", requireAdmin, requireAdminRoles("owner", "manager"), async (request, response) => {
    const fullName = String(request.body.fullName || "").trim();
    const mobile = String(request.body.mobile || "").replace(/\D/g, "");
    const email = String(request.body.email || "").trim().toLowerCase() || null;
    if (fullName.length < 2 || fullName.length > 120 || mobile.length !== 10 ||
        (email !== null && !/^\S+@\S+\.\S+$/.test(email))) {
        response.status(400).json({ message: "Enter a name, valid 10-digit mobile number, and valid optional email." });
        return;
    }
    try {
        const invitationId = await createCustomerInvitation({
            fullName,
            mobile,
            email,
            invitedBy: sessionAdminId(response),
        });
        auditAdmin(request, response, "customer_invited", { type: "customer_invitation", id: String(invitationId), details: { fullName, mobileLast4: mobile.slice(-4) } });
        response.status(201).json({
            invitationId,
            message: "Invitation recorded. The customer should sign up with this mobile number and verify it by OTP.",
        });
    }
    catch (error) {
        console.error("Customer invitation creation failed", error);
        response.status(409).json({ message: "Unable to create invitation. Check whether this mobile already has an account or pending invitation." });
    }
});
app.post("/api/admin/customer-invitations/:id/cancel", requireAdmin, requireAdminRoles("owner", "manager"), async (request, response) => {
    const cancelled = await cancelCustomerInvitation(String(request.params.id));
    if (!cancelled) {
        response.status(404).json({ message: "Pending customer invitation not found." });
        return;
    }
    auditAdmin(request, response, "customer_invitation_cancelled", { type: "customer_invitation", id: String(request.params.id) });
    response.json({ ok: true });
});
app.get("/api/admin/customers/:id/profile", requireAdmin, requireAdminRoles("owner", "manager"), requireCustomerInScope(), async (request, response) => {
    try {
        const profile = await getCustomerProfileForEdit(String(request.params.id));
        if (!profile) {
            response.status(404).json({ message: "Customer account not found." });
            return;
        }
        response.json(profile);
    }
    catch (error) {
        console.error("Customer profile load failed", error);
        response.status(500).json({ message: "Unable to load customer details." });
    }
});
app.patch("/api/admin/customers/:id/profile", requireAdmin, requireAdminRoles("owner", "manager"), requireCustomerInScope(), async (request, response) => {
    const body = request.body ?? {};
    const text = (value, max) => String(value ?? "").trim().replace(/\s+/g, " ").slice(0, max);
    const optional = (value, max) => text(value, max) || null;
    const fullName = text(body.fullName, 120);
    const mobile = String(body.mobile ?? "").replace(/\D/g, "").replace(/^91(?=\d{10}$)/, "");
    const email = optional(body.email, 200)?.toLowerCase() ?? null;
    const reason = text(body.reason, 500);
    if (fullName.length < 2)
        return void response.status(400).json({ message: "Enter the customer's full name." });
    if (!/^[6-9]\d{9}$/.test(mobile))
        return void response.status(400).json({ message: "Enter a valid 10-digit Indian mobile number." });
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))
        return void response.status(400).json({ message: "Enter a valid email address." });
    if (reason.length < 3)
        return void response.status(400).json({ message: "Give a reason for this change. It is saved in the audit log." });
    let kyc = null;
    if (body.kyc) {
        const nameAsPerPan = text(body.kyc.nameAsPerPan, 120).toUpperCase();
        const dateOfBirth = String(body.kyc.dateOfBirth ?? "");
        const gender = optional(body.kyc.gender, 10);
        const pincode = optional(body.kyc.pincode, 6);
        const dob = new Date(`${dateOfBirth}T00:00:00Z`);
        const age = (Date.now() - dob.getTime()) / (365.25 * 86400000);
        if (nameAsPerPan.length < 2)
            return void response.status(400).json({ message: "Enter the name as printed on the PAN card." });
        if (!/^\d{4}-\d{2}-\d{2}$/.test(dateOfBirth) || Number.isNaN(dob.getTime()) || age < 18 || age > 100)
            return void response.status(400).json({ message: "Enter a valid date of birth (customer must be 18 or older)." });
        if (gender && !["male", "female", "other"].includes(gender))
            return void response.status(400).json({ message: "Choose a valid gender." });
        if (pincode && !/^[1-9]\d{5}$/.test(pincode))
            return void response.status(400).json({ message: "Enter a valid 6-digit pincode." });
        kyc = {
            nameAsPerPan, dateOfBirth, gender, pincode,
            addressLine1: optional(body.kyc.addressLine1, 200), addressLine2: optional(body.kyc.addressLine2, 200),
            city: optional(body.kyc.city, 80), state: optional(body.kyc.state, 80),
        };
    }
    const userId = String(request.params.id);
    try {
        const changed = await updateCustomerProfile(userId, { fullName, mobile, email, kyc });
        if (changed.length)
            auditAdmin(request, response, "customer_profile_updated", { type: "customer", id: userId, details: { fields: changed.join(", "), reason } });
        response.json({ ok: true, changed });
    }
    catch (error) {
        if (error instanceof CustomerEditError) {
            response.status(error.status).json({ message: error.message });
            return;
        }
        console.error("Customer profile update failed", error);
        response.status(500).json({ message: "Unable to save customer details." });
    }
});
app.patch("/api/admin/customers/:id/status", requireAdmin, requireAdminRoles("owner", "manager"), requireCustomerInScope(), async (request, response) => {
    const userId = String(request.params.id);
    const status = request.body.status;
    const reason = String(request.body.reason || "").trim().slice(0, 500);
    if (!/^[0-9a-f-]{36}$/i.test(userId) || !["active", "blocked"].includes(status)) {
        response.status(400).json({ message: "Choose a valid customer and status." });
        return;
    }
    if (status === "blocked" && reason.length < 3) {
        response.status(400).json({ message: "Give a reason for blocking this customer." });
        return;
    }
    const updated = await setCustomerAccountStatus(userId, status);
    if (!updated) {
        response.status(404).json({ message: "Customer account not found." });
        return;
    }
    auditAdmin(request, response, status === "blocked" ? "customer_blocked" : "customer_enabled", { type: "customer", id: userId, details: reason ? { reason } : undefined });
    response.json({ ok: true });
});
app.get("/api/admin/analytics", requireAdmin, requireAdminRoles("owner", "manager", "analyst"), async (request, response) => {
    try {
        response.json(await getAdminAnalytics(Number(request.query.days) || 14));
    }
    catch (error) {
        console.error("Admin analytics load failed", error);
        response.status(500).json({ message: "Unable to load analytics." });
    }
});
app.get("/api/admin/revenue", requireAdmin, requireAdminRoles("owner", "manager", "analyst"), async (request, response) => {
    const today = new Date().toISOString().slice(0, 10);
    const defaultFrom = new Date(Date.now() - 29 * 86_400_000).toISOString().slice(0, 10);
    const from = String(request.query.from || defaultFrom);
    const to = String(request.query.to || today);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(from) || !/^\d{4}-\d{2}-\d{2}$/.test(to) || from > to) {
        response.status(400).json({ message: "Choose a valid from and to date (YYYY-MM-DD)." });
        return;
    }
    try {
        response.json(await getRevenueReport(from, to));
    }
    catch (error) {
        console.error("Revenue report failed", error);
        response.status(500).json({ message: "Unable to load revenue report." });
    }
});
app.get("/api/admin/tickets", requireAdmin, requireAdminRoles("owner", "manager", "support"), async (request, response) => {
    const status = String(request.query.status || "");
    try {
        response.json({ tickets: (await listSupportTickets(status)).map((ticket) => ({ ...ticket, sla: ticketSla(ticket.priority, ticket.created_at, ticket.status) })) });
    }
    catch (error) {
        console.error("Support ticket list failed", error);
        response.status(500).json({ message: "Unable to load support tickets." });
    }
});
app.get("/api/support/tickets", requireUser, async (_request, response) => {
    try {
        response.json({ tickets: await listSupportTickets("", sessionUser(response).id) });
    }
    catch (error) {
        console.error("Customer support ticket list failed", error);
        response.status(500).json({ message: "Unable to load your support tickets." });
    }
});
app.post("/api/support/tickets", requireUser, async (request, response) => {
    const user = sessionUser(response);
    const subject = String(request.body.subject || "").trim();
    const message = String(request.body.message || "").trim();
    if (subject.length < 3 || subject.length > 180 || message.length < 3 || message.length > 4000) {
        response.status(400).json({ message: "Enter a subject and message (up to 4,000 characters)." });
        return;
    }
    try {
        const id = await createSupportTicket({
            requesterName: user.full_name,
            requesterMobile: user.mobile,
            subject,
            message,
            priority: "normal",
            createdBy: "customer",
            userId: user.id,
        });
        fireWebhooks("ticket.created", { id });
        response.status(201).json({ id, message: "Your support ticket was sent to our team." });
    }
    catch (error) {
        console.error("Customer support ticket creation failed", error);
        response.status(500).json({ message: "Unable to submit your support ticket." });
    }
});
app.post("/api/support/tickets/:id/comments", requireUser, async (request, response) => {
    const ticketId = String(request.params.id);
    const user = sessionUser(response);
    const message = String(request.body.message || "").trim();
    if (!/^[0-9a-f-]{36}$/i.test(ticketId) || message.length < 1 || message.length > 4000) {
        response.status(400).json({ message: "Enter a valid ticket reply." });
        return;
    }
    try {
        const added = await addSupportTicketComment({
            ticketId,
            authorType: "customer",
            authorId: user.id,
            authorName: user.full_name,
            message,
            userId: user.id,
        });
        if (!added) {
            response.status(404).json({ message: "Ticket not found or closed." });
            return;
        }
        response.status(201).json({ ok: true });
    }
    catch (error) {
        console.error("Customer support ticket reply failed", error);
        response.status(500).json({ message: "Unable to send your reply." });
    }
});
app.post("/api/admin/tickets/:id/comments", requireAdmin, requireAdminRoles("owner", "manager", "support"), async (request, response) => {
    const ticketId = String(request.params.id);
    const message = String(request.body.message || "").trim();
    if (!/^[0-9a-f-]{36}$/i.test(ticketId) || message.length < 1 || message.length > 4000) {
        response.status(400).json({ message: "Enter a valid ticket reply." });
        return;
    }
    try {
        const added = await addSupportTicketComment({
            ticketId,
            authorType: "admin",
            authorId: sessionAdminId(response),
            authorName: sessionAdminId(response),
            message,
        });
        if (!added) {
            response.status(404).json({ message: "Support ticket not found." });
            return;
        }
        auditAdmin(request, response, "ticket_replied", { type: "ticket", id: ticketId });
        response.status(201).json({ ok: true });
    }
    catch (error) {
        console.error("Admin support ticket reply failed", error);
        response.status(500).json({ message: "Unable to send the ticket reply." });
    }
});
app.patch("/api/admin/tickets/:id", requireAdmin, requireAdminRoles("owner", "manager", "support"), async (request, response) => {
    const status = String(request.body.status || "");
    const assignedTo = String(request.body.assignedTo || "").trim() || null;
    const ticketId = String(request.params.id);
    const previous = await getSupportTicketAssignee(ticketId);
    const updated = await updateSupportTicket(ticketId, status, assignedTo);
    if (!updated) {
        response.status(404).json({ message: "Support ticket not found or status is invalid." });
        return;
    }
    if (previous.exists && previous.assignedTo !== assignedTo) {
        auditAdmin(request, response, "ticket_reassigned", { type: "ticket", id: ticketId, details: { from: previous.assignedTo, to: assignedTo } });
    }
    auditAdmin(request, response, "ticket_updated", { type: "ticket", id: ticketId, details: { status, assignedTo } });
    response.json({ ok: true });
});
const toCsv = (rows) => {
    if (!rows.length)
        return "";
    const headers = Object.keys(rows[0]);
    const cell = (value) => {
        const text = value instanceof Date ? value.toISOString() : value === null || value === undefined ? "" : String(value);
        return /[",\n\r]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
    };
    return [headers.join(","), ...rows.map((row) => headers.map((header) => cell(row[header])).join(","))].join("\n");
};
const CONSENT_TYPES = ["marketing", "data_sharing", "sms_notifications", "push_notifications"];
app.post("/api/account/delete", requireUser, async (request, response) => {
    if (String(request.body.confirm || "") !== "DELETE") {
        response.status(400).json({ message: 'Type DELETE to confirm account deletion.' });
        return;
    }
    try {
        const deleted = await deleteCustomerAccount(sessionUser(response).id);
        if (!deleted) {
            response.status(404).json({ message: "Account not found." });
            return;
        }
        await revokeSession(bearerToken(request));
        response.json({ ok: true, message: "Your personal details have been removed. Payment and report records are kept as required by law." });
    }
    catch (error) {
        console.error("Account deletion failed", error);
        response.status(500).json({ message: "Unable to delete your account right now." });
    }
});
app.get("/api/consents", requireUser, async (_request, response) => {
    const userId = sessionUser(response).id;
    const [current, history] = await Promise.all([getCurrentConsents(userId), listConsentHistory(userId)]);
    response.json({ current, history });
});
app.post("/api/consents", requireUser, async (request, response) => {
    const consentType = String(request.body.type || "");
    if (!CONSENT_TYPES.includes(consentType) || typeof request.body.granted !== "boolean") {
        response.status(400).json({ message: "Choose a valid consent type and set granted to true or false." });
        return;
    }
    await recordConsent(sessionUser(response).id, consentType, request.body.granted);
    response.status(201).json({ ok: true });
});
app.get("/api/payments", requireUser, async (_request, response) => {
    response.json({ payments: await listCustomerPayments(sessionUser(response).id) });
});
app.get("/api/payments/:id/invoice", requireUser, async (request, response) => {
    const payment = await getPaymentForUser(sessionUser(response).id, String(request.params.id)).catch(() => null);
    if (!payment || payment.status !== "paid") {
        response.status(404).json({ message: "Paid invoice not found." });
        return;
    }
    const net = Number(payment.amount);
    const gst = Number(payment.gst_amount);
    const total = net + gst;
    const formatted = (value) => `Rs. ${value.toFixed(2)}`;
    const description = payment.plan_id ? `Subscription plan (${escapeHtml(payment.plan_id)})` : `Credit report (${escapeHtml(payment.report_bureau || "report")})`;
    response.type("html").send(`<!doctype html><html><head><meta charset="utf-8"><title>ScoreNow invoice ${escapeHtml(payment.id)}</title>
<style>body{font-family:Arial,sans-serif;color:#081446;max-width:640px;margin:32px auto;padding:0 16px}table{width:100%;border-collapse:collapse}td,th{padding:8px;border-bottom:1px solid #ddd;text-align:left}</style></head>
<body><h1>ScoreNow invoice</h1><p>Invoice no: ${escapeHtml(payment.id)}<br>Order: ${escapeHtml(payment.gateway_order_id)}<br>Date: ${new Date(payment.created_at).toISOString().slice(0, 10)}</p>
<table><tr><th>Description</th><th>Amount</th></tr><tr><td>${description}</td><td>${formatted(net)}</td></tr>
<tr><td>GST</td><td>${formatted(gst)}</td></tr><tr><th>Total paid</th><th>${formatted(total)}</th></tr></table>
<p>Status: paid</p></body></html>`);
});
app.post("/api/payments/:id/refund-request", requireUser, async (request, response) => {
    const reason = String(request.body.reason || "").trim();
    if (reason.length < 10 || reason.length > 1000) {
        response.status(400).json({ message: "Describe the reason in 10 to 1000 characters." });
        return;
    }
    const refund = await createRefundRequest(sessionUser(response).id, String(request.params.id), reason).catch(() => null);
    if (!refund) {
        response.status(409).json({ message: "This payment is not eligible for a refund request, or one was already submitted." });
        return;
    }
    response.status(201).json({ refund });
});
app.get("/api/notifications", requireUser, async (_request, response) => {
    response.json({ notifications: await listCustomerNotifications(sessionUser(response).id) });
});
app.post("/api/notifications/read", requireUser, async (request, response) => {
    const id = request.body.id === undefined || request.body.id === null ? null : String(request.body.id);
    if (id !== null && !/^\d+$/.test(id)) {
        response.status(400).json({ message: "Invalid notification id." });
        return;
    }
    const updated = await markCustomerNotificationsRead(sessionUser(response).id, id);
    response.json({ updated });
});
app.post("/api/notifications/push-token", requireUser, async (request, response) => {
    const token = String(request.body.token || "").trim();
    const platform = request.body.platform;
    if (token.length < 20 || token.length > 4096 || !["android", "ios", "web"].includes(platform)) {
        response.status(400).json({ message: "Send a device token and a platform of android, ios, or web." });
        return;
    }
    await savePushToken(sessionUser(response).id, token, platform);
    response.status(201).json({ ok: true });
});
app.get("/api/admin/refunds", requireAdmin, requireAdminRoles("owner", "manager"), async (request, response) => {
    const status = ["pending", "approved", "rejected", "processed"].includes(String(request.query.status)) ? String(request.query.status) : null;
    response.json({ refunds: await listRefundRequests(status) });
});
app.post("/api/admin/refunds/:id/decision", requireAdmin, requireAdminRoles("owner", "manager"), async (request, response) => {
    const id = Number(request.params.id);
    const decision = request.body.decision;
    const note = String(request.body.note || "").trim().slice(0, 500) || null;
    if (!Number.isInteger(id) || !["approved", "rejected", "processed"].includes(decision)) {
        response.status(400).json({ message: "Choose a valid refund decision." });
        return;
    }
    const refund = await decideRefundRequest(id, decision, sessionAdminId(response), note);
    if (!refund) {
        response.status(409).json({ message: "This refund cannot move to that status." });
        return;
    }
    auditAdmin(request, response, "refund_decided", { type: "refund", id: String(id), details: { decision, note } });
    const messages = {
        approved: "Your refund request was approved. Our team will process it shortly.",
        rejected: "Your refund request was not approved. Contact support for details.",
        processed: "Your refund has been processed.",
    };
    void notifyCustomer({ userId: refund.user_id, title: "Refund update", body: messages[decision] });
    response.json({ ok: true });
});
app.get("/api/admin/canned-replies", requireAdmin, requireAdminRoles("owner", "manager", "support"), async (_request, response) => {
    response.json({ replies: await listCannedReplies() });
});
app.post("/api/admin/canned-replies", requireAdmin, requireAdminRoles("owner", "manager", "support"), async (request, response) => {
    const title = String(request.body.title || "").trim();
    const body = String(request.body.body || "").trim();
    const id = request.body.id ? String(request.body.id) : null;
    if (title.length < 2 || title.length > 120 || body.length < 2 || body.length > 2000) {
        response.status(400).json({ message: "Enter a title up to 120 characters and a reply up to 2000 characters." });
        return;
    }
    const saved = await saveCannedReply(id, title, body, sessionAdminId(response));
    if (!saved) {
        response.status(404).json({ message: "Canned reply not found." });
        return;
    }
    auditAdmin(request, response, "canned_reply_saved", { type: "canned_reply", id: String(saved.id) });
    response.status(201).json({ id: saved.id });
});
app.delete("/api/admin/canned-replies/:id", requireAdmin, requireAdminRoles("owner", "manager", "support"), async (request, response) => {
    const removed = await deleteCannedReply(String(request.params.id));
    if (!removed) {
        response.status(404).json({ message: "Canned reply not found." });
        return;
    }
    auditAdmin(request, response, "canned_reply_deleted", { type: "canned_reply", id: String(request.params.id) });
    response.json({ ok: true });
});
app.post("/api/admin/team/:email/password-reset", requireAdmin, requireAdminRoles("owner"), async (request, response) => {
    const email = decodeURIComponent(String(request.params.email)).trim().toLowerCase();
    const reset = await createAdminPasswordReset(email);
    if (!reset) {
        response.status(404).json({ message: "No active admin with that email." });
        return;
    }
    auditAdmin(request, response, "admin_password_reset_issued", { type: "admin", id: email });
    const requestOrigin = request.get("origin");
    const requestAppUrl = requestOrigin && /^https?:\/\//i.test(requestOrigin) ? new URL(requestOrigin).origin : null;
    const baseUrl = process.env.ADMIN_APP_URL || requestAppUrl || `${request.protocol}://${request.get("host")}`;
    response.status(201).json({ email, expiresInHours: 2, resetUrl: `${baseUrl}/admin?reset=${reset.token}` });
});
app.post("/api/admin/password-reset/accept", async (request, response) => {
    const token = String(request.body.token || "");
    const password = String(request.body.password || "");
    if (!/^[0-9a-f]{64}$/.test(token) || password.length < 12) {
        response.status(400).json({ message: "Use a valid reset link and a password of at least 12 characters." });
        return;
    }
    const admin = await acceptAdminPasswordReset(token, password);
    if (!admin) {
        response.status(400).json({ message: "This reset link has expired or was already used." });
        return;
    }
    response.json({ ok: true, message: "Password updated. Sign in again." });
});
app.get("/api/admin/exports/:kind", requireAdmin, requireAdminRoles("owner", "manager"), async (request, response) => {
    const kind = String(request.params.kind);
    if (!["customers", "payments", "refunds"].includes(kind)) {
        response.status(404).json({ message: "Unknown export." });
        return;
    }
    const rows = await exportRows(kind);
    auditAdmin(request, response, "export_downloaded", { type: "export", id: kind, details: { rows: rows.length } });
    response.type("text/csv").attachment(`scorenow-${kind}-${new Date().toISOString().slice(0, 10)}.csv`).send(toCsv(rows));
});
app.get("/api/admin/team", requireAdmin, requireAdminRoles("owner"), async (_request, response) => {
    try {
        response.json({ admins: await listAdminAccounts(), primaryAdmin: await getPrimaryAdminEmail() });
    }
    catch (error) {
        console.error("Admin team list failed", error);
        response.status(500).json({ message: "Unable to load admin team." });
    }
});
app.post("/api/admin/team/invitations", requireAdmin, requireAdminRoles("owner"), async (request, response) => {
    const fullName = String(request.body.fullName || "").trim();
    const email = String(request.body.email || "").trim().toLowerCase();
    const role = request.body.role;
    const parentEmail = role === "agent" && request.body.partnerEmail ? String(request.body.partnerEmail).trim().toLowerCase() : null;
    const primaryEmail = await getPrimaryAdminEmail();
    if (fullName.length < 2 || fullName.length > 120 || !/^\S+@\S+\.\S+$/.test(email) ||
        !["manager", "support", "analyst", "partner", "agent", "legal_team"].includes(role) || email === primaryEmail ||
        (role === "agent" && parentEmail !== null && !/^\S+@\S+\.\S+$/.test(parentEmail))) {
        response.status(400).json({ message: "Enter a valid name, email, and non-owner role." });
        return;
    }
    const password = request.body.password ? String(request.body.password) : "";
    const pin = request.body.pin ? String(request.body.pin) : "";
    const setCredentialsNow = password !== "" || pin !== "";
    if (setCredentialsNow && (password.length < 12 || !/^\d{6}$/.test(pin))) {
        response.status(400).json({ message: "To set credentials now, enter a password of at least 12 characters and a 6-digit PIN. Leave both empty to send an invite link instead." });
        return;
    }
    try {
        if (setCredentialsNow && (await listAdminAccounts()).some((admin) => admin.email === email)) {
            response.status(409).json({ message: "An admin with this email already exists." });
            return;
        }
        const invite = await createAdminInvitation({ fullName, email, role, invitedBy: sessionAdminId(response), parentEmail });
        const agentType = role === "agent" && request.body.agentType ? String(request.body.agentType) : null;
        if (agentType)
            await setAgentType(invite.email, agentType);
        if (setCredentialsNow) {
            await updateAdminCredentials({ email: invite.email, password, pin });
        }
        auditAdmin(request, response, "admin_invited", { type: "admin", id: email, details: { role, partner: parentEmail, credentialsSetByOwner: setCredentialsNow } });
        if (role === "partner" || role === "agent") {
            void recordPartnerActivity({
                actorEmail: sessionAdminId(response), actorRole: sessionAdminRole(response),
                event: "invited", targetEmail: parentEmail ?? email, details: { role, email },
            });
        }
        const requestOrigin = request.get("origin");
        const requestAppUrl = requestOrigin && /^https?:\/\//i.test(requestOrigin) ? new URL(requestOrigin).origin : null;
        const baseUrl = process.env.ADMIN_APP_URL || requestAppUrl || `${request.protocol}://${request.get("host")}`;
        response.status(201).json({
            email: invite.email, role, active: setCredentialsNow,
            ...(setCredentialsNow ? {} : { invitationUrl: `${baseUrl}${portalPathForRole(role)}?invite=${invite.token}` }),
        });
    }
    catch (error) {
        console.error("Admin invitation creation failed", error);
        response.status(409).json({ message: "Unable to invite this admin. Check whether the email is already registered." });
    }
});
app.post("/api/admin/team/invitations/accept", async (request, response) => {
    const token = String(request.body.token || "");
    const password = String(request.body.password || "");
    const pin = String(request.body.pin || "");
    if (!/^[0-9a-f]{64}$/.test(token) || password.length < 12 || !/^\d{6}$/.test(pin)) {
        response.status(400).json({ message: "Use a valid invite, a password of at least 12 characters, and a 6-digit PIN." });
        return;
    }
    const admin = await acceptAdminInvitation({ token, password, pin });
    if (!admin) {
        response.status(400).json({ message: "This admin invitation has expired or was already used." });
        return;
    }
    const sessionToken = await createAdminSession({
        adminId: admin.email,
        role: admin.role,
        ipAddress: request.ip,
        userAgent: request.get("user-agent"),
    });
    if (admin.role === "partner" || admin.role === "agent") {
        void recordPartnerActivity({ actorEmail: admin.email, actorRole: admin.role, event: "invite_accepted" });
    }
    response.status(201).json({ token: sessionToken, adminId: admin.email, role: admin.role });
});
app.patch("/api/admin/team/:email/credentials", requireAdmin, requireAdminRoles("owner"), async (request, response) => {
    const email = decodeURIComponent(String(request.params.email)).trim().toLowerCase();
    const newEmail = request.body.email ? String(request.body.email).trim().toLowerCase() : undefined;
    const password = request.body.password ? String(request.body.password) : undefined;
    const pin = request.body.pin ? String(request.body.pin) : undefined;
    if ((newEmail !== undefined && !/^\S+@\S+\.\S+$/.test(newEmail)) ||
        (password !== undefined && password.length < 12) ||
        (pin !== undefined && !/^\d{6}$/.test(pin)) ||
        (newEmail === undefined && password === undefined && pin === undefined)) {
        response.status(400).json({ message: "Enter a valid email, a password of at least 12 characters, and/or a 6-digit PIN. Leave a field empty to keep it." });
        return;
    }
    try {
        const primaryEmail = await getPrimaryAdminEmail();
        const primaryRow = await getPrimaryAdminRow();
        let finalEmail = newEmail ?? email;
        if (email === primaryEmail && !primaryRow) {
            if (password === undefined || pin === undefined) {
                response.status(400).json({ message: "Set both a password and a 6-digit PIN for the primary admin the first time." });
                return;
            }
            await createPrimaryAdmin({ previousEmail: email, email: finalEmail, password, pin });
        }
        else {
            const updated = await updateAdminCredentials({ email, newEmail, password, pin });
            if (!updated) {
                response.status(404).json({ message: "Admin account not found." });
                return;
            }
            finalEmail = updated.email;
        }
        auditAdmin(request, response, "admin_credentials_updated", {
            type: "admin", id: finalEmail,
            details: { emailChanged: newEmail !== undefined && newEmail !== email, passwordChanged: password !== undefined, pinChanged: pin !== undefined },
        });
        response.json({ ok: true, email: finalEmail });
    }
    catch (error) {
        if (error.code === "23505") {
            response.status(409).json({ message: "That email is already used by another admin account." });
            return;
        }
        console.error("Admin credential update failed", error);
        response.status(500).json({ message: "Unable to update admin credentials." });
    }
});
app.patch("/api/admin/team/:email/status", requireAdmin, requireAdminRoles("owner"), async (request, response) => {
    const email = String(request.params.email).toLowerCase();
    const status = request.body.status;
    const primaryEmail = await getPrimaryAdminEmail();
    if (!/^\S+@\S+\.\S+$/.test(email) || !["active", "disabled"].includes(status) ||
        email === primaryEmail || email === sessionAdminId(response).toLowerCase()) {
        response.status(400).json({ message: "Choose a valid admin account and status. You cannot disable the primary admin or your own account." });
        return;
    }
    const updated = await setAdminAccountStatus(email, status);
    if (!updated) {
        response.status(404).json({ message: "Admin account not found." });
        return;
    }
    auditAdmin(request, response, status === "disabled" ? "admin_disabled" : "admin_enabled", { type: "admin", id: email });
    void recordPartnerActivity({
        actorEmail: sessionAdminId(response), actorRole: sessionAdminRole(response),
        event: status === "disabled" ? "account_disabled" : "account_enabled", targetEmail: email,
    });
    response.json({ ok: true });
});
const LEGAL_CASE_ROLES = ["owner", "manager", "legal_team"];
const LEGAL_DEPARTMENTS = ["Customer Support", "Accounts & Billing", "Compliance", "Operations"];
const isLegalOption = (value, options) => options.includes(value);
const isLegalDate = (value) => {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(value))
        return false;
    const date = new Date(`${value}T00:00:00.000Z`);
    return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
};
const legalCaseInputFrom = (body) => {
    if (!body || typeof body !== "object")
        return null;
    const data = body;
    const clientName = String(data.clientName ?? "").trim();
    const institution = String(data.institution ?? "").trim();
    const category = String(data.category ?? "");
    const status = String(data.status ?? "");
    const escalation = String(data.escalation ?? "");
    const priority = String(data.priority ?? "");
    const assignedTo = String(data.assignedTo ?? "").trim();
    const openedOn = String(data.openedOn ?? "");
    const dueOn = String(data.dueOn ?? "");
    const department = String(data.department ?? "");
    const notes = String(data.notes ?? "").trim();
    if (clientName.length < 2 || clientName.length > 120 || institution.length < 2 || institution.length > 120 ||
        !isLegalOption(category, LEGAL_CASE_CATEGORIES) || !isLegalOption(status, LEGAL_CASE_STATUSES) ||
        !isLegalOption(escalation, LEGAL_CASE_ESCALATIONS) || !isLegalOption(priority, LEGAL_CASE_PRIORITIES) ||
        typeof data.rbi !== "boolean" || assignedTo.length > 120 || !isLegalDate(openedOn) || !isLegalDate(dueOn) ||
        dueOn < openedOn || !isLegalOption(department, ["", ...LEGAL_DEPARTMENTS]) || notes.length > 2000)
        return null;
    return { clientName, institution, category, status, escalation, rbi: data.rbi, priority, assignedTo, openedOn, dueOn, department, notes };
};
const legalDocumentUpload = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: 5 * 1024 * 1024, files: 1 },
    fileFilter: (_request, file, callback) => {
        if (!allowedReportTypes.has(file.mimetype)) {
            callback(new Error("Only PDF, JPG, and PNG case documents are accepted."));
            return;
        }
        callback(null, true);
    },
});
const parseLegalDocumentUpload = (request, response, next) => {
    legalDocumentUpload.single("file")(request, response, (error) => {
        if (!error) {
            next();
            return;
        }
        if (error instanceof multer.MulterError && error.code === "LIMIT_FILE_SIZE") {
            response.status(413).json({ message: "Case documents must be no larger than 5 MB." });
            return;
        }
        response.status(400).json({ message: error instanceof Error ? error.message : "Unable to read the case document." });
    });
};
app.get("/api/admin/legal/cases", requireAdmin, requireAdminRoles(...LEGAL_CASE_ROLES), async (request, response) => {
    const q = String(request.query.q ?? "").trim().slice(0, 100);
    const status = String(request.query.status ?? "");
    if (status && !isLegalOption(status, LEGAL_CASE_STATUSES)) {
        response.status(400).json({ message: "Choose a valid case status." });
        return;
    }
    try {
        response.json({ cases: await listLegalCases({ q, status }) });
    }
    catch (error) {
        console.error("Legal case list failed", error);
        response.status(500).json({ message: "Unable to load legal cases." });
    }
});
app.post("/api/admin/legal/cases", requireAdmin, requireAdminRoles(...LEGAL_CASE_ROLES), async (request, response) => {
    const input = legalCaseInputFrom(request.body);
    if (!input) {
        response.status(400).json({ message: "Enter valid case details and dates." });
        return;
    }
    try {
        const legalCase = await createLegalCase(input, sessionAdminId(response));
        auditAdmin(request, response, "legal_case_created", { type: "legal_case", id: legalCase.id });
        response.status(201).json({ case: legalCase });
    }
    catch (error) {
        console.error("Legal case creation failed", error);
        response.status(500).json({ message: "Unable to create the legal case." });
    }
});
app.get("/api/admin/legal/cases/:caseRef", requireAdmin, requireAdminRoles(...LEGAL_CASE_ROLES), async (request, response) => {
    const caseRef = String(request.params.caseRef);
    if (!legalCaseDatabaseId(caseRef)) {
        response.status(400).json({ message: "Choose a valid legal case." });
        return;
    }
    try {
        const legalCase = await getLegalCase(caseRef);
        if (!legalCase) {
            response.status(404).json({ message: "Legal case not found." });
            return;
        }
        response.json({ case: legalCase, documents: await getLegalCaseDocuments(caseRef) });
    }
    catch (error) {
        console.error("Legal case load failed", error);
        response.status(500).json({ message: "Unable to load this legal case." });
    }
});
app.put("/api/admin/legal/cases/:caseRef", requireAdmin, requireAdminRoles(...LEGAL_CASE_ROLES), async (request, response) => {
    const caseRef = String(request.params.caseRef);
    const input = legalCaseInputFrom(request.body);
    if (!legalCaseDatabaseId(caseRef) || !input) {
        response.status(400).json({ message: "Enter valid case details and dates." });
        return;
    }
    try {
        const legalCase = await updateLegalCase(caseRef, input, sessionAdminId(response));
        if (!legalCase) {
            response.status(404).json({ message: "Legal case not found." });
            return;
        }
        auditAdmin(request, response, "legal_case_updated", { type: "legal_case", id: caseRef });
        response.json({ case: legalCase });
    }
    catch (error) {
        console.error("Legal case update failed", error);
        response.status(500).json({ message: "Unable to update this legal case." });
    }
});
app.post("/api/admin/legal/cases/:caseRef/documents", requireAdmin, requireAdminRoles(...LEGAL_CASE_ROLES), parseLegalDocumentUpload, async (request, response) => {
    const caseRef = String(request.params.caseRef);
    const file = request.file;
    const documentType = String(request.body.type ?? "");
    if (!legalCaseDatabaseId(caseRef) || !file || !isLegalOption(documentType, LEGAL_DOCUMENT_TYPES)) {
        response.status(400).json({ message: "Choose a valid legal case, document type, and file." });
        return;
    }
    const fileName = path.basename(file.originalname).replace(/[^\w .()-]/g, "_").slice(0, 180) || "case-document";
    try {
        const document = await addLegalCaseDocument(caseRef, {
            type: documentType, fileName, mimeType: file.mimetype, content: file.buffer,
        }, sessionAdminId(response));
        if (!document) {
            response.status(404).json({ message: "Legal case not found." });
            return;
        }
        auditAdmin(request, response, "legal_case_document_uploaded", { type: "legal_case", id: caseRef, details: { fileName, documentType } });
        response.status(201).json({ document });
    }
    catch (error) {
        console.error("Legal case document upload failed", error);
        response.status(500).json({ message: "Unable to save the case document." });
    }
});
app.get("/api/admin/legal/cases/:caseRef/documents/:documentId", requireAdmin, requireAdminRoles(...LEGAL_CASE_ROLES), async (request, response) => {
    const caseRef = String(request.params.caseRef);
    const documentId = String(request.params.documentId);
    if (!legalCaseDatabaseId(caseRef) || !/^\d+$/.test(documentId)) {
        response.status(400).json({ message: "Choose a valid case document." });
        return;
    }
    try {
        const document = await getLegalCaseDocument(caseRef, documentId);
        if (!document) {
            response.status(404).json({ message: "Case document not found." });
            return;
        }
        const safeName = document.file_name.replace(/["\\\r\n]/g, "_");
        response.setHeader("Content-Disposition", `attachment; filename="${safeName}"`);
        response.setHeader("Cache-Control", "private, no-store");
        response.type(document.mime_type).send(document.content);
        auditAdmin(request, response, "legal_case_document_downloaded", { type: "legal_case", id: caseRef, details: { fileName: safeName } });
    }
    catch (error) {
        console.error("Legal case document download failed", error);
        response.status(500).json({ message: "Unable to download this case document." });
    }
});
const CRM_CUSTOMER_ROLES = ["owner", "manager", "support"];
const crmCsvCell = (value) => {
    let text = value instanceof Date ? value.toISOString() : String(value ?? "");
    if (/^[=+\-@]/.test(text))
        text = `'${text}`;
    return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
};
const parseCrmTags = (value) => {
    if (value === undefined)
        return undefined;
    if (!Array.isArray(value))
        return null;
    const tags = [...new Set(value.map((tag) => String(tag).trim().toLowerCase()).filter(Boolean))];
    if (tags.length > 10 || tags.some((tag) => tag.length > 30))
        return null;
    return tags;
};
// Lead desk: leads from every source, the work steps, dispute ladder, bureau scores and partner leads.
const LEAD_ROLES = ["owner", "manager", "support", "agent", "partner"];
const leadViewer = (response) => ({ email: sessionAdminId(response), role: sessionAdminRole(response) });
const sendLeadError = (response, error, fallback) => {
    if (error instanceof LeadError) {
        response.status(error.status).json({ message: error.message });
        return;
    }
    console.error(fallback, error);
    response.status(500).json({ message: fallback });
};
app.get("/api/admin/crm/leads", requireAdmin, requireAdminRoles(...LEAD_ROLES), async (request, response) => {
    try {
        const text = (key) => typeof request.query[key] === "string" ? String(request.query[key]).slice(0, 120) : undefined;
        response.json(await listLeads(leadViewer(response), { q: text("q"), source: text("source"), partner: text("partner"), status: text("status"), dispute: text("dispute") }));
    }
    catch (error) {
        sendLeadError(response, error, "Unable to load leads.");
    }
});
app.post("/api/admin/crm/leads", requireAdmin, requireAdminRoles(...LEAD_ROLES), async (request, response) => {
    try {
        const id = await createLead(leadViewer(response), request.body ?? {});
        fireWebhooks("lead.created", { id });
        auditAdmin(request, response, "crm_lead_created", { type: "lead", id });
        response.status(201).json({ id, message: "Lead added." });
    }
    catch (error) {
        sendLeadError(response, error, "Unable to add the lead.");
    }
});
app.put("/api/admin/crm/leads/partners/:email/area", requireAdmin, requireAdminRoles("owner", "manager"), async (request, response) => {
    try {
        const email = String(request.params.email);
        const area = await setPartnerArea(leadViewer(response), email, String(request.body?.area ?? ""));
        auditAdmin(request, response, "crm_partner_area_updated", { type: "partner", id: email, details: { area } });
        response.json({ area, message: area ? `Area set to ${area}.` : "Area cleared." });
    }
    catch (error) {
        sendLeadError(response, error, "Unable to update the partner area.");
    }
});
app.get("/api/admin/crm/leads/:id", requireAdmin, requireAdminRoles(...LEAD_ROLES), async (request, response) => {
    try {
        response.json(await getLead(leadViewer(response), String(request.params.id)));
    }
    catch (error) {
        sendLeadError(response, error, "Unable to load the lead.");
    }
});
app.post("/api/admin/crm/leads/:id/actions", requireAdmin, requireAdminRoles(...LEAD_ROLES), async (request, response) => {
    const id = String(request.params.id);
    const action = String(request.body?.action ?? "");
    try {
        const message = await runLeadAction(leadViewer(response), id, action, request.body ?? {});
        auditAdmin(request, response, "crm_lead_updated", { type: "lead", id, details: { action } });
        response.json({ message, ...(await getLead(leadViewer(response), id)) });
    }
    catch (error) {
        sendLeadError(response, error, "Unable to update the lead.");
    }
});
app.delete("/api/admin/crm/leads/:id", requireAdmin, requireAdminRoles(...LEAD_ROLES), async (request, response) => {
    try {
        await deleteLead(leadViewer(response), String(request.params.id));
        auditAdmin(request, response, "crm_lead_deleted", { type: "lead", id: String(request.params.id) });
        response.json({ message: "Lead deleted." });
    }
    catch (error) {
        sendLeadError(response, error, "Unable to delete the lead.");
    }
});
// People & HR: employees, attendance, leave, requests, payroll, holidays and announcements. Access rules live in hr.ts.
const HR_ROLES = ["owner", "manager", "support", "analyst", "agent"];
const hrRoute = (audit, run, status = 200) => async (request, response) => {
    try {
        const result = await run(request, response);
        if (audit)
            auditAdmin(request, response, audit, { type: "hr", id: String(request.params.id ?? request.params.email ?? request.params.month ?? request.params.day ?? "") || null });
        response.status(status).json(typeof result === "string" ? { message: result } : result);
    }
    catch (error) {
        if (error instanceof HrError) {
            response.status(error.status).json({ message: error.message });
            return;
        }
        console.error("HR request failed", error);
        response.status(500).json({ message: "Unable to complete this HR action." });
    }
};
const hrViewer = (response) => ({ email: sessionAdminId(response), role: sessionAdminRole(response) });
const hrMonth = (request) => typeof request.query.month === "string" ? request.query.month : new Date().toISOString().slice(0, 7);
const hr = [requireAdmin, requireAdminRoles(...HR_ROLES)];
app.get("/api/admin/hr", ...hr, hrRoute(null, (_q, r) => getHrDashboard(hrViewer(r))));
app.post("/api/admin/hr/employees", requireAdmin, requireAdminRoles("owner"), async (request, response) => {
    const fullName = String(request.body.fullName || "").trim();
    const email = String(request.body.email || "").trim().toLowerCase();
    const role = String(request.body.role || "");
    const password = request.body.password ? String(request.body.password) : "";
    const pin = request.body.pin ? String(request.body.pin) : "";
    if (fullName.length < 2 || fullName.length > 120 || !/^\S+@\S+\.\S+$/.test(email) || !["manager", "agent", "support", "analyst"].includes(role)) {
        response.status(400).json({ message: "Enter the employee's name, a valid email and a role." });
        return;
    }
    if ((password || pin) && (password.length < 12 || !/^\d{6}$/.test(pin))) {
        response.status(400).json({ message: "To set a login now, enter a password of at least 12 characters and a 6-digit PIN. Leave both empty to get an invite link instead." });
        return;
    }
    try {
        if ((await listAdminAccounts()).some((admin) => admin.email === email) || email === await getPrimaryAdminEmail()) {
            response.status(409).json({ message: "An account with this email already exists." });
            return;
        }
        const invite = await createAdminInvitation({ fullName, email, role: role, invitedBy: sessionAdminId(response), parentEmail: null });
        if (password)
            await updateAdminCredentials({ email: invite.email, password, pin });
        let message;
        try {
            message = await updateEmployee(hrViewer(response), email, request.body ?? {});
        }
        catch (profileError) {
            await deleteAdminAccount(email);
            throw profileError;
        }
        auditAdmin(request, response, "hr_employee_added", { type: "admin", id: email, details: { role } });
        const origin = request.get("origin");
        const baseUrl = process.env.ADMIN_APP_URL || (origin && /^https?:\/\//i.test(origin) ? new URL(origin).origin : `${request.protocol}://${request.get("host")}`);
        response.status(201).json({ message: `${fullName} added. ${message}`, active: Boolean(password), ...(password ? {} : { invitationUrl: `${baseUrl}${portalPathForRole(role)}?invite=${invite.token}` }) });
    }
    catch (error) {
        if (error instanceof HrError) {
            response.status(error.status).json({ message: error.message });
            return;
        }
        console.error("HR employee creation failed", error);
        response.status(500).json({ message: "Unable to add this employee." });
    }
});
app.put("/api/admin/hr/employees/:email", ...hr, hrRoute("hr_employee_updated", (q, r) => updateEmployee(hrViewer(r), String(q.params.email), q.body ?? {})));
app.post("/api/admin/hr/attendance/me", ...hr, hrRoute(null, (q, r) => markOwnAttendance(hrViewer(r), q.body ?? {})));
app.put("/api/admin/hr/attendance", ...hr, hrRoute("hr_attendance_marked", (q, r) => setAttendance(hrViewer(r), q.body ?? {})));
app.get("/api/admin/hr/attendance", ...hr, hrRoute(null, (q, r) => attendanceRegister(hrViewer(r), hrMonth(q))));
app.post("/api/admin/hr/leaves", ...hr, hrRoute("hr_leave_created", (q, r) => applyLeave(hrViewer(r), q.body ?? {}), 201));
app.post("/api/admin/hr/leaves/:id/decision", ...hr, hrRoute("hr_leave_decided", async (q, r) => (await decideLeave(hrViewer(r), String(q.params.id), q.body ?? {})).message));
app.post("/api/admin/hr/leaves/:id/cancel", ...hr, hrRoute("hr_leave_cancelled", (q, r) => cancelLeave(hrViewer(r), String(q.params.id))));
app.post("/api/admin/hr/requests", ...hr, hrRoute("hr_request_created", (q, r) => createRequest(hrViewer(r), q.body ?? {}), 201));
app.post("/api/admin/hr/requests/:id/decision", ...hr, hrRoute("hr_request_decided", async (q, r) => (await decideRequest(hrViewer(r), String(q.params.id), q.body ?? {})).message));
app.post("/api/admin/hr/requests/:id/cancel", ...hr, hrRoute("hr_request_cancelled", (q, r) => cancelRequest(hrViewer(r), String(q.params.id))));
app.get("/api/admin/hr/payroll", ...hr, hrRoute(null, (q, r) => getPayroll(hrViewer(r), hrMonth(q))));
app.post("/api/admin/hr/payroll/:month/generate", ...hr, hrRoute("hr_payroll_generated", (q, r) => generatePayroll(hrViewer(r), String(q.params.month))));
app.put("/api/admin/hr/payroll/:month/:email", ...hr, hrRoute("hr_payroll_adjusted", (q, r) => adjustPayroll(hrViewer(r), String(q.params.month), String(q.params.email), q.body ?? {})));
app.post("/api/admin/hr/payroll/:month/pay", ...hr, hrRoute("hr_payroll_paid", (q, r) => payPayroll(hrViewer(r), String(q.params.month))));
app.post("/api/admin/hr/holidays", ...hr, hrRoute("hr_holiday_added", (q, r) => addHoliday(hrViewer(r), q.body ?? {}), 201));
app.delete("/api/admin/hr/holidays/:day", ...hr, hrRoute("hr_holiday_removed", (q, r) => removeHoliday(hrViewer(r), String(q.params.day))));
app.put("/api/admin/hr/policy/:id", ...hr, hrRoute("hr_policy_updated", (q, r) => updatePolicy(hrViewer(r), String(q.params.id), q.body ?? {})));
app.post("/api/admin/hr/announcements", ...hr, hrRoute("hr_announcement_posted", (q, r) => postAnnouncement(hrViewer(r), q.body ?? {}), 201));
app.delete("/api/admin/hr/announcements/:id", ...hr, hrRoute("hr_announcement_removed", (q, r) => removeAnnouncement(hrViewer(r), String(q.params.id))));
app.get("/api/admin/crm/pipeline", requireAdmin, requireAdminRoles(...CRM_CUSTOMER_ROLES), async (_request, response) => {
    try {
        response.json({ stages: CRM_STAGES, counts: await getCrmPipeline() });
    }
    catch (error) {
        console.error("CRM pipeline failed", error);
        response.status(500).json({ message: "Unable to load the pipeline." });
    }
});
app.get("/api/admin/crm/customers", requireAdmin, requireAdminRoles(...CRM_CUSTOMER_ROLES), async (request, response) => {
    const page = Number(request.query.page ?? 1);
    const stage = request.query.stage ? String(request.query.stage) : "";
    const tag = request.query.tag ? String(request.query.tag).trim().toLowerCase() : "";
    if (!Number.isSafeInteger(page) || page < 1 || (stage && !CRM_STAGES.includes(stage))) {
        response.status(400).json({ message: "Choose a valid CRM filter." });
        return;
    }
    try {
        const result = await listCrmCustomers({
            q: String(request.query.q || "").trim().slice(0, 100),
            stage: (stage || null),
            tag: tag || null,
            page,
            pageSize: 25,
            scopeOwners: await sessionScopeOwners(response),
        });
        const maskMobile = sessionAdminRole(response) === "support";
        response.json({
            ...result,
            customers: result.customers.map((customer) => ({
                ...customer,
                mobile: maskMobile && customer.mobile ? `******${customer.mobile.slice(-4)}` : customer.mobile,
            })),
        });
    }
    catch (error) {
        console.error("CRM customer list failed", error);
        response.status(500).json({ message: "Unable to load CRM customers." });
    }
});
app.get("/api/admin/crm/customers/:id", requireAdmin, requireAdminRoles(...CRM_CUSTOMER_ROLES), requireCustomerInScope(), async (request, response) => {
    const userId = String(request.params.id);
    if (!/^[0-9a-f-]{36}$/i.test(userId)) {
        response.status(400).json({ message: "Choose a valid customer." });
        return;
    }
    try {
        response.json(await getCrmTimeline(userId, sessionAdminRole(response) === "owner"));
    }
    catch (error) {
        console.error("CRM timeline failed", error);
        response.status(500).json({ message: "Unable to load this customer's CRM record." });
    }
});
app.put("/api/admin/crm/customers/:id/profile", requireAdmin, requireAdminRoles(...CRM_CUSTOMER_ROLES), requireCustomerInScope(), async (request, response) => {
    const userId = String(request.params.id);
    const stage = request.body.stage === undefined ? undefined : String(request.body.stage);
    const tags = parseCrmTags(request.body.tags);
    const commissionAmountProvided = request.body.commissionAmountRupees !== undefined &&
        String(request.body.commissionAmountRupees).trim() !== "";
    const commissionAmountRupees = commissionAmountProvided ? Number(request.body.commissionAmountRupees) : null;
    if (!/^[0-9a-f-]{36}$/i.test(userId) || (stage !== undefined && !CRM_STAGES.includes(stage)) || tags === null) {
        response.status(400).json({ message: "Choose a valid stage and up to 10 tags of 30 characters or fewer." });
        return;
    }
    if (commissionAmountProvided &&
        (stage !== "closed" || commissionAmountRupees === null || !Number.isFinite(commissionAmountRupees) ||
            commissionAmountRupees < 1 || commissionAmountRupees > 1000000)) {
        response.status(400).json({ message: "Enter a commission between ₹1 and ₹10,00,000 when closing a case." });
        return;
    }
    if (stage === "closed" && sessionAdminRole(response) !== "owner") {
        response.status(403).json({ message: "Only the Super Admin can close a case." });
        return;
    }
    try {
        if (stage === "closed") {
            const closed = await closeCrmCustomerCase({
                userId, adminId: sessionAdminId(response) || "unknown",
                commissionAmountPaise: commissionAmountRupees === null ? null : Math.round(commissionAmountRupees * 100),
                tags,
            });
            if (!closed) {
                response.status(404).json({ message: "Customer account not found." });
                return;
            }
            auditAdmin(request, response, "crm.case.close", {
                type: "customer", id: userId,
                details: { partner: closed.partnerEmail, commissionAmountRupees: commissionAmountRupees ?? null },
            });
            if (closed.partnerEmail && commissionAmountRupees !== null) {
                void recordPartnerActivity({
                    actorEmail: sessionAdminId(response), actorRole: sessionAdminRole(response),
                    event: "commission_added", targetEmail: closed.partnerEmail, details: { amountRupees: commissionAmountRupees },
                });
            }
        }
        else {
            await updateCrmProfile(userId, { stage: stage, tags }, sessionAdminId(response) || "unknown");
            auditAdmin(request, response, "crm.profile.update", { type: "customer", id: userId, details: { stage, tags } });
        }
        response.json(await getCrmTimeline(userId, sessionAdminRole(response) === "owner"));
    }
    catch (error) {
        if (error instanceof CrmApplicationConflict) {
            response.status(409).json({ message: error.message });
            return;
        }
        console.error("CRM profile update failed", error);
        response.status(500).json({ message: "Unable to update this customer." });
    }
});
app.post("/api/admin/crm/customers/:id/activities", requireAdmin, requireAdminRoles(...CRM_CUSTOMER_ROLES), requireCustomerInScope(), async (request, response) => {
    const userId = String(request.params.id);
    const kind = String(request.body.kind || "note");
    const body = String(request.body.body || "").trim();
    if (!/^[0-9a-f-]{36}$/i.test(userId) || !CRM_ACTIVITY_KINDS.includes(kind) || body.length < 1 || body.length > 2000) {
        response.status(400).json({ message: "Choose a valid activity type and write 1 to 2000 characters." });
        return;
    }
    try {
        const activity = await addCrmActivity({ userId, kind: kind, body, createdBy: sessionAdminId(response) || "unknown" });
        auditAdmin(request, response, "crm.activity.add", { type: "customer", id: userId, details: { kind } });
        response.status(201).json(activity);
    }
    catch (error) {
        console.error("CRM activity failed", error);
        response.status(500).json({ message: "Unable to save this activity." });
    }
});
app.post("/api/admin/crm/customers/:id/tasks", requireAdmin, requireAdminRoles(...CRM_CUSTOMER_ROLES), requireCustomerInScope(), async (request, response) => {
    const userId = String(request.params.id);
    const title = String(request.body.title || "").trim();
    const dueInput = String(request.body.dueAt || "").trim();
    const dueDate = dueInput ? new Date(dueInput) : null;
    const assignee = String(request.body.assigneeEmail || "").trim().toLowerCase();
    if (!/^[0-9a-f-]{36}$/i.test(userId) || title.length < 1 || title.length > 200 || (dueDate && Number.isNaN(dueDate.getTime())) || assignee.length > 200) {
        response.status(400).json({ message: "Enter a task title up to 200 characters and a valid due date." });
        return;
    }
    try {
        const task = await createCrmTask({
            userId,
            title,
            dueAt: dueDate ? dueDate.toISOString() : null,
            assigneeEmail: assignee || null,
            createdBy: sessionAdminId(response) || "unknown",
        });
        auditAdmin(request, response, "crm.task.create", { type: "customer", id: userId });
        response.status(201).json(task);
    }
    catch (error) {
        console.error("CRM task create failed", error);
        response.status(500).json({ message: "Unable to create this task." });
    }
});
app.patch("/api/admin/crm/tasks/:taskId", requireAdmin, requireAdminRoles(...CRM_CUSTOMER_ROLES), async (request, response) => {
    const taskId = Number(request.params.taskId);
    const status = String(request.body.status || "");
    if (!Number.isSafeInteger(taskId) || taskId < 1 || (status !== "open" && status !== "done")) {
        response.status(400).json({ message: "Choose a valid task and status." });
        return;
    }
    try {
        const task = await setCrmTaskStatus(taskId, status);
        if (!task) {
            response.status(404).json({ message: "Task not found." });
            return;
        }
        auditAdmin(request, response, "crm.task.update", { type: "task", id: String(taskId), details: { status } });
        response.json(task);
    }
    catch (error) {
        console.error("CRM task update failed", error);
        response.status(500).json({ message: "Unable to update this task." });
    }
});
app.get("/api/admin/crm/tasks", requireAdmin, requireAdminRoles(...CRM_CUSTOMER_ROLES), async (_request, response) => {
    try {
        response.json({ tasks: await listOpenCrmTasks() });
    }
    catch (error) {
        console.error("CRM task list failed", error);
        response.status(500).json({ message: "Unable to load tasks." });
    }
});
const applicationUpload = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: 5 * 1024 * 1024, files: 5 },
    fileFilter: (_request, file, callback) => {
        if (!allowedReportTypes.has(file.mimetype)) {
            callback(new Error("Only PDF, JPG, and PNG application documents are accepted."));
            return;
        }
        callback(null, true);
    },
});
const applicationDocumentFields = applicationUpload.fields([
    { name: "panDocument", maxCount: 1 },
    { name: "aadhaarDocument", maxCount: 1 },
    { name: "otherDocuments", maxCount: 3 },
]);
const crmApplicationUserId = (request) => /^[0-9a-f-]{36}$/i.test(String(request.params.userId)) ? String(request.params.userId) : null;
const customerRemarkFrom = (value) => {
    const remark = String(value ?? "").trim();
    return remark.length <= 500 ? remark || null : undefined;
};
const crmApplicationConflict = (error) => error instanceof CrmApplicationConflict ||
    (error && typeof error === "object" && "code" in error && error.code === "23505");
app.post("/api/admin/crm/applications", requireAdmin, requireAdminRoles("partner"), applicationDocumentFields, async (request, response) => {
    const files = request.files;
    const panDocument = files?.panDocument?.[0];
    const aadhaarDocument = files?.aadhaarDocument?.[0];
    const otherDocuments = files?.otherDocuments ?? [];
    const fullName = String(request.body.fullName || "").trim();
    const mobile = String(request.body.mobile || "").replace(/\D/g, "");
    const email = String(request.body.email || "").trim().toLowerCase();
    const pan = String(request.body.pan || "").trim().toUpperCase();
    const dateOfBirth = String(request.body.dateOfBirth || "").trim();
    const gender = String(request.body.gender || "").trim().toLowerCase();
    const addressLine1 = String(request.body.addressLine1 || "").trim();
    const city = String(request.body.city || "").trim();
    const state = String(request.body.state || "").trim();
    const pincode = String(request.body.pincode || "").trim();
    const customerRemark = customerRemarkFrom(request.body.customerRemark);
    if (fullName.length < 2 || fullName.length > 120 || mobile.length !== 10 || !/^\S+@\S+\.\S+$/.test(email) ||
        !/^[A-Z]{5}[0-9]{4}[A-Z]$/.test(pan) || !/^\d{4}-\d{2}-\d{2}$/.test(dateOfBirth) ||
        !["male", "female", "other"].includes(gender) || addressLine1.length < 3 || addressLine1.length > 300 ||
        city.length < 2 || city.length > 100 || state.length < 2 || state.length > 100 || !/^\d{6}$/.test(pincode) ||
        customerRemark === undefined || request.body.customerConsent !== "on" || !panDocument || !aadhaarDocument) {
        response.status(400).json({ message: "Enter valid customer details, confirm customer consent, and upload PAN and Aadhaar documents. Each document must be PDF, JPG, or PNG and no larger than 5 MB." });
        return;
    }
    const cleanFileName = (file) => path.basename(file.originalname).replace(/[^\w .()-]/g, "_").slice(0, 180) || "application-document";
    const documents = [
        { documentType: "pan", fileName: cleanFileName(panDocument), mimeType: panDocument.mimetype, content: panDocument.buffer },
        { documentType: "aadhaar", fileName: cleanFileName(aadhaarDocument), mimeType: aadhaarDocument.mimetype, content: aadhaarDocument.buffer },
        ...otherDocuments.map((file) => ({
            documentType: "other", fileName: cleanFileName(file), mimeType: file.mimetype, content: file.buffer,
        })),
    ];
    try {
        const partnerEmail = sessionAdminId(response).toLowerCase();
        const application = await createCrmApplication({
            partnerEmail, fullName, mobile, email, pan, dateOfBirth, gender, addressLine1, city, state, pincode, customerRemark, documents,
        });
        auditAdmin(request, response, "crm.application.submit", {
            type: "customer", id: application.userId, details: { documentCount: documents.length },
        });
        void recordPartnerActivity({
            actorEmail: partnerEmail, actorRole: "partner", event: "application_submitted", targetEmail: partnerEmail,
            details: { customerId: application.userId },
        });
        const superAdminEmail = await getPrimaryAdminEmail();
        if (superAdminEmail && superAdminEmail.toLowerCase() !== partnerEmail) {
            void recordPartnerActivity({
                actorEmail: partnerEmail, actorRole: "partner", event: "application_submitted",
                targetEmail: superAdminEmail, details: { customerId: application.userId },
            });
        }
        response.status(201).json(application);
    }
    catch (error) {
        if (crmApplicationConflict(error)) {
            response.status(409).json({ message: error instanceof Error ? error.message : "A customer with these details already exists." });
            return;
        }
        console.error("CRM application submission failed", error);
        response.status(500).json({ message: "Unable to submit this application." });
    }
});
app.get("/api/admin/crm/applications", requireAdmin, requireAdminRoles("owner", "manager"), async (_request, response) => {
    try {
        const role = sessionAdminRole(response);
        response.json({ applications: await listCrmApplications(sessionAdminId(response), role) });
    }
    catch (error) {
        console.error("CRM application list failed", error);
        response.status(500).json({ message: "Unable to load applications." });
    }
});
app.get("/api/admin/crm/application-assignees", requireAdmin, requireAdminRoles("owner", "manager"), async (_request, response) => {
    try {
        const assignees = await listCrmApplicationAssignees();
        response.json(sessionAdminRole(response) === "owner" ? assignees : { admins: [], agents: assignees.agents, legal: assignees.legal });
    }
    catch (error) {
        console.error("CRM application assignee list failed", error);
        response.status(500).json({ message: "Unable to load application assignees." });
    }
});
app.get("/api/admin/crm/applications/stream", requireAdmin, requireAdminRoles("owner", "manager"), (request, response) => {
    const email = sessionAdminId(response).toLowerCase();
    const role = sessionAdminRole(response);
    streamAdminSnapshots(request, response, () => listCrmApplications(email, role), (event) => role === "owner"
        ? event.event.startsWith("application_") || event.event.startsWith("verification_")
        : event.actor_email === email || event.target_email === email);
});
const CONTACT_CHANNELS = ["call", "whatsapp", "email", "visit", "note"];
app.post("/api/admin/crm/tasks/:taskId/contact", requireAdmin, requireAdminRoles("agent", "legal_team"), async (request, response) => {
    const taskId = Number(request.params.taskId);
    const channel = String(request.body.channel || "");
    const outcome = String(request.body.outcome || "").trim();
    if (!Number.isSafeInteger(taskId) || taskId < 1 || !CONTACT_CHANNELS.includes(channel) || outcome.length < 3 || outcome.length > 1000) {
        response.status(400).json({ message: "Choose how you contacted the customer and write what was discussed (3 to 1,000 characters)." });
        return;
    }
    try {
        const task = await getVerificationTaskUser(taskId, sessionAdminId(response));
        if (!task) {
            response.status(404).json({ message: "Assigned verification task not found." });
            return;
        }
        if (task.review_status === "approved") {
            response.status(409).json({ message: "Approved verification work is read-only." });
            return;
        }
        await logApplicationContact({ userId: task.user_id, actorEmail: sessionAdminId(response), actorRole: "agent", channel, outcome, taskId });
        auditAdmin(request, response, "crm.verification.contact", { type: "task", id: String(taskId) });
        response.status(201).json({ ok: true });
    }
    catch (error) {
        console.error("Agent contact log failed", error);
        response.status(500).json({ message: "Unable to save the contact record." });
    }
});
app.post("/api/admin/crm/applications/:userId/contact", requireAdmin, requireAdminRoles("owner", "manager"), async (request, response) => {
    const userId = crmApplicationUserId(request);
    const channel = String(request.body.channel || "");
    const outcome = String(request.body.outcome || "").trim();
    const role = sessionAdminRole(response);
    if (!userId || !CONTACT_CHANNELS.includes(channel) || outcome.length < 3 || outcome.length > 1000) {
        response.status(400).json({ message: "Choose how you contacted the customer and write what was discussed (3 to 1,000 characters)." });
        return;
    }
    try {
        if (!await getCrmApplicationDetail(userId, sessionAdminId(response), role)) {
            response.status(404).json({ message: "Application not found." });
            return;
        }
        await logApplicationContact({ userId, actorEmail: sessionAdminId(response), actorRole: role, channel, outcome });
        auditAdmin(request, response, "crm.application.contact", { type: "customer", id: userId });
        response.status(201).json({ ok: true });
    }
    catch (error) {
        console.error("Application contact log failed", error);
        response.status(500).json({ message: "Unable to save the contact record." });
    }
});
app.get("/api/admin/crm/applications/:userId/billing", requireAdmin, requireAdminRoles("owner"), async (request, response) => {
    const userId = crmApplicationUserId(request);
    if (!userId) {
        response.status(400).json({ message: "Choose a valid application." });
        return;
    }
    try {
        const detail = await getCrmApplicationDetail(userId, sessionAdminId(response), "owner");
        if (!detail) {
            response.status(404).json({ message: "Application not found." });
            return;
        }
        response.json(await getCustomerBilling(userId, detail.application.email ?? null, detail.application.mobile ?? null));
    }
    catch (error) {
        console.error("Application billing failed", error);
        response.status(500).json({ message: "Unable to load the payment record." });
    }
});
app.get("/api/admin/crm/applications/:userId", requireAdmin, requireAdminRoles("owner", "manager"), async (request, response) => {
    const userId = crmApplicationUserId(request);
    if (!userId) {
        response.status(400).json({ message: "Choose a valid application." });
        return;
    }
    try {
        const detail = await getCrmApplicationDetail(userId, sessionAdminId(response), sessionAdminRole(response));
        if (!detail) {
            response.status(404).json({ message: "Application not found or not assigned to you." });
            return;
        }
        response.json(detail);
    }
    catch (error) {
        console.error("CRM application detail failed", error);
        response.status(500).json({ message: "Unable to load this application." });
    }
});
app.post("/api/admin/crm/applications/:userId/action", requireAdmin, requireAdminRoles("owner", "manager"), async (request, response) => {
    const userId = crmApplicationUserId(request);
    const action = String(request.body.action || "");
    const remark = customerRemarkFrom(request.body.customerRemark);
    const role = sessionAdminRole(response);
    if (!userId || remark === undefined || (request.body.customerRemark !== undefined && String(request.body.customerRemark).trim().length < 3)) {
        response.status(400).json({ message: "The customer-facing remark must be between 3 and 500 characters (or left empty)." });
        return;
    }
    try {
        const detail = await getCrmApplicationDetail(userId, sessionAdminId(response), role);
        if (!detail) {
            response.status(404).json({ message: "Application not found or not assigned to you." });
            return;
        }
        const current = detail.application.application_status;
        let status;
        let visibility = "customer";
        let assignedAdminEmail;
        const ownerActions = {
            start_review: { next: "under_review", allowed: ["submitted", "correction_required"] },
            approve: { next: "approved_for_processing", allowed: ["submitted", "under_review", "correction_required"] },
            reject: { next: "rejected", allowed: ["submitted", "under_review", "approved_for_processing", "final_review"] },
            return_for_correction: { next: "correction_required", allowed: ["submitted", "under_review", "approved_for_processing", "final_review"] },
            assign_admin: { next: "approved_for_processing", allowed: ["approved_for_processing"] },
            final_approve: { next: "approved", allowed: ["final_review"] },
            final_reject: { next: "rejected", allowed: ["final_review"] },
        };
        const managerActions = {
            request_correction: { next: "correction_required", allowed: ["approved_for_processing", "verification_assigned", "verification_in_progress", "verification_completed"] },
            send_to_superadmin: { next: "final_review", allowed: ["verification_completed"] },
        };
        const actionSpec = (role === "owner" ? ownerActions : managerActions)[action];
        if (!actionSpec || !actionSpec.allowed.includes(current)) {
            response.status(400).json({ message: "This action is not available at the application's current stage." });
            return;
        }
        status = actionSpec.next;
        if (action === "assign_admin") {
            const email = String(request.body.adminEmail || "").trim().toLowerCase();
            if (!/^\S+@\S+\.\S+$/.test(email)) {
                response.status(400).json({ message: "Choose an admin email to assign this application." });
                return;
            }
            assignedAdminEmail = email;
        }
        else if (["return_for_correction", "send_to_superadmin", "reject", "final_reject"].includes(action)) {
            assignedAdminEmail = null;
        }
        if ((action === "return_for_correction" || action === "request_correction" || action === "reject" || action === "final_reject") && !remark) {
            response.status(400).json({ message: "Add a customer-facing reason for this decision." });
            return;
        }
        const updated = await transitionCrmApplication({
            userId, email: sessionAdminId(response), role, status, allowedStatuses: actionSpec.allowed,
            eventType: action, visibility, remark, assignedAdminEmail,
        });
        if (!updated) {
            response.status(404).json({ message: "Application not found or not assigned to you." });
            return;
        }
        auditAdmin(request, response, `crm.application.${action}`, { type: "customer", id: userId, details: { status } });
        if (updated.ownerEmail) {
            void recordPartnerActivity({
                actorEmail: sessionAdminId(response), actorRole: role, event: "application_updated",
                targetEmail: updated.ownerEmail, details: { customerId: userId, status },
            });
        }
        if (updated.assignedAdminEmail && updated.assignedAdminEmail !== sessionAdminId(response).toLowerCase()) {
            void recordPartnerActivity({
                actorEmail: sessionAdminId(response), actorRole: role, event: "application_assigned",
                targetEmail: updated.assignedAdminEmail, details: { customerId: userId },
            });
        }
        response.json({ applicationStatus: status, assignedAdminEmail: updated.assignedAdminEmail });
    }
    catch (error) {
        if (crmApplicationConflict(error)) {
            response.status(409).json({ message: error instanceof Error ? error.message : "The application could not be updated." });
            return;
        }
        console.error("CRM application action failed", error);
        response.status(500).json({ message: "Unable to update this application." });
    }
});
app.post("/api/admin/crm/applications/:userId/resubmit", requireAdmin, requireAdminRoles("partner"), applicationDocumentFields, async (request, response) => {
    const userId = crmApplicationUserId(request);
    const remark = customerRemarkFrom(request.body.customerRemark);
    const files = request.files;
    const newDocuments = [
        ...(files?.panDocument ?? []).map((file) => ({ documentType: "pan", file })),
        ...(files?.aadhaarDocument ?? []).map((file) => ({ documentType: "aadhaar", file })),
        ...(files?.otherDocuments ?? []).map((file) => ({ documentType: "other", file })),
    ];
    if (!userId || remark === undefined) {
        response.status(400).json({ message: "Choose a valid application and a remark up to 500 characters." });
        return;
    }
    if (!remark && !newDocuments.length) {
        response.status(400).json({ message: "Provide a customer-facing correction remark or at least one replacement document." });
        return;
    }
    try {
        const partnerEmail = sessionAdminId(response).toLowerCase();
        const updated = await resubmitCrmApplication(userId, partnerEmail, remark, newDocuments.map(({ documentType, file }) => ({
            documentType,
            fileName: path.basename(file.originalname).replace(/[^\w .()-]/g, "_").slice(0, 180) || "application-document",
            mimeType: file.mimetype,
            content: file.buffer,
        })));
        if (!updated) {
            response.status(404).json({ message: "A correction-required application assigned to you was not found." });
            return;
        }
        void recordPartnerActivity({
            actorEmail: partnerEmail, actorRole: "partner", event: "application_resubmitted", targetEmail: partnerEmail,
            details: { customerId: userId },
        });
        if (updated.assigned_admin_email) {
            void recordPartnerActivity({
                actorEmail: partnerEmail, actorRole: "partner", event: "application_resubmitted",
                targetEmail: updated.assigned_admin_email, details: { customerId: userId },
            });
        }
        response.json({ applicationStatus: updated.application_status });
    }
    catch (error) {
        console.error("CRM application resubmission failed", error);
        response.status(500).json({ message: "Unable to resubmit this application." });
    }
});
app.post("/api/admin/crm/applications/:userId/tasks", requireAdmin, requireAdminRoles("manager"), async (request, response) => {
    const userId = crmApplicationUserId(request);
    const title = String(request.body.title || "Credit Score Verification").trim();
    const agentEmail = String(request.body.agentEmail || "").trim().toLowerCase();
    const dueInput = String(request.body.dueAt || "").trim();
    const dueAt = dueInput ? new Date(dueInput) : null;
    if (!userId || title.length < 3 || title.length > 200 || !/^\S+@\S+\.\S+$/.test(agentEmail) ||
        (dueAt && Number.isNaN(dueAt.getTime()))) {
        response.status(400).json({ message: "Enter a task name, active agent email, and valid due date." });
        return;
    }
    try {
        const task = await createCrmVerificationTask({
            userId, managerEmail: sessionAdminId(response), agentEmail, title, dueAt: dueAt?.toISOString() ?? null,
        });
        if (!task) {
            response.status(404).json({ message: "Application not found or not assigned to you." });
            return;
        }
        auditAdmin(request, response, "crm.verification.assign", { type: "task", id: task.id, details: { userId } });
        void recordPartnerActivity({
            actorEmail: sessionAdminId(response), actorRole: "manager", event: "verification_assigned",
            targetEmail: task.agentEmail, details: { customerId: userId },
        });
        if (task.ownerEmail) {
            void recordPartnerActivity({
                actorEmail: sessionAdminId(response), actorRole: "manager", event: "application_updated",
                targetEmail: task.ownerEmail, details: { customerId: userId, status: "verification_assigned" },
            });
        }
        response.status(201).json({ id: task.id });
    }
    catch (error) {
        if (crmApplicationConflict(error)) {
            response.status(409).json({ message: error instanceof Error ? error.message : "Unable to assign this verification." });
            return;
        }
        console.error("CRM verification assignment failed", error);
        response.status(500).json({ message: "Unable to assign this verification." });
    }
});
app.get("/api/admin/crm/my-tasks", requireAdmin, requireAdminRoles("agent", "legal_team"), async (_request, response) => {
    try {
        response.json({ tasks: await listMyCrmVerificationTasks(sessionAdminId(response)) });
    }
    catch (error) {
        console.error("Agent CRM task list failed", error);
        response.status(500).json({ message: "Unable to load your assigned tasks." });
    }
});
app.get("/api/admin/crm/my-tasks/stream", requireAdmin, requireAdminRoles("agent", "legal_team"), (request, response) => {
    const email = sessionAdminId(response).toLowerCase();
    streamAdminSnapshots(request, response, () => listMyCrmVerificationTasks(email), (event) => event.target_email === email &&
        ["verification_assigned", "verification_reviewed"].includes(event.event));
});
app.get("/api/admin/crm/my-tasks/:taskId", requireAdmin, requireAdminRoles("agent", "legal_team"), async (request, response) => {
    const taskId = Number(request.params.taskId);
    if (!Number.isSafeInteger(taskId) || taskId < 1) {
        response.status(400).json({ message: "Choose a valid verification task." });
        return;
    }
    try {
        const detail = await getMyCrmVerificationTask(taskId, sessionAdminId(response));
        if (!detail) {
            response.status(404).json({ message: "Assigned verification task not found." });
            return;
        }
        response.json(detail);
    }
    catch (error) {
        console.error("Agent verification detail failed", error);
        response.status(500).json({ message: "Unable to load the customer details." });
    }
});
app.post("/api/admin/crm/tasks/:taskId/comments", requireAdmin, requireAdminRoles("agent", "legal_team"), async (request, response) => {
    const taskId = Number(request.params.taskId);
    const comment = String(request.body.comment || "").trim();
    if (!Number.isSafeInteger(taskId) || taskId < 1 || comment.length < 2 || comment.length > 1000) {
        response.status(400).json({ message: "Enter a comment between 2 and 1,000 characters." });
        return;
    }
    try {
        const result = await addMyCrmVerificationComment({
            taskId, agentEmail: sessionAdminId(response), comment,
        });
        if (!result) {
            response.status(404).json({ message: "Assigned verification task not found." });
            return;
        }
        auditAdmin(request, response, "crm.verification.comment", { type: "task", id: String(taskId) });
        response.status(201).json({ ok: true });
    }
    catch (error) {
        if (crmApplicationConflict(error)) {
            response.status(409).json({ message: error instanceof Error ? error.message : "This task cannot be commented on." });
            return;
        }
        console.error("Agent verification comment failed", error);
        response.status(500).json({ message: "Unable to save the comment." });
    }
});
app.post("/api/admin/crm/tasks/:taskId/start", requireAdmin, requireAdminRoles("agent", "legal_team"), async (request, response) => {
    const taskId = Number(request.params.taskId);
    if (!Number.isSafeInteger(taskId) || taskId < 1) {
        response.status(400).json({ message: "Choose a valid verification task." });
        return;
    }
    try {
        const updated = await updateMyCrmVerificationTask({ taskId, agentEmail: sessionAdminId(response), action: "start" });
        if (!updated) {
            response.status(404).json({ message: "Assigned verification task not found." });
            return;
        }
        if (updated.ownerEmail) {
            void recordPartnerActivity({
                actorEmail: sessionAdminId(response), actorRole: "agent", event: "application_updated",
                targetEmail: updated.ownerEmail, details: { customerId: updated.userId, status: "verification_in_progress" },
            });
        }
        if (updated.assignedAdminEmail) {
            void recordPartnerActivity({
                actorEmail: sessionAdminId(response), actorRole: "agent", event: "verification_started",
                targetEmail: updated.assignedAdminEmail, details: { customerId: updated.userId },
            });
        }
        response.json({ status: updated.status });
    }
    catch (error) {
        if (crmApplicationConflict(error)) {
            response.status(409).json({ message: error instanceof Error ? error.message : "This task cannot be started." });
            return;
        }
        console.error("Agent verification start failed", error);
        response.status(500).json({ message: "Unable to start this verification." });
    }
});
app.post("/api/admin/crm/tasks/:taskId/submit", requireAdmin, requireAdminRoles("agent", "legal_team"), async (request, response) => {
    const taskId = Number(request.params.taskId);
    const result = String(request.body.result || "").trim();
    if (!Number.isSafeInteger(taskId) || taskId < 1 || result.length < 3 || result.length > 4000) {
        response.status(400).json({ message: "Enter verification findings between 3 and 4,000 characters." });
        return;
    }
    try {
        const raw = (request.body.checklist ?? {});
        const score = raw.creditScore === null || raw.creditScore === undefined || raw.creditScore === "" ? null : Number(raw.creditScore);
        if (score !== null && (!Number.isInteger(score) || score < 300 || score > 900)) {
            response.status(400).json({ message: "Credit score must be a whole number between 300 and 900." });
            return;
        }
        const checklist = {
            documentsVerified: raw.documentsVerified === true, creditScoreChecked: raw.creditScoreChecked === true, creditScore: score,
            customerContacted: raw.customerContacted === true, contactChannel: raw.contactChannel ? String(raw.contactChannel).slice(0, 20) : null,
        };
        if (checklist.creditScoreChecked && score === null) {
            response.status(400).json({ message: "Enter the credit score you found, or untick 'Credit score checked'." });
            return;
        }
        const updated = await updateMyCrmVerificationTask({ taskId, agentEmail: sessionAdminId(response), action: "submit", result, checklist });
        if (!updated) {
            response.status(404).json({ message: "Assigned verification task not found." });
            return;
        }
        auditAdmin(request, response, "crm.verification.submit", { type: "task", id: String(taskId) });
        if (updated.assignedAdminEmail) {
            void recordPartnerActivity({
                actorEmail: sessionAdminId(response), actorRole: "agent", event: "verification_submitted",
                targetEmail: updated.assignedAdminEmail, details: { customerId: updated.userId },
            });
        }
        response.json({ status: updated.status });
    }
    catch (error) {
        if (crmApplicationConflict(error)) {
            response.status(409).json({ message: error instanceof Error ? error.message : "This task cannot be submitted." });
            return;
        }
        console.error("Agent verification submission failed", error);
        response.status(500).json({ message: "Unable to submit this verification." });
    }
});
app.post("/api/admin/crm/tasks/:taskId/review", requireAdmin, requireAdminRoles("owner", "manager"), async (request, response) => {
    const taskId = Number(request.params.taskId);
    const action = String(request.body.action || "");
    const remark = customerRemarkFrom(request.body.remark);
    if (!Number.isSafeInteger(taskId) || taskId < 1 || !["approve", "return"].includes(action) || remark === undefined) {
        response.status(400).json({ message: "Choose a valid task action and a remark up to 500 characters." });
        return;
    }
    if (action === "return" && !remark) {
        response.status(400).json({ message: "Add an internal correction note before returning the task." });
        return;
    }
    try {
        const result = await reviewCrmVerificationTask({
            taskId, email: sessionAdminId(response), role: sessionAdminRole(response),
            action: action, remark,
        });
        if (!result) {
            response.status(404).json({ message: "Verification task not found or not assigned to you." });
            return;
        }
        if (result.ownerEmail && result.applicationStatus === "verification_completed") {
            void recordPartnerActivity({
                actorEmail: sessionAdminId(response), actorRole: sessionAdminRole(response),
                event: "application_updated", targetEmail: result.ownerEmail,
                details: { customerId: result.userId, status: result.applicationStatus },
            });
        }
        if (result.assignedAdminEmail) {
            void recordPartnerActivity({
                actorEmail: sessionAdminId(response), actorRole: sessionAdminRole(response),
                event: "verification_reviewed", targetEmail: result.assignedAdminEmail,
                details: { customerId: result.userId },
            });
        }
        if (result.agentEmail) {
            void recordPartnerActivity({
                actorEmail: sessionAdminId(response), actorRole: sessionAdminRole(response),
                event: "verification_reviewed", targetEmail: result.agentEmail,
                details: { customerId: result.userId },
            });
        }
        auditAdmin(request, response, `crm.verification.${action}`, { type: "task", id: String(taskId) });
        response.json({ applicationStatus: result.applicationStatus });
    }
    catch (error) {
        if (crmApplicationConflict(error)) {
            response.status(409).json({ message: error instanceof Error ? error.message : "This task cannot be reviewed." });
            return;
        }
        console.error("CRM verification review failed", error);
        response.status(500).json({ message: "Unable to review this verification." });
    }
});
app.get("/api/admin/crm/applications/:userId/documents/:documentId", requireAdmin, requireAdminRoles("owner", "manager"), async (request, response) => {
    const userId = crmApplicationUserId(request);
    const documentId = Number(request.params.documentId);
    if (!userId || !Number.isSafeInteger(documentId) || documentId < 1) {
        response.status(400).json({ message: "Choose a valid application document." });
        return;
    }
    try {
        const document = await getCrmApplicationDocument(userId, documentId, sessionAdminId(response), sessionAdminRole(response));
        if (!document) {
            response.status(404).json({ message: "Application document not found." });
            return;
        }
        const fileName = path.basename(String(document.file_name)).replace(/[^\w .()-]/g, "_").slice(0, 180);
        auditAdmin(request, response, "crm.application.document.download", { type: "customer", id: userId });
        response.type(String(document.mime_type)).attachment(fileName).send(document.content);
    }
    catch (error) {
        console.error("CRM application document download failed", error);
        response.status(500).json({ message: "Unable to download this document." });
    }
});
app.get("/api/admin/crm/export.csv", requireAdmin, requireAdminRoles("owner", "manager"), async (request, response) => {
    try {
        const rows = await getCrmExportRows();
        const header = ["Name", "Email", "Mobile", "Joined", "Stage", "Tags", "Paid payments", "Open tasks"];
        const lines = rows.map((row) => [row.name, row.email, row.mobile, row.created_at, row.stage, row.tags, row.paid_payments, row.open_tasks].map(crmCsvCell).join(","));
        auditAdmin(request, response, "crm.export", { type: "customers", details: { rows: rows.length } });
        response.setHeader("Content-Type", "text/csv; charset=utf-8");
        response.setHeader("Content-Disposition", `attachment; filename="scorenow-crm-${new Date().toISOString().slice(0, 10)}.csv"`);
        response.send([header.join(","), ...lines].join("\r\n"));
    }
    catch (error) {
        console.error("CRM export failed", error);
        response.status(500).json({ message: "Unable to export CRM data." });
    }
});
// Which admin pages partner and agent logins may open. Any admin can read it; only the owner can change it.
app.get("/api/admin/partner-access", requireAdmin, async (_request, response) => {
    response.json({ pages: await enabledPartnerPages().catch(() => []), available: PARTNER_PAGE_IDS });
});
app.put("/api/admin/partner-access", requireAdmin, requireAdminRoles("owner"), async (request, response) => {
    const submitted = Array.isArray(request.body?.pages) ? request.body.pages : null;
    if (!submitted || submitted.some((page) => !PARTNER_PAGE_IDS.includes(page))) {
        response.status(400).json({ message: "Choose pages from the list." });
        return;
    }
    const pages = PARTNER_PAGE_IDS.filter((page) => submitted.includes(page));
    try {
        await saveSiteContent(PARTNER_ACCESS_KEY, pages, sessionAdminId(response) || "unknown");
        auditAdmin(request, response, "partner_access_updated", { type: "site_content", id: PARTNER_ACCESS_KEY, details: { pages } });
        response.json({ pages, available: PARTNER_PAGE_IDS });
    }
    catch (error) {
        console.error("Partner access save failed", error);
        response.status(500).json({ message: "Unable to save partner page access." });
    }
});
app.get("/api/admin/partners", requireAdmin, requireAdminRoles("owner"), async (_request, response) => {
    try {
        response.json({ accounts: await listPartnerAccounts() });
    }
    catch (error) {
        console.error("Partner list failed", error);
        response.status(500).json({ message: "Unable to load partners and agents." });
    }
});
app.get("/api/admin/partners/:email/customers", requireAdmin, requireAdminRoles("owner"), async (request, response) => {
    const email = String(request.params.email).toLowerCase();
    const role = request.query.role;
    if (!/^\S+@\S+\.\S+$/.test(email) || (role !== "partner" && role !== "agent")) {
        response.status(400).json({ message: "Choose a valid partner or agent." });
        return;
    }
    try {
        response.json({ customers: await getPortalCustomers(email, role) });
    }
    catch (error) {
        console.error("Partner customer list failed", error);
        response.status(500).json({ message: "Unable to load assigned customers." });
    }
});
app.put("/api/admin/customers/:id/assignment", requireAdmin, requireAdminRoles("owner"), async (request, response) => {
    const userId = String(request.params.id);
    const ownerEmail = String(request.body.ownerEmail || "").trim().toLowerCase();
    if (!/^[0-9a-f-]{36}$/i.test(userId) || !/^\S+@\S+\.\S+$/.test(ownerEmail)) {
        response.status(400).json({ message: "Choose a valid customer and partner or agent." });
        return;
    }
    const assigned = await assignCustomerToOwner({ userId, ownerEmail, assignedBy: sessionAdminId(response) });
    if (!assigned) {
        response.status(404).json({ message: "Customer or active partner/agent not found." });
        return;
    }
    auditAdmin(request, response, "customer_assigned", { type: "customer", id: userId, details: { owner: ownerEmail } });
    void recordPartnerActivity({
        actorEmail: sessionAdminId(response), actorRole: sessionAdminRole(response),
        event: "customer_assigned", targetEmail: ownerEmail, details: { customerId: userId },
    });
    response.json({ ok: true });
});
app.delete("/api/admin/customers/:id/assignment", requireAdmin, requireAdminRoles("owner"), async (request, response) => {
    const userId = String(request.params.id);
    if (!/^[0-9a-f-]{36}$/i.test(userId)) {
        response.status(400).json({ message: "Choose a valid customer." });
        return;
    }
    const removed = await unassignCustomer(userId);
    if (!removed) {
        response.status(404).json({ message: "This customer is not assigned to a partner or agent." });
        return;
    }
    auditAdmin(request, response, "customer_unassigned", { type: "customer", id: userId });
    void recordPartnerActivity({
        actorEmail: sessionAdminId(response), actorRole: sessionAdminRole(response),
        event: "customer_unassigned", details: { customerId: userId },
    });
    response.json({ ok: true });
});
app.get("/api/admin/commissions", requireAdmin, requireAdminRoles("owner"), async (_request, response) => {
    try {
        response.json({ commissions: await listCommissions() });
    }
    catch (error) {
        console.error("Commission list failed", error);
        response.status(500).json({ message: "Unable to load commissions." });
    }
});
app.post("/api/admin/commissions", requireAdmin, requireAdminRoles("owner"), async (request, response) => {
    const payeeEmail = String(request.body.payeeEmail || "").trim().toLowerCase();
    const amountRupees = Number(request.body.amountRupees);
    const userId = request.body.userId ? String(request.body.userId) : null;
    const note = String(request.body.note || "").trim().slice(0, 300) || null;
    if (!/^\S+@\S+\.\S+$/.test(payeeEmail) || !Number.isFinite(amountRupees) || amountRupees <= 0 || amountRupees > 1000000 ||
        (userId !== null && !/^[0-9a-f-]{36}$/i.test(userId))) {
        response.status(400).json({ message: "Enter a valid partner or agent and an amount between ₹1 and ₹10,00,000." });
        return;
    }
    const commission = await createCommission({
        payeeEmail,
        userId,
        amountPaise: Math.round(amountRupees * 100),
        note,
        createdBy: sessionAdminId(response),
    });
    if (!commission) {
        response.status(404).json({ message: "Active partner or agent not found." });
        return;
    }
    auditAdmin(request, response, "commission_added", { type: "commission", id: commission.id, details: { payee: payeeEmail, amountRupees } });
    void recordPartnerActivity({
        actorEmail: sessionAdminId(response), actorRole: sessionAdminRole(response),
        event: "commission_added", targetEmail: payeeEmail, details: { amountRupees },
    });
    response.status(201).json({ id: commission.id });
});
app.patch("/api/admin/commissions/:id/paid", requireAdmin, requireAdminRoles("owner"), async (request, response) => {
    const id = String(request.params.id);
    if (!/^[0-9a-f-]{36}$/i.test(id)) {
        response.status(400).json({ message: "Choose a valid commission." });
        return;
    }
    const marked = await markCommissionPaid(id);
    if (!marked) {
        response.status(404).json({ message: "Pending commission not found." });
        return;
    }
    auditAdmin(request, response, "commission_paid", { type: "commission", id });
    void recordPartnerActivity({
        actorEmail: sessionAdminId(response), actorRole: sessionAdminRole(response),
        event: "commission_paid", details: { commissionId: id },
    });
    response.json({ ok: true });
});
// Partners and agents see only their own book of customers and their own earnings.
const partnerPortalSnapshot = async (email, role, permissions = null) => {
    const [customers, earnings, commissions, agents] = await Promise.all([
        getPortalCustomers(email, role),
        getPortalEarnings(email),
        listCommissions(email),
        role === "partner" ? listPartnerAgents(email) : Promise.resolve([]),
    ]);
    return {
        role,
        abilities: role === "partner" ? partnerAbilities(permissions) : [],
        customers: customers.map(({ id, full_name, assigned_at, application_status, customer_remark, owner_email }) => ({
            id, full_name, assigned_at, application_status, customer_remark, owner_email,
        })),
        agents,
        earnings,
        commissions,
    };
};
const partnerMonitorSnapshot = async () => {
    const [partners, activity] = await Promise.all([listPartnerAccounts(), listPartnerActivity(undefined, 100)]);
    const customerIds = activity.map((row) => row.details?.customerId).filter((id) => typeof id === "string");
    const names = await listCustomerNames(customerIds);
    const enriched = activity.map((row) => {
        const customerId = row.details?.customerId;
        return typeof customerId === "string" && names.has(customerId)
            ? { ...row, details: { ...row.details, customerName: names.get(customerId) } }
            : row;
    });
    return { partners, activity: enriched };
};
// Customer-list changes that a partner's own view must refresh for. Snapshots are scoped server-side, so this only controls refresh timing.
const PORTAL_REFRESH_EVENTS = new Set([
    "customer_assigned", "customer_unassigned", "report_completed", "application_submitted",
    "application_resubmitted", "application_updated",
]);
// Server-Sent Events over fetch with the Bearer header, so the session token never appears in a URL.
// Sends a snapshot on connect and after relevant changes (debounced). The heartbeat re-checks the session and disconnects revoked or expired ones.
const streamAdminSnapshots = (request, response, buildSnapshot, isRelevant) => {
    response.writeHead(200, {
        "Content-Type": "text/event-stream",
        "Cache-Control": "no-cache, no-transform",
        Connection: "keep-alive",
        "X-Accel-Buffering": "no",
    });
    let closed = false;
    let debounce = null;
    const send = (event, data) => {
        if (!closed)
            response.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
    };
    const push = () => {
        buildSnapshot()
            .then((data) => send("snapshot", data))
            .catch((error) => {
            console.error("Admin live snapshot failed", error);
            send("error", { message: "Live update failed. Refresh to try again." });
        });
    };
    const onActivity = (event) => {
        if (!isRelevant(event))
            return;
        if (debounce)
            clearTimeout(debounce);
        debounce = setTimeout(push, 300);
    };
    const close = () => {
        if (closed)
            return;
        closed = true;
        clearInterval(heartbeat);
        if (debounce)
            clearTimeout(debounce);
        partnerEvents.off(PARTNER_ACTIVITY_CHANNEL, onActivity);
        response.end();
    };
    const heartbeat = setInterval(() => {
        findAdminSession(bearerToken(request))
            .then((admin) => {
            if (!admin) {
                send("expired", {});
                close();
                return;
            }
            if (!closed)
                response.write(": keep-alive\n\n");
        })
            .catch(close);
    }, 25_000);
    partnerEvents.on(PARTNER_ACTIVITY_CHANNEL, onActivity);
    request.on("close", close);
    push();
};
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
// Super Admin: role, module permissions, customer scope and parent partner for any non-primary account.
app.patch("/api/admin/team/:email/access", requireAdmin, requireAdminRoles("owner"), async (request, response) => {
    const email = decodeURIComponent(String(request.params.email)).trim().toLowerCase();
    const role = String(request.body?.role ?? "");
    const rawPermissions = request.body?.permissions;
    const customerScope = request.body?.customerScope === "assigned" ? "assigned" : "all";
    const parentEmail = role === "agent" && request.body?.parentEmail ? String(request.body.parentEmail).trim().toLowerCase() : null;
    if (!EMAIL_PATTERN.test(email) || email === sessionAdminId(response).toLowerCase() || email === await getPrimaryAdminEmail()) {
        response.status(400).json({ message: "Choose another account. You cannot change your own access or the primary Super Admin." });
        return;
    }
    if (!["manager", "support", "analyst", "partner", "agent", "legal_team"].includes(role) || (parentEmail !== null && !EMAIL_PATTERN.test(parentEmail))) {
        response.status(400).json({ message: "Choose a valid role." });
        return;
    }
    const allowed = isStaffRole(role) ? STAFF_ROLE_MODULES[role]
        : role === "partner" ? PARTNER_ABILITIES : [];
    let permissions = role === "legal_team" ? [] : null;
    if (rawPermissions !== null && rawPermissions !== undefined) {
        if (!Array.isArray(rawPermissions) || rawPermissions.some((item) => !allowed.includes(String(item)))) {
            response.status(400).json({ message: "Choose permissions from the list for this role." });
            return;
        }
        permissions = role === "legal_team" ? [] : [...new Set(rawPermissions.map(String))];
    }
    try {
        const before = await getAdminAccount(email);
        if (!before) {
            response.status(404).json({ message: "Account not found." });
            return;
        }
        const updated = await updateAdminAccess(email, { role: role, permissions, customerScope, parentEmail });
        if (!updated) {
            response.status(400).json({ message: "Unable to update access. If assigning an agent to a partner, check the partner email." });
            return;
        }
        auditAdmin(request, response, "admin_access_changed", {
            type: "admin", id: email,
            details: {
                before: { role: before.role, permissions: before.permissions, customerScope: before.customer_scope, parent: before.parent_email },
                after: { role, permissions, customerScope, parent: parentEmail },
            },
        });
        response.json({ email, role, permissions, customerScope, parentEmail });
    }
    catch (error) {
        console.error("Admin access update failed", error);
        response.status(500).json({ message: "Unable to update this account's access." });
    }
});
// Super Admin: allocate customers to individual staff (Admin/Support/Analyst) accounts.
app.get("/api/admin/customers/:id/staff-assignments", requireAdmin, requireAdminRoles("owner"), async (request, response) => {
    const userId = String(request.params.id);
    if (!/^[0-9a-f-]{36}$/i.test(userId)) {
        response.status(400).json({ message: "Choose a valid customer." });
        return;
    }
    response.json({ assignments: await listStaffAssignments(userId) });
});
app.put("/api/admin/customers/:id/staff-assignments", requireAdmin, requireAdminRoles("owner"), async (request, response) => {
    const userId = String(request.params.id);
    const adminEmail = String(request.body?.adminEmail ?? "").trim().toLowerCase();
    if (!/^[0-9a-f-]{36}$/i.test(userId) || !EMAIL_PATTERN.test(adminEmail)) {
        response.status(400).json({ message: "Choose a valid customer and admin." });
        return;
    }
    if (!await assignCustomerToStaff({ userId, adminEmail, assignedBy: sessionAdminId(response) })) {
        response.status(404).json({ message: "Customer or active admin not found, or already assigned." });
        return;
    }
    auditAdmin(request, response, "customer_assigned_to_staff", { type: "customer", id: userId, details: { admin: adminEmail } });
    response.json({ assignments: await listStaffAssignments(userId) });
});
app.delete("/api/admin/customers/:id/staff-assignments/:email", requireAdmin, requireAdminRoles("owner"), async (request, response) => {
    const userId = String(request.params.id);
    const adminEmail = decodeURIComponent(String(request.params.email)).trim().toLowerCase();
    if (!/^[0-9a-f-]{36}$/i.test(userId) || !EMAIL_PATTERN.test(adminEmail)) {
        response.status(400).json({ message: "Choose a valid customer and admin." });
        return;
    }
    if (!await unassignCustomerFromStaff(userId, adminEmail)) {
        response.status(404).json({ message: "This customer is not assigned to that admin." });
        return;
    }
    auditAdmin(request, response, "customer_unassigned_from_staff", { type: "customer", id: userId, details: { admin: adminEmail } });
    response.json({ assignments: await listStaffAssignments(userId) });
});
// Partner abilities are re-read from the verified session on every request.
const requirePartnerAbility = (ability) => (request, response, next) => {
    if (sessionAdminRole(response) !== "partner" || !partnerAbilities(sessionPermissions(response)).includes(ability)) {
        response.status(403).json({ message: "The Super Admin has not authorised your account for this action." });
        return;
    }
    next();
};
app.post("/api/admin/portal/agents", requireAdmin, requireAdminRoles("partner"), requirePartnerAbility("manage_agents"), async (request, response) => {
    const partnerEmail = sessionAdminId(response).toLowerCase();
    const fullName = String(request.body?.fullName ?? "").trim();
    const email = String(request.body?.email ?? "").trim().toLowerCase();
    const password = String(request.body?.password ?? "");
    const pin = String(request.body?.pin ?? "");
    if (fullName.length < 2 || fullName.length > 120 || !EMAIL_PATTERN.test(email) || password.length < 12 || !/^\d{6}$/.test(pin)) {
        response.status(400).json({ message: "Enter the agent's name and email, a password of at least 12 characters, and a 6-digit PIN." });
        return;
    }
    try {
        if (await getAdminAccount(email)) {
            response.status(409).json({ message: "An account with this email already exists." });
            return;
        }
        const invite = await createAdminInvitation({ fullName, email, role: "agent", invitedBy: partnerEmail, parentEmail: partnerEmail });
        await updateAdminCredentials({ email: invite.email, password, pin });
        auditAdmin(request, response, "agent_created_by_partner", { type: "admin", id: email, details: { partner: partnerEmail } });
        void recordPartnerActivity({ actorEmail: partnerEmail, actorRole: "partner", event: "agent_created", targetEmail: email });
        response.status(201).json({ agents: await listPartnerAgents(partnerEmail) });
    }
    catch (error) {
        console.error("Partner agent creation failed", error);
        response.status(409).json({ message: "Unable to create this agent. Check whether the email is already registered." });
    }
});
app.patch("/api/admin/portal/agents/:email/status", requireAdmin, requireAdminRoles("partner"), requirePartnerAbility("manage_agents"), async (request, response) => {
    const partnerEmail = sessionAdminId(response).toLowerCase();
    const agentEmail = decodeURIComponent(String(request.params.email)).trim().toLowerCase();
    const status = request.body?.status;
    if (!EMAIL_PATTERN.test(agentEmail) || !["active", "disabled"].includes(status)) {
        response.status(400).json({ message: "Choose a valid agent and status." });
        return;
    }
    if (!await setPartnerAgentStatus(partnerEmail, agentEmail, status)) {
        response.status(404).json({ message: "Agent not found in your team." });
        return;
    }
    auditAdmin(request, response, status === "disabled" ? "agent_disabled_by_partner" : "agent_enabled_by_partner", { type: "admin", id: agentEmail });
    void recordPartnerActivity({ actorEmail: partnerEmail, actorRole: "partner", event: status === "disabled" ? "account_disabled" : "account_enabled", targetEmail: agentEmail });
    response.json({ agents: await listPartnerAgents(partnerEmail) });
});
app.put("/api/admin/portal/customers/:id/agent", requireAdmin, requireAdminRoles("partner"), requirePartnerAbility("assign_agents"), async (request, response) => {
    const partnerEmail = sessionAdminId(response).toLowerCase();
    const userId = String(request.params.id);
    const agentEmail = request.body?.agentEmail ? String(request.body.agentEmail).trim().toLowerCase() : null;
    if (!/^[0-9a-f-]{36}$/i.test(userId) || (agentEmail !== null && !EMAIL_PATTERN.test(agentEmail))) {
        response.status(400).json({ message: "Choose a valid customer and agent." });
        return;
    }
    if (!await assignPartnerCustomer({ partnerEmail, userId, agentEmail })) {
        response.status(404).json({ message: "Customer or active agent not found in your team." });
        return;
    }
    auditAdmin(request, response, "customer_assigned_by_partner", { type: "customer", id: userId, details: { agent: agentEmail ?? partnerEmail } });
    void recordPartnerActivity({ actorEmail: partnerEmail, actorRole: "partner", event: "customer_assigned", targetEmail: agentEmail ?? partnerEmail, details: { customerId: userId } });
    response.json({ ok: true });
});
// Follow-ups and interaction records: partners see their team's customers, agents only their own.
app.get("/api/admin/portal/interactions", requireAdmin, requireAdminRoles("partner", "agent"), async (request, response) => {
    const customerId = request.query.customerId ? String(request.query.customerId) : null;
    if (customerId && !/^[0-9a-f-]{36}$/i.test(customerId)) {
        response.status(400).json({ message: "Choose a valid customer." });
        return;
    }
    try {
        response.json({ interactions: await listCustomerInteractions(await sessionScopeOwners(response), customerId) });
    }
    catch (error) {
        console.error("Interaction list failed", error);
        response.status(500).json({ message: "Unable to load follow-ups." });
    }
});
app.post("/api/admin/portal/customers/:id/interactions", requireAdmin, requireAdminRoles("partner", "agent"), requireCustomerInScope(), async (request, response) => {
    const channel = String(request.body?.channel ?? "");
    const outcome = String(request.body?.outcome ?? "");
    const note = String(request.body?.note ?? "").trim();
    const nextFollowUp = request.body?.nextFollowUpAt ? new Date(String(request.body.nextFollowUpAt)) : null;
    if (!INTERACTION_CHANNELS.includes(channel) || !INTERACTION_OUTCOMES.includes(outcome) ||
        note.length < 3 || note.length > 2000 || (nextFollowUp !== null && Number.isNaN(nextFollowUp.getTime()))) {
        response.status(400).json({ message: "Choose a channel and outcome, and add a note (3 to 2,000 characters)." });
        return;
    }
    try {
        const interaction = await addCustomerInteraction({
            userId: String(request.params.id), actorEmail: sessionAdminId(response), actorRole: sessionAdminRole(response),
            channel: channel, outcome: outcome,
            note, nextFollowUpAt: nextFollowUp ? nextFollowUp.toISOString() : null,
        });
        auditAdmin(request, response, "customer_interaction_logged", { type: "customer", id: String(request.params.id), details: { channel, outcome } });
        void recordPartnerActivity({ actorEmail: sessionAdminId(response), actorRole: sessionAdminRole(response), event: "follow_up_logged", details: { customerId: String(request.params.id), outcome } });
        response.status(201).json(interaction);
    }
    catch (error) {
        console.error("Interaction save failed", error);
        response.status(500).json({ message: "Unable to save this follow-up." });
    }
});
app.get("/api/admin/portal", requireAdmin, requireAdminRoles("partner", "agent"), async (request, response) => {
    const email = sessionAdminId(response).toLowerCase();
    const role = sessionAdminRole(response);
    try {
        response.json(await partnerPortalSnapshot(email, role, sessionPermissions(response)));
    }
    catch (error) {
        console.error("Partner portal load failed", error);
        response.status(500).json({ message: "Unable to load your portal." });
    }
});
app.get("/api/admin/portal/stream", requireAdmin, requireAdminRoles("partner", "agent"), (request, response) => {
    const email = sessionAdminId(response).toLowerCase();
    const role = sessionAdminRole(response);
    streamAdminSnapshots(request, response, () => partnerPortalSnapshot(email, role, sessionPermissions(response)), (event) => event.actor_email === email || event.target_email === email || PORTAL_REFRESH_EVENTS.has(event.event));
});
// Owner and manager only: all partners and agents with live status and activity.
app.get("/api/admin/partner-monitor", requireAdmin, requireAdminRoles("owner", "manager"), async (_request, response) => {
    try {
        response.json(await partnerMonitorSnapshot());
    }
    catch (error) {
        console.error("Partner monitor load failed", error);
        response.status(500).json({ message: "Unable to load partner monitoring." });
    }
});
app.get("/api/admin/partner-monitor/stream", requireAdmin, requireAdminRoles("owner", "manager"), (request, response) => {
    streamAdminSnapshots(request, response, partnerMonitorSnapshot, () => true);
});
// Partners and agents save their payout details here. The account number is only returned masked.
const maskAccount = (value) => (value ? `${"•".repeat(Math.max(0, value.length - 4))}${value.slice(-4)}` : null);
const payoutProfileResponse = (profile) => ({
    upiId: profile?.upi_id ?? null,
    bankAccountMasked: maskAccount(profile?.bank_account_number ?? null),
    ifsc: profile?.ifsc ?? null,
    hasBank: Boolean(profile?.bank_account_number && profile?.ifsc),
});
app.get("/api/admin/portal/payout-profile", requireAdmin, requireAdminRoles("partner", "agent"), async (_request, response) => {
    try {
        response.json(payoutProfileResponse(await getPayoutProfile(sessionAdminId(response))));
    }
    catch (error) {
        console.error("Payout profile load failed", error);
        response.status(500).json({ message: "Unable to load your payout details." });
    }
});
app.put("/api/admin/portal/payout-profile", requireAdmin, requireAdminRoles("partner", "agent"), async (request, response) => {
    const email = sessionAdminId(response);
    const fullName = String(request.body.fullName || "").trim().slice(0, 120);
    const upiId = String(request.body.upiId || "").trim().toLowerCase() || null;
    const bankAccountNumber = String(request.body.bankAccountNumber || "").replace(/\s/g, "") || null;
    const ifsc = String(request.body.ifsc || "").trim().toUpperCase() || null;
    if (fullName.length < 2) {
        response.status(400).json({ message: "Enter the full name as it appears on your bank account." });
        return;
    }
    if (upiId && !/^[a-z0-9.\-_]{2,256}@[a-z]{2,64}$/.test(upiId)) {
        response.status(400).json({ message: "Enter a valid UPI ID, for example name@bank." });
        return;
    }
    if (bankAccountNumber && !/^\d{6,20}$/.test(bankAccountNumber)) {
        response.status(400).json({ message: "Enter a valid bank account number (6 to 20 digits)." });
        return;
    }
    if (ifsc && !/^[A-Z]{4}0[A-Z0-9]{6}$/.test(ifsc)) {
        response.status(400).json({ message: "Enter a valid IFSC code." });
        return;
    }
    if (Boolean(bankAccountNumber) !== Boolean(ifsc)) {
        response.status(400).json({ message: "Enter both the bank account number and IFSC code, or leave both empty." });
        return;
    }
    if (!upiId && !bankAccountNumber) {
        response.status(400).json({ message: "Add a UPI ID or a bank account to receive payouts." });
        return;
    }
    try {
        await savePayoutProfile({ email, fullName, upiId, bankAccountNumber, ifsc });
        void recordPartnerActivity({ actorEmail: email, actorRole: sessionAdminRole(response), event: "payout_profile_updated" });
        response.json(payoutProfileResponse(await getPayoutProfile(email)));
    }
    catch (error) {
        console.error("Payout profile save failed", error);
        response.status(500).json({ message: "Unable to save your payout details." });
    }
});
app.post("/api/admin/commissions/pay-batch", requireAdmin, requireAdminRoles("owner"), async (request, response) => {
    const payeeEmail = String(request.body.payeeEmail || "").trim().toLowerCase();
    if (!/^\S+@\S+\.\S+$/.test(payeeEmail)) {
        response.status(400).json({ message: "Choose a valid partner or agent." });
        return;
    }
    try {
        const result = await payPendingCommissions(payeeEmail);
        auditAdmin(request, response, "commission_batch_paid", { type: "commission", details: { payee: payeeEmail, payoutId: result.payoutId, amountPaise: result.amountPaise, count: result.count, mode: result.mode } });
        void recordPartnerActivity({
            actorEmail: sessionAdminId(response), actorRole: sessionAdminRole(response),
            event: "commission_batch_paid", targetEmail: payeeEmail, details: { amountRupees: result.amountPaise / 100, count: result.count },
        });
        response.json({ ok: true, ...result });
    }
    catch (error) {
        if (error instanceof PayoutError) {
            response.status(400).json({ message: error.message });
            return;
        }
        console.error("Commission batch payout failed", error);
        response.status(502).json({ message: error instanceof Error ? error.message : "Payout failed. Please try again." });
    }
});
app.post("/api/admin/logout", requireAdmin, async (request, response) => {
    await revokeAdminSession(bearerToken(request));
    auditAdmin(request, response, "logout");
    const role = sessionAdminRole(response);
    if (role === "partner" || role === "agent") {
        void recordPartnerActivity({ actorEmail: sessionAdminId(response), actorRole: role, event: "signed_out" });
    }
    response.json({ ok: true });
});
app.post("/api/admin/reports", requireAdmin, requireAdminRoles("owner", "manager", "agent"), requireBureauAccess, async (request, response) => {
    const bureau = request.body.bureau;
    if (!isBureau(bureau)) {
        response.status(400).json({ message: "Choose a valid credit bureau." });
        return;
    }
    if (request.body.consent !== true) {
        response.status(400).json({ message: "Confirm that the client has consented to this bureau report request." });
        return;
    }
    if (!isBureauAvailable(bureau)) {
        response.status(503).json({ message: `${bureauNames[bureau]} reports are not configured.` });
        return;
    }
    const applicant = {
        fullName: String(request.body.fullName || "").trim(),
        pan: String(request.body.pan || "").trim().toUpperCase(),
        dateOfBirth: String(request.body.dateOfBirth || "").trim(),
        gender: String(request.body.gender || "").trim().toLowerCase() || null,
        addressLine1: String(request.body.addressLine1 || "").trim() || null,
        city: String(request.body.city || "").trim() || null,
        state: String(request.body.state || "").trim() || null,
        pincode: String(request.body.pincode || "").trim() || null,
        email: String(request.body.email || "").trim() || null,
        mobile: String(request.body.mobile || "").replace(/\D/g, ""),
    };
    if (applicant.fullName.length < 2 || !/^[A-Z]{5}[0-9]{4}[A-Z]$/.test(applicant.pan) ||
        !/^\d{4}-\d{2}-\d{2}$/.test(applicant.dateOfBirth) || applicant.mobile.length !== 10) {
        response.status(400).json({ message: "Enter a valid full name, PAN, date of birth, and 10-digit mobile number." });
        return;
    }
    const missing = missingApplicantFields(bureau, applicant);
    if (missing.length) {
        response.status(400).json({ message: `Enter ${missing.join(", ")} to request this report.` });
        return;
    }
    const consentIpAddress = requestIpAddress(request);
    const auditId = await createAdminReportAudit({
        adminId: sessionAdminId(response),
        bureau,
        panLast4: applicant.pan.slice(-4),
        mobileLast4: applicant.mobile.slice(-4),
        consentIpAddress,
        applicant,
    });
    auditAdmin(request, response, "manual_bureau_check", { type: "admin_report", id: String(auditId), details: { bureau, mobileLast4: applicant.mobile.slice(-4), panLast4: applicant.pan.slice(-4) } });
    try {
        const result = await fetchBureauReport(bureau, applicant, consentIpAddress);
        if (!result.ok) {
            await completeAdminReportAudit({ auditId, status: "failed", providerTransactionId: null, creditScore: null, failureReason: result.message, providerResponse: result.raw });
            response.status(502).json({ message: result.message, diagnostics: result.diagnostics });
            return;
        }
        const report = normalizeReport(bureau, result.raw);
        await completeAdminReportAudit({ auditId, status: "completed", providerTransactionId: result.providerTxnId, creditScore: report.score, failureReason: null,
            providerResponse: result.raw, normalizedReport: report });
        const document = await captureBureauDocument(result.raw, bureau, (html) => saveAdminReportDocument(auditId, { pdf: null, html }));
        if (document.pdf || document.html) {
            await saveAdminReportDocument(auditId, document).catch((error) => console.error("Admin report document save failed", error));
        }
        response.json({ auditId: String(auditId), bureau, providerTxnId: result.providerTxnId, report });
    }
    catch (error) {
        const message = error instanceof Error ? error.message : "Unable to fetch this credit report.";
        await completeAdminReportAudit({ auditId, status: "failed", providerTransactionId: null, creditScore: null, failureReason: message });
        console.error("Admin bureau report request failed", error);
        response.status(502).json({ message: "Unable to fetch this credit report." });
    }
});
const sendReportFile = async (response, record, savePdf) => {
    let pdf = record.pdf;
    if (record.bureau === "cibil" && record.pdfSource !== "bureau")
        pdf = null;
    if (!pdf && record.raw) {
        pdf = record.bureau === "cibil"
            ? await downloadReportPdfFromResponse(record.raw, record.bureau)
            : await downloadReportPdf(reportPdfUrl(record.raw), record.bureau);
    }
    if (record.bureau === "cibil" && !pdf) {
        response.status(502).json({ message: "The original CIBIL PDF is unavailable. Please request a new report." });
        return;
    }
    if (!pdf && record.html)
        pdf = await htmlToPdf(record.html);
    if (pdf && pdf !== record.pdf) {
        await savePdf(pdf, record.bureau === "cibil" ? "bureau" : undefined)
            .catch((error) => console.error("Report PDF save failed", error));
    }
    const name = `ScoreNow-${record.bureau}-report-${record.reportDate}`;
    if (!pdf && record.html) {
        response.set({
            "Content-Type": "text/html; charset=utf-8",
            "Content-Disposition": `attachment; filename="${name}.html"`,
            "Cache-Control": "private, no-store",
        }).send(record.html);
        return;
    }
    const generated = !pdf;
    pdf ??= await generateReportPdf({ report: record.report, reportDate: record.reportDate });
    response.set({
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="${generated ? `${name}-scorenow-summary` : name}.pdf"`,
        "X-Report-Source": generated ? "scorenow-summary" : "bureau",
        "Access-Control-Expose-Headers": "X-Report-Source",
        "Cache-Control": "private, no-store",
    }).send(pdf);
};
app.get("/api/admin/reports/:auditId/pdf", requireAdmin, requireAdminRoles("owner", "manager", "agent"), requireBureauAccess, async (request, response) => {
    const auditId = Number(request.params.auditId);
    if (!Number.isSafeInteger(auditId) || auditId < 1) {
        response.status(400).json({ message: "Choose a valid admin report." });
        return;
    }
    try {
        const record = await getAdminReportDocument(auditId);
        if (!record) {
            response.status(404).json({ message: "Completed admin report not found." });
            return;
        }
        await sendReportFile(response, record, (pdf, pdfSource) => saveAdminReportDocument(auditId, { pdf, html: null, pdfSource }));
    }
    catch (error) {
        console.error("Admin report PDF generation failed", error);
        response.status(500).json({ message: "Unable to generate this report PDF." });
    }
});
app.post("/api/admin/reports/:auditId/share", requireAdmin, requireAdminRoles("owner", "manager", "agent"), requireBureauAccess, async (request, response) => {
    const auditId = Number(request.params.auditId);
    if (!Number.isSafeInteger(auditId) || auditId < 1) {
        response.status(400).json({ message: "Choose a valid admin report." });
        return;
    }
    try {
        const result = await shareAdminReportWithCustomer(auditId, sessionAdminId(response));
        auditAdmin(request, response, "bureau_report_shared", { type: "customer", id: result.userId, details: { auditId, loginCreated: result.loginCreated } });
        response.json({
            ...result,
            defaultPassword: result.loginCreated ? DEFAULT_CUSTOMER_PASSWORD : undefined,
            message: result.loginCreated
                ? `Shared. Customer login created for ${result.loginEmail} with password ${DEFAULT_CUSTOMER_PASSWORD}. They must set a new password on first sign-in.`
                : "Shared. The report now appears in the customer's dashboard.",
        });
    }
    catch (error) {
        if (error instanceof CustomerShareError) {
            response.status(409).json({ message: error.message });
            return;
        }
        console.error("Bureau report share failed", error);
        response.status(500).json({ message: "Unable to share this report." });
    }
});
app.post("/api/admin/crm/applications/:userId/share", requireAdmin, requireAdminRoles("owner", "manager", "partner"), async (request, response) => {
    const userId = String(request.params.userId);
    if (!/^[0-9a-f-]{36}$/i.test(userId)) {
        response.status(400).json({ message: "Choose a valid customer." });
        return;
    }
    try {
        const role = sessionAdminRole(response);
        const result = await shareCustomerProgress(userId, sessionAdminId(response), role === "partner" ? sessionAdminId(response) : null);
        auditAdmin(request, response, "customer_progress_shared", { type: "customer", id: userId, details: result });
        response.json({
            ...result,
            message: result.reportsShared
                ? `Progress shared along with ${result.reportsShared} bureau report${result.reportsShared === 1 ? "" : "s"}.`
                : "Progress shared. The customer can now follow it in their dashboard.",
        });
    }
    catch (error) {
        if (error instanceof CustomerShareError) {
            response.status(409).json({ message: error.message });
            return;
        }
        console.error("Customer progress share failed", error);
        response.status(500).json({ message: "Unable to share this customer's progress." });
    }
});
app.get("/api/admin/agent-types", requireAdmin, requireAdminRoles("owner", "manager"), async (_request, response) => {
    try {
        const [types, agents] = await Promise.all([listAgentTypes(), listAgentsWithTypes()]);
        response.json({ types, agents });
    }
    catch (error) {
        console.error("Agent types load failed", error);
        response.status(500).json({ message: "Unable to load agent types." });
    }
});
app.post("/api/admin/agent-types", requireAdmin, requireAdminRoles("owner"), async (request, response) => {
    const label = String(request.body.label || "").trim();
    if (label.length < 2 || label.length > 60) {
        response.status(400).json({ message: "Enter an agent type name of 2–60 characters." });
        return;
    }
    try {
        const key = await createAgentType(label, request.body.canCheckBureau === true);
        auditAdmin(request, response, "agent_type_created", { type: "agent_type", id: key, details: { label } });
        response.status(201).json({ key });
    }
    catch (error) {
        console.error("Agent type create failed", error);
        response.status(500).json({ message: "Unable to add this agent type." });
    }
});
app.patch("/api/admin/agent-types/:key", requireAdmin, requireAdminRoles("owner"), async (request, response) => {
    const label = request.body.label === undefined ? undefined : String(request.body.label).trim();
    if (label !== undefined && (label.length < 2 || label.length > 60)) {
        response.status(400).json({ message: "Enter an agent type name of 2–60 characters." });
        return;
    }
    const canCheckBureau = typeof request.body.canCheckBureau === "boolean" ? request.body.canCheckBureau : undefined;
    if (!(await updateAgentType(String(request.params.key), { label, canCheckBureau }))) {
        response.status(404).json({ message: "Agent type not found." });
        return;
    }
    auditAdmin(request, response, "agent_type_updated", { type: "agent_type", id: String(request.params.key), details: { label, canCheckBureau } });
    response.json({ ok: true });
});
app.delete("/api/admin/agent-types/:key", requireAdmin, requireAdminRoles("owner"), async (request, response) => {
    if (!(await deleteAgentType(String(request.params.key)))) {
        response.status(404).json({ message: "Only custom agent types can be removed." });
        return;
    }
    auditAdmin(request, response, "agent_type_deleted", { type: "agent_type", id: String(request.params.key) });
    response.json({ ok: true });
});
app.patch("/api/admin/agents/:email/type", requireAdmin, requireAdminRoles("owner", "manager"), async (request, response) => {
    const agentType = request.body.agentType ? String(request.body.agentType) : null;
    if (!(await setAgentType(String(request.params.email), agentType))) {
        response.status(404).json({ message: "Agent or agent type not found." });
        return;
    }
    auditAdmin(request, response, "agent_type_assigned", { type: "admin", id: String(request.params.email), details: { agentType } });
    response.json({ ok: true });
});
app.get("/api/admin/customer-reports/:requestId/pdf", requireAdmin, requireAdminRoles("owner", "manager"), async (request, response) => {
    const requestId = String(request.params.requestId);
    if (!/^[0-9a-f-]{36}$/i.test(requestId)) {
        response.status(400).json({ message: "Choose a valid report." });
        return;
    }
    try {
        const record = await getReportPdf(null, requestId);
        if (!record) {
            response.status(404).json({ message: "Completed report not found." });
            return;
        }
        auditAdmin(request, response, "customer_report_download", { type: "customer", id: record.userId, details: { bureau: record.bureau, requestId } });
        await sendReportFile(response, record, (pdf, pdfSource) => saveReportPdf(record.requestId, pdf, pdfSource));
    }
    catch (error) {
        console.error("Admin customer report download failed", error);
        response.status(500).json({ message: "Unable to download this report." });
    }
});
const sendOtpEmail = async (to, code) => {
    const transport = createMailTransport();
    if (!transport)
        return false;
    await transport.sendMail({
        from: process.env.SMTP_FROM || process.env.SMTP_USER || "Scorenow Website <no-reply@scorenow.in>",
        to,
        subject: "Your Scorenow verification code",
        text: `Your Scorenow verification code is ${code}. It expires in 5 minutes.`,
        html: `<div style="font-family:Arial,sans-serif;max-width:480px;margin:auto;color:#081446"><div style="padding:20px;background:#087af5;color:white"><h1 style="margin:0;font-size:20px">Scorenow</h1></div><div style="padding:22px;background:#f7fbff"><p>Your verification code is:</p><p style="font-size:28px;font-weight:800;letter-spacing:6px">${code}</p><p style="color:#65708a;font-size:12px">This code expires in 5 minutes. If you did not request this, you can ignore this email.</p></div></div>`,
    });
    return true;
};
const sendOtpSms = async (mobile, code) => {
    const apiKey = process.env.TWOFACTOR_API_KEY;
    if (!apiKey)
        return false;
    const template = process.env.TWOFACTOR_OTP_TEMPLATE || "Scorenow_Login_Otp";
    try {
        const url = `https://2factor.in/API/V1/${encodeURIComponent(apiKey)}/SMS/91${mobile}/${code}/${encodeURIComponent(template)}`;
        const response = await fetch(url, { signal: AbortSignal.timeout(15000) });
        const result = await response.json().catch(() => null);
        if (response.ok && result?.Status === "Success")
            return true;
        console.error(`2Factor SMS failed for ******${mobile.slice(-4)}: HTTP ${response.status} ${String(result?.Details ?? "").slice(0, 200)}`);
        return false;
    }
    catch (error) {
        console.error("2Factor SMS request failed", error instanceof Error ? error.message : error);
        return false;
    }
};
const smsOtpAttempts = new Map();
const MAX_SMS_OTP_PER_IP = 10;
const SMS_OTP_WINDOW_MS = 60 * 60 * 1000;
const canSendSmsOtp = (ipAddress) => {
    const now = Date.now();
    const attempt = smsOtpAttempts.get(ipAddress);
    if (!attempt || attempt.resetAt <= now) {
        smsOtpAttempts.set(ipAddress, { count: 1, resetAt: now + SMS_OTP_WINDOW_MS });
        return true;
    }
    if (attempt.count >= MAX_SMS_OTP_PER_IP)
        return false;
    attempt.count += 1;
    return true;
};
const otpVerifyAttempts = new Map();
const MAX_OTP_VERIFY_ATTEMPTS = 5;
const OTP_VERIFY_WINDOW_MS = 15 * 60 * 1000;
const canVerifyOtp = (contactKey) => {
    const now = Date.now();
    const attempt = otpVerifyAttempts.get(contactKey);
    if (!attempt || attempt.resetAt <= now) {
        otpVerifyAttempts.set(contactKey, { count: 1, resetAt: now + OTP_VERIFY_WINDOW_MS });
        return true;
    }
    if (attempt.count >= MAX_OTP_VERIFY_ATTEMPTS)
        return false;
    attempt.count += 1;
    return true;
};
app.post("/api/auth/otp/request", async (request, response) => {
    const type = request.body.type === "email" ? "email" : request.body.type === "mobile" ? "mobile" : null;
    const value = String(request.body.value || "").trim();
    if (!type) {
        response.status(400).json({ message: "Specify a mobile or email contact type." });
        return;
    }
    try {
        if (type === "mobile") {
            const mobile = value.replace(/\D/g, "");
            if (mobile.length !== 10) {
                response.status(400).json({ message: "Enter a valid 10-digit mobile number." });
                return;
            }
            if (!process.env.TWOFACTOR_API_KEY) {
                response.status(503).json({ message: "SMS verification is unavailable. Please try again later." });
                return;
            }
            if (!canSendSmsOtp(requestIpAddress(request))) {
                response.status(429).json({ message: "Too many verification codes requested. Try again in an hour." });
                return;
            }
            const { code } = await createOtp({ mobile, purpose: "login" });
            const delivered = await sendOtpSms(mobile, code);
            if (!delivered) {
                response.status(503).json({ message: "SMS verification is unavailable. Please try again later." });
                return;
            }
            response.json({ message: "A verification code was sent to your mobile number." });
            return;
        }
        const email = value.toLowerCase();
        if (!/^\S+@\S+\.\S+$/.test(email)) {
            response.status(400).json({ message: "Enter a valid email address." });
            return;
        }
        const user = await findUserByEmail(email);
        if (!user) {
            response.status(404).json({ message: "No account found with that email. Please sign in with your mobile number first." });
            return;
        }
        const { code } = await createOtp({ mobile: user.mobile, email, purpose: "login" });
        const delivered = await sendOtpEmail(email, code);
        if (!delivered) {
            response.status(503).json({ message: "Email verification is unavailable. Please try again later." });
            return;
        }
        response.json({ message: "A verification code was sent to your email." });
    }
    catch (error) {
        response.status(429).json({ message: error instanceof Error ? error.message : "Unable to send a verification code." });
    }
});
app.post("/api/auth/otp/verify", async (request, response) => {
    const type = request.body.type === "email" ? "email" : request.body.type === "mobile" ? "mobile" : null;
    const value = String(request.body.value || "").trim();
    const code = String(request.body.code || "").trim();
    const fullName = String(request.body.fullName || "").trim();
    const email = String(request.body.email || "").trim().toLowerCase();
    const password = String(request.body.password || "");
    const intent = request.body.intent === "signup" ? "signup" : "login";
    if (!type || !value || !/^\d{6}$/.test(code)) {
        response.status(400).json({ message: "Enter the 6-digit code you received." });
        return;
    }
    if (!canVerifyOtp(`${type}:${value.toLowerCase()}`)) {
        response.status(429).json({ message: "Too many verification attempts. Wait 15 minutes and request a new code." });
        return;
    }
    if (intent === "signup" && (type !== "mobile" || fullName.length < 2 ||
        !/^\S+@\S+\.\S+$/.test(email) || password.length < 8 || password.length > 128)) {
        response.status(400).json({ message: "Sign-up requires your name, a valid email, and a password of 8 to 128 characters." });
        return;
    }
    try {
        if (type === "mobile") {
            const mobile = value.replace(/\D/g, "");
            await verifyOtp({ mobile, code, purpose: "login" });
            const user = await upsertUserByMobile({ mobile, fullName, email: email || undefined });
            if (intent === "signup" && !await setCustomerPassword(user.id, email, password)) {
                response.status(409).json({ message: "That email is already linked to another account, or the account cannot be updated." });
                return;
            }
            response.json({ message: "Verified successfully.", user: await withVerifiedName(user), token: await startSession(request, user.id) });
            return;
        }
        const lookupEmail = value.toLowerCase();
        const user = await findUserByEmail(lookupEmail);
        if (!user) {
            response.status(404).json({ message: "No account found with that email." });
            return;
        }
        await verifyOtp({ mobile: user.mobile, code, purpose: "login" });
        const updatedUser = await markEmailVerified(user.id);
        response.json({ message: "Verified successfully.", user: await withVerifiedName(updatedUser), token: await startSession(request, updatedUser.id) });
    }
    catch (error) {
        response.status(400).json({ message: error instanceof Error ? error.message : "Verification failed." });
    }
});
app.post("/api/auth/firebase-session", async (request, response) => {
    const idToken = String(request.body.idToken || "");
    const fullName = String(request.body.fullName || "").trim();
    const email = String(request.body.email || "").trim().toLowerCase();
    const password = String(request.body.password || "");
    const intent = request.body.intent === "signup" ? "signup" : "login";
    if (!idToken) {
        response.status(400).json({ message: "Missing Firebase ID token." });
        return;
    }
    if (intent === "signup" && (fullName.length < 2 || !/^\S+@\S+\.\S+$/.test(email) ||
        password.length < 8 || password.length > 128)) {
        response.status(400).json({ message: "Sign-up requires your name, a valid email, and a password of 8 to 128 characters." });
        return;
    }
    try {
        const token = await verifyFirebasePhoneToken(idToken);
        const mobile = token.phone_number.replace(/^\+91/, "").replace(/\D/g, "");
        if (mobile.length !== 10)
            throw new Error("Use an Indian mobile number for this account.");
        const user = await upsertUserByMobile({ mobile, fullName, email: email || undefined });
        if (intent === "signup" && !await setCustomerPassword(user.id, email, password)) {
            response.status(409).json({ message: "That email is already linked to another account, or the account cannot be updated." });
            return;
        }
        response.json({ message: "Phone verified successfully.", user: await withVerifiedName(user), token: await startSession(request, user.id) });
    }
    catch (error) {
        console.error("Firebase phone session verification failed", error);
        response.status(503).json({ message: error instanceof Error ? error.message : "Unable to verify your mobile sign-in." });
    }
});
app.post("/api/auth/google-session", async (request, response) => {
    const ipAddress = requestIpAddress(request);
    if (!canAttemptCustomerEmailLogin(ipAddress)) {
        response.status(429).json({ message: "Too many sign-in attempts. Try again in 15 minutes." });
        return;
    }
    const idToken = String(request.body.idToken || "");
    if (!idToken) {
        response.status(400).json({ message: "Missing Google sign-in token." });
        return;
    }
    let token;
    try {
        token = await verifyFirebaseGoogleToken(idToken);
    }
    catch (error) {
        console.error("Firebase Google token verification failed", error);
        response.status(401).json({ message: error instanceof Error ? error.message : "Unable to verify your Google sign-in." });
        return;
    }
    try {
        const user = await findUserByEmail(token.email.trim().toLowerCase());
        if (!user) {
            response.status(404).json({ message: "No Scorenow account is linked to this Google email. Create an account with your mobile number first, then sign in with Google." });
            return;
        }
        const verifiedUser = user.email_verified ? user : await markEmailVerified(user.id);
        customerEmailLoginAttempts.delete(ipAddress);
        response.json({
            message: "Signed in successfully.",
            user: verifiedUser,
            token: await startSession(request, verifiedUser.id),
        });
    }
    catch (error) {
        console.error("Customer Google sign-in failed", error);
        response.status(500).json({ message: "Unable to sign in with Google right now. Please try again." });
    }
});
app.post("/api/auth/logout", async (request, response) => {
    const token = bearerToken(request);
    if (token)
        await revokeSession(token).catch(() => undefined);
    response.json({ message: "Logged out." });
});
// Lets the browser confirm a stored session is still valid (401 once it has expired or been revoked).
app.get("/api/auth/session", requireUser, (_request, response) => {
    response.json({ user: sessionUser(response) });
});
app.post("/api/auth/password/change", requireUser, async (request, response) => {
    const newPassword = String(request.body.newPassword || "");
    const currentPassword = request.body.currentPassword ? String(request.body.currentPassword) : null;
    if (newPassword.length < 8 || newPassword.length > 128 || !/[A-Za-z]/.test(newPassword) || !/\d/.test(newPassword)) {
        response.status(400).json({ message: "Use at least 8 characters with letters and numbers." });
        return;
    }
    if (newPassword === DEFAULT_CUSTOMER_PASSWORD) {
        response.status(400).json({ message: "Choose a password different from the temporary one." });
        return;
    }
    try {
        const result = await changeCustomerPassword(sessionUser(response).id, newPassword, currentPassword);
        if (result === "wrong_password") {
            response.status(401).json({ message: "Your current password is incorrect." });
            return;
        }
        if (result !== "ok") {
            response.status(404).json({ message: "Account not found." });
            return;
        }
        response.json({ message: "Password updated." });
    }
    catch (error) {
        console.error("Customer password change failed", error);
        response.status(500).json({ message: "Unable to update your password." });
    }
});
app.get("/api/shared", requireUser, async (_request, response) => {
    try {
        response.json(await getCustomerSharedItems(sessionUser(response).id));
    }
    catch (error) {
        console.error("Shared items load failed", error);
        response.status(500).json({ message: "Unable to load shared updates." });
    }
});
app.get("/api/shared/reports/:auditId/pdf", requireUser, async (request, response) => {
    const auditId = Number(request.params.auditId);
    if (!Number.isSafeInteger(auditId) || auditId < 1) {
        response.status(400).json({ message: "Choose a valid report." });
        return;
    }
    try {
        const record = await getSharedReportForCustomer(sessionUser(response).id, auditId);
        if (!record) {
            response.status(404).json({ message: "Shared report not found." });
            return;
        }
        await sendReportFile(response, record, (pdf, pdfSource) => saveAdminReportDocument(auditId, { pdf, html: null, pdfSource }));
    }
    catch (error) {
        console.error("Shared report download failed", error);
        response.status(500).json({ message: "Unable to download this report." });
    }
});
app.get("/api/dashboard", requireUser, async (_request, response) => {
    try {
        response.json(await getDashboardStatus(sessionUser(response).id));
    }
    catch (error) {
        console.error("Dashboard status lookup failed", error);
        response.status(500).json({ message: "Unable to load your credit dashboard." });
    }
});
app.post("/api/profile", requireUser, async (request, response) => {
    const user = sessionUser(response);
    const nameAsPerPan = String(request.body.nameAsPerPan || "").trim();
    const pan = String(request.body.pan || "").trim();
    const dateOfBirth = String(request.body.dateOfBirth || "").trim();
    const gender = String(request.body.gender || "").trim().toLowerCase();
    const addressLine1 = String(request.body.addressLine1 || "").trim();
    const city = String(request.body.city || "").trim();
    const state = String(request.body.state || "").trim();
    const pincode = String(request.body.pincode || "").trim();
    const email = String(request.body.email || "").trim().toLowerCase();
    const panPattern = /^[A-Z]{5}[0-9]{4}[A-Z]$/i;
    if (nameAsPerPan.length < 2 || !panPattern.test(pan) || !/^\d{4}-\d{2}-\d{2}$/.test(dateOfBirth)) {
        response.status(400).json({ message: "Enter a valid PAN, name, and date of birth." });
        return;
    }
    if (!addressLine1 || !city || !stateCodes[state] || !/^\d{6}$/.test(pincode) || !["male", "female", "other"].includes(gender)) {
        response.status(400).json({ message: "Enter your gender, address, city, state, and 6-digit PIN code." });
        return;
    }
    if (!user.email && !/^\S+@\S+\.\S+$/.test(email)) {
        response.status(400).json({ message: "Enter a valid email address." });
        return;
    }
    try {
        if (!user.email)
            await setUserEmailIfMissing(user.id, email);
        const profile = await saveKycProfile({ userId: user.id, nameAsPerPan, pan, dateOfBirth, gender, addressLine1, city, state, pincode });
        response.status(201).json({ message: "Profile saved. You can now get your credit report.", profile });
    }
    catch (error) {
        console.error("KYC profile save failed", error);
        const message = error instanceof Error && error.message.includes("email") ? error.message : "We could not save those details. Please check them and try again.";
        response.status(400).json({ message });
    }
});
app.get("/api/reports/options", async (_request, response) => {
    try {
        response.json({
            price: await currentReportPrice(),
            paymentsEnabled: isSimulatedPayments() || isRazorpayConfigured(),
            paymentsMode: isSimulatedPayments() ? "simulated" : "razorpay",
            demoMode: isReportsDemoMode(),
            bureaus: BUREAUS.map((id) => ({ id, name: bureauNames[id], available: isBureauAvailable(id) })),
        });
    }
    catch (error) {
        console.error("Report options lookup failed", error);
        response.status(500).json({ message: "Unable to load report options." });
    }
});
const runReportFetch = async (userId, requestId, bureau, consentIpAddress) => {
    const applicant = await getApplicant(userId);
    if (!applicant) {
        await failReportRequest(requestId, "Complete your profile before fetching a report.");
        return null;
    }
    const result = await fetchBureauReport(bureau, applicant, consentIpAddress);
    if (!result.ok) {
        await failReportRequest(requestId, result.message, result.raw);
        return result.diagnostics;
    }
    const report = normalizeReport(bureau, result.raw);
    console.log(`Report normalized for ${bureau}:`, {
        score: report.score,
        accountsCount: report.accounts.length,
        enquiriesCount: report.enquiries.length,
        scoreFactorsCount: report.scoreFactors?.length ?? 0,
    });
    await completeReportRequest({
        userId,
        requestId,
        bureau,
        providerTxnId: result.providerTxnId,
        band: scoreBand(report.score),
        reportUrl: result.reportUrl,
        report,
        raw: result.raw,
    });
    const document = await captureBureauDocument(result.raw, bureau, (html) => saveReportDocument(requestId, { pdf: null, html }));
    if (document.pdf || document.html) {
        await saveReportDocument(requestId, document).catch((error) => console.error("Report document save failed", error));
    }
    else {
        console.warn(`No downloadable document captured for ${bureau} report ${requestId}`);
    }
    return result.diagnostics;
};
app.get("/api/reports/:requestId/pdf", requireUser, async (request, response) => {
    try {
        const record = await getReportPdf(sessionUser(response).id, String(request.params.requestId));
        if (!record) {
            response.status(404).json({ message: "Report not found." });
            return;
        }
        await sendReportFile(response, record, (pdf, pdfSource) => saveReportPdf(record.requestId, pdf, pdfSource));
    }
    catch (error) {
        console.error("Report PDF lookup failed", error);
        response.status(500).json({ message: "Unable to download the PDF right now." });
    }
});
app.get("/api/reports/:requestId", requireUser, async (request, response) => {
    try {
        const detail = await getReportDetail(sessionUser(response).id, String(request.params.requestId));
        if (!detail) {
            response.status(404).json({ message: "Report not found." });
            return;
        }
        // Debug: Log account/enquiry counts
        console.log(`Report detail for ${request.params.requestId}:`, {
            bureau: detail.bureau,
            accountsCount: detail.accounts?.length ?? 0,
            enquiriesCount: detail.enquiries?.length ?? 0,
            firstAccountKeys: detail.accounts?.[0] ? Object.keys(detail.accounts[0]) : [],
        });
        response.json(detail);
    }
    catch (error) {
        console.error("Report detail lookup failed", error);
        response.status(500).json({ message: "Unable to load this report." });
    }
});
app.post("/api/reports/demo", requireUser, async (request, response) => {
    const bureau = request.body.bureau;
    if (!isReportsDemoMode() || !isBureau(bureau)) {
        response.status(404).json({ message: "Demo reports are not available." });
        return;
    }
    try {
        const userId = sessionUser(response).id;
        const requestId = await createDemoReportRequest(userId, bureau);
        const raw = demoReportResponses[bureau];
        const report = normalizeReport(bureau, raw);
        await completeReportRequest({ userId, requestId, bureau, providerTxnId: null, band: scoreBand(report.score), reportUrl: null, report, raw });
        response.json(await getDashboardStatus(userId));
    }
    catch (error) {
        console.error("Demo report creation failed", error);
        response.status(500).json({ message: "Unable to create a demo report." });
    }
});
app.post("/api/reports/order", requireUser, async (request, response) => {
    const user = sessionUser(response);
    const bureau = request.body.bureau;
    if (!isBureau(bureau)) {
        response.status(400).json({ message: "Choose a valid credit bureau (CIBIL, Equifax, Experian, or CRIF)." });
        return;
    }
    if (!isBureauAvailable(bureau)) {
        response.status(503).json({ message: `${bureauNames[bureau]} reports are not available yet.` });
        return;
    }
    if (!isSimulatedPayments() && !isRazorpayConfigured()) {
        response.status(503).json({ message: "Online payments are not configured yet. Please try again later." });
        return;
    }
    try {
        const applicant = await getApplicant(user.id);
        if (!applicant) {
            response.status(400).json({ message: "Complete your profile before buying a report." });
            return;
        }
        const missing = missingApplicantFields(bureau, applicant);
        if (missing.length) {
            response.status(400).json({ message: `Add your ${missing.join(", ")} to your profile to get a ${bureauNames[bureau]} report.` });
            return;
        }
        const simulated = isSimulatedPayments();
        const reportPrice = await currentReportPrice();
        const order = simulated
            ? { id: simulatedId("order"), amount: reportPrice * 100, currency: "INR" }
            : await createRazorpayOrder({
                amountPaise: reportPrice * 100,
                receipt: `rpt_${bureau}_${Date.now()}`,
                notes: { userId: user.id, bureau },
            });
        await createReportPayment({
            userId: user.id, bureau, orderId: order.id, amount: reportPrice, gstAmount: gstIncluded(reportPrice),
            gateway: simulated ? "simulated" : "razorpay",
        });
        response.status(201).json({
            simulated,
            orderId: order.id,
            amount: order.amount,
            currency: order.currency,
            keyId: simulated ? undefined : process.env.RAZORPAY_KEY_ID,
            bureau,
            bureauName: bureauNames[bureau],
            prefill: { name: user.full_name, email: user.email ?? undefined, contact: `+91${user.mobile}` },
        });
    }
    catch (error) {
        console.error("Report order creation failed", error);
        response.status(502).json({ message: "Unable to start the payment. Please try again." });
    }
});
app.post("/api/reports/verify", requireUser, async (request, response) => {
    const user = sessionUser(response);
    const orderId = String(request.body.orderId || "");
    let paymentId = String(request.body.paymentId || "");
    const signature = String(request.body.signature || "");
    const payment = orderId ? await findReportPayment(user.id, orderId) : null;
    if (!payment || !isBureau(payment.report_bureau)) {
        response.status(404).json({ message: "We could not find that payment." });
        return;
    }
    if (payment.gateway === "simulated") {
        if (!isSimulatedPayments()) {
            await markPaymentFailed(payment.id, "Simulated payment order was rejected.");
            response.status(400).json({ message: "Simulated payments are no longer accepted. Please pay again." });
            return;
        }
        paymentId = simulatedId("pay");
    }
    else if (!paymentId || !signature || !isValidPaymentSignature(orderId, paymentId, signature)) {
        await markPaymentFailed(payment.id, "Payment signature verification failed.");
        response.status(400).json({ message: "Payment verification failed. If money was deducted, it will be refunded by Razorpay." });
        return;
    }
    try {
        const bureau = payment.report_bureau;
        const requestId = await markPaymentPaidAndCreateRequest({ userId: user.id, paymentDbId: payment.id, gatewayPaymentId: paymentId, bureau });
        if (requestId)
            fireWebhooks("payment.completed", { paymentId: payment.id, kind: "report" });
        if (!requestId) {
            response.status(409).json({ message: "This payment was already processed." });
            return;
        }
        const providerDiagnostics = await runReportFetch(user.id, requestId, bureau, requestIpAddress(request));
        response.json({ ...(await getDashboardStatus(user.id)), providerDiagnostics });
    }
    catch (error) {
        console.error("Report payment verification failed", error);
        response.status(500).json({ message: "Payment received, but we could not fetch the report yet. Use Retry on your dashboard." });
    }
});
app.get("/api/subscription", requireUser, async (_request, response) => {
    try {
        response.json({
            plans: await currentSubscriptionPlans(),
            paymentsEnabled: isSimulatedPayments() || isRazorpayConfigured(),
            paymentsMode: isSimulatedPayments() ? "simulated" : "razorpay",
            ...(await getUserSubscriptions(sessionUser(response).id)),
        });
    }
    catch (error) {
        console.error("Subscription lookup failed", error);
        response.status(500).json({ message: "Unable to load your subscription." });
    }
});
app.post("/api/subscription/order", requireUser, async (request, response) => {
    const user = sessionUser(response);
    const plan = (await currentSubscriptionPlans()).find((item) => item.id === request.body.planId) ?? null;
    if (!plan) {
        response.status(400).json({ message: "Choose a valid plan." });
        return;
    }
    if (!isSimulatedPayments() && !isRazorpayConfigured()) {
        response.status(503).json({ message: "Online payments are not configured yet. Please try again later." });
        return;
    }
    try {
        const simulated = isSimulatedPayments();
        const order = simulated
            ? { id: simulatedId("order"), amount: plan.price * 100, currency: "INR" }
            : await createRazorpayOrder({ amountPaise: plan.price * 100, receipt: `sub_${plan.id}_${Date.now()}`, notes: { userId: user.id, planId: plan.id } });
        await createSubscriptionPayment({
            userId: user.id, planId: plan.id, orderId: order.id, amount: plan.price, gstAmount: gstIncluded(plan.price),
            gateway: simulated ? "simulated" : "razorpay",
        });
        response.status(201).json({
            simulated,
            orderId: order.id,
            amount: order.amount,
            currency: order.currency,
            keyId: simulated ? undefined : process.env.RAZORPAY_KEY_ID,
            planId: plan.id,
            planName: plan.name,
            prefill: { name: user.full_name, email: user.email ?? undefined, contact: `+91${user.mobile}` },
        });
    }
    catch (error) {
        console.error("Subscription order creation failed", error);
        response.status(502).json({ message: "Unable to start the payment. Please try again." });
    }
});
app.post("/api/subscription/verify", requireUser, async (request, response) => {
    const user = sessionUser(response);
    const orderId = String(request.body.orderId || "");
    let paymentId = String(request.body.paymentId || "");
    const signature = String(request.body.signature || "");
    const payment = orderId ? await findSubscriptionPayment(user.id, orderId) : null;
    const plan = payment?.plan_id ? (await currentSubscriptionPlans()).find((item) => item.id === payment.plan_id) ?? null : null;
    if (!payment || !plan) {
        response.status(404).json({ message: "We could not find that payment." });
        return;
    }
    if (payment.gateway === "simulated") {
        if (!isSimulatedPayments()) {
            await markPaymentFailed(payment.id, "Simulated payment order was rejected.");
            response.status(400).json({ message: "Simulated payments are no longer accepted. Please pay again." });
            return;
        }
        paymentId = simulatedId("pay");
    }
    else if (!paymentId || !signature || !isValidPaymentSignature(orderId, paymentId, signature)) {
        await markPaymentFailed(payment.id, "Payment signature verification failed.");
        response.status(400).json({ message: "Payment verification failed. If money was deducted, it will be refunded by Razorpay." });
        return;
    }
    try {
        // Activate at the price recorded when the order was placed, so later catalogue edits never change what the customer paid for.
        const paidAmount = Math.round((Number(payment.amount) + Number(payment.gst_amount)) * 100) / 100;
        await activateSubscription({ userId: user.id, paymentDbId: payment.id, gatewayPaymentId: paymentId, plan: { ...plan, price: paidAmount } });
        fireWebhooks("payment.completed", { paymentId: payment.id, kind: "subscription" });
        response.json({ plans: await currentSubscriptionPlans(), ...(await getUserSubscriptions(user.id)) });
    }
    catch (error) {
        console.error("Subscription activation failed", error);
        response.status(500).json({ message: "Payment received, but we could not activate the plan. Please contact support." });
    }
});
app.post("/api/reports/fail", requireUser, async (request, response) => {
    const user = sessionUser(response);
    const orderId = String(request.body.orderId || "").trim();
    if (!orderId || orderId.length > 200) {
        response.status(400).json({ message: "A valid payment order is required." });
        return;
    }
    const payment = await findReportPayment(user.id, orderId);
    if (!payment) {
        response.status(404).json({ message: "We could not find that payment." });
        return;
    }
    try {
        await recordPaymentFailure(payment.id);
    }
    catch (error) {
        console.error("Payment failure history update failed", error);
        response.status(500).json({ message: "Unable to update payment history." });
        return;
    }
    response.json({ ok: true });
});
// Lets a paying user retry a failed bureau fetch without paying again.
app.post("/api/reports/:requestId/retry", requireUser, async (request, response) => {
    const user = sessionUser(response);
    const reportRequest = await findReportRequest(user.id, String(request.params.requestId));
    if (!reportRequest || reportRequest.status !== "failed") {
        response.status(400).json({ message: "This report cannot be retried." });
        return;
    }
    try {
        await markReportProcessing(reportRequest.id);
        const providerDiagnostics = await runReportFetch(user.id, reportRequest.id, reportRequest.bureau, requestIpAddress(request));
        response.json({ ...(await getDashboardStatus(user.id)), providerDiagnostics });
    }
    catch (error) {
        console.error("Report retry failed", error);
        response.status(500).json({ message: "Unable to fetch the report right now. Please try again." });
    }
});
const isCreditScorePinValid = (value) => String(value || "") === (process.env.CIBIL_PAGE_PIN || "00998877");
app.post("/api/cibil-report/access", (request, response) => {
    if (!isCreditScorePinValid(request.body.pin)) {
        response.status(401).json({ message: "That PIN is not correct." });
        return;
    }
    response.json({ access: true });
});
app.post("/api/cibil-report", async (request, response) => {
    if (!isCreditScorePinValid(request.body.pin)) {
        response.status(401).json({ message: "Your page access has expired. Enter the PIN again." });
        return;
    }
    const token = process.env.CIBIL_API_TOKEN;
    if (!token && !isPayprimeV1()) {
        response.status(503).json({ message: "CIBIL API is not configured. Set PAYPRIME_CLIENT_ID/PAYPRIME_CLIENT_SECRET or CIBIL_API_TOKEN on the backend." });
        return;
    }
    const firstName = String(request.body.first_name || "").trim();
    const lastName = String(request.body.last_name || "").trim();
    const idNumber = String(request.body.id_number || "").trim().toUpperCase();
    const streetAddress = String(request.body.street_address || "").trim();
    const city = String(request.body.city || "").trim();
    const postalCode = String(request.body.postal_code || "").trim();
    const region = String(request.body.region || "").trim();
    const email = String(request.body.email || "").trim();
    const phone = String(request.body.phone || "").replace(/\D/g, "");
    const dob = String(request.body.dob || "").trim();
    const gender = String(request.body.gender || "").trim();
    if (firstName.length < 2 || lastName.length < 1 || !/^[A-Z]{5}[0-9]{4}[A-Z]$/.test(idNumber)
        || !streetAddress || !city || !/^\d{6}$/.test(postalCode) || !/^\d+$/.test(region)
        || !/^\S+@\S+\.\S+$/.test(email) || !/^\d{10}$/.test(phone)
        || !/^\d{4}-\d{2}-\d{2}$/.test(dob) || !["Male", "Female"].includes(gender)
        || request.body.user_consent_data_share !== true) {
        response.status(400).json({ message: "Complete every required field with valid details and accept the data-sharing consent." });
        return;
    }
    try {
        const { httpStatus, body } = await callPayprime("cibil", {
            token,
            first_name: firstName,
            last_name: lastName,
            id_type: "TaxId",
            id_number: idNumber,
            street_address: streetAddress,
            city,
            postal_code: Number(postalCode),
            region,
            address_type: 1,
            email,
            phone: Number(phone),
            dob,
            gender,
            legal_copy_status: "Accept",
            user_consent_data_share: true,
        }, 60000);
        const reportData = body?.data?.data;
        // The page links to data.data.htmlUrl; v1 only returns a PDF link, so expose that instead.
        if (reportData && !reportData.htmlUrl && typeof reportData.pdf_report_url === "string")
            reportData.htmlUrl = reportData.pdf_report_url;
        const result = body && "payprime_v1" in body ? { ...body, payprime_v1: undefined } : body;
        response.status(httpStatus).json(result ?? { message: "The CIBIL provider returned an unreadable response." });
    }
    catch (error) {
        console.error("CIBIL report request failed", error);
        response.status(502).json({ message: "Unable to reach the CIBIL report provider. Please try again." });
    }
});
// Bureau reports are fetched only after a verified Razorpay payment, through /api/reports/order and /api/reports/verify.
app.post("/api/equifax-report", requireUser, (_request, response) => {
    response.status(410).json({ message: "Please buy the report first. Bureau reports are fetched only after payment." });
});
// Bureau reports are fetched only after a verified Razorpay payment, through /api/reports/order and /api/reports/verify.
app.post("/api/crif-report", requireUser, (_request, response) => {
    response.status(410).json({ message: "Please buy the report first. Bureau reports are fetched only after payment." });
});
app.post("/api/inquiries", requireUser, async (request, response) => {
    const user = sessionUser(response);
    const fullName = String(request.body.fullName || "").trim();
    const mobile = String(request.body.mobile || "").replace(/\D/g, "");
    const concern = String(request.body.concern || "").trim();
    const scoreRange = String(request.body.scoreRange || "").trim();
    if (fullName.length < 2 || fullName.length > 120) {
        response.status(400).json({ message: "Enter your name to request a callback." });
        return;
    }
    if (mobile.length !== 10) {
        response.status(400).json({ message: "Enter a valid 10-digit mobile number." });
        return;
    }
    if (!concern || concern.length > 300 || !scoreRange || scoreRange.length > 100) {
        response.status(400).json({ message: "Please complete the inquiry before requesting a callback." });
        return;
    }
    try {
        await saveWebsiteInquiry({ userId: user.id, fullName, mobile, concern, scoreRange });
        // Track the callback for staff and in the customer's "My requests"; the inquiry itself is already saved.
        await createCallbackRequest(user.id, { concern, scoreRange, mobile })
            .then(() => fireWebhooks("request.created", { kind: "callback" }))
            .catch((error) => console.error("Callback request tracking failed", error));
        response.status(201).json({ message: "Your callback request was saved." });
    }
    catch (error) {
        console.error("Website inquiry database save failed", error);
        response.status(503).json({ message: "We could not save your callback request. Please contact us on WhatsApp instead." });
    }
});
// Neha routes are shared by customers (customer session) and the admin console (admin session).
const resolveNehaActor = async (request) => {
    const token = bearerToken(request);
    if (!token)
        return null;
    const user = await findSessionUser(token).catch(() => null);
    if (user)
        return { kind: "customer", user };
    const admin = await findAdminSession(token).catch(() => null);
    return admin ? { kind: "staff", adminId: admin.admin_id, role: admin.role } : null;
};
// Owners, managers and support see every conversation; agents and partners only those assigned to them.
const NEHA_INBOX_ROLES = ["owner", "manager", "support"];
const NEHA_STAFF_ROLES = [...NEHA_INBOX_ROLES, "agent", "partner"];
const nehaStaffCanAccess = (actor, conversation) => NEHA_INBOX_ROLES.includes(actor.role) || conversation.assigned_to_id === actor.adminId;
const requireNehaActor = async (request, response, next) => {
    const actor = await resolveNehaActor(request);
    if (!actor) {
        response.status(401).json({ message: "Please log in or sign up to continue." });
        return;
    }
    if (actor.kind === "staff" && !NEHA_STAFF_ROLES.includes(actor.role)) {
        response.status(403).json({ message: "Your account does not have access to Neha Assistant." });
        return;
    }
    response.locals.nehaActor = actor;
    next();
};
const nehaActor = (response) => response.locals.nehaActor;
app.post("/api/neha/start-conversation", requireUser, async (request, response) => {
    const user = sessionUser(response);
    try {
        const conversation = await createNehaConversation(user.id);
        if (!conversation) {
            response.status(500).json({ message: "Could not start conversation." });
            return;
        }
        response.status(201).json({ conversation });
    }
    catch (error) {
        console.error("Neha conversation creation failed", error);
        response.status(503).json({ message: "Could not start a conversation right now." });
    }
});
app.get("/api/neha/conversations", requireNehaActor, async (_request, response) => {
    const actor = nehaActor(response);
    try {
        const conversations = actor.kind === "customer"
            ? await listNehaConversations(actor.user.id, "customer")
            : NEHA_INBOX_ROLES.includes(actor.role)
                ? await listAllNehaConversations()
                : await listNehaConversations(actor.adminId, actor.role === "partner" ? "partner" : "admin");
        response.json({ conversations });
    }
    catch (error) {
        console.error("Neha conversations list failed", error);
        response.status(503).json({ message: "Could not load conversations." });
    }
});
app.get("/api/neha/messages/:conversationId", requireNehaActor, async (request, response) => {
    const actor = nehaActor(response);
    const conversationId = String(request.params.conversationId);
    if (!/^[0-9a-f-]{36}$/i.test(conversationId)) {
        response.status(404).json({ message: "Conversation not found." });
        return;
    }
    try {
        const conversation = await getNehaConversation(conversationId);
        if (!conversation) {
            response.status(404).json({ message: "Conversation not found." });
            return;
        }
        const hasAccess = actor.kind === "customer"
            ? conversation.customer_id === actor.user.id
            : nehaStaffCanAccess(actor, conversation);
        if (!hasAccess) {
            response.status(403).json({ message: "Access denied." });
            return;
        }
        const messages = await getNehaMessages(conversationId);
        response.json({ conversation, messages });
    }
    catch (error) {
        console.error("Neha messages fetch failed", error);
        response.status(503).json({ message: "Could not load messages." });
    }
});
app.post("/api/neha/send-message", requireNehaActor, async (request, response) => {
    const actor = nehaActor(response);
    const conversationId = String(request.body.conversationId || "").trim();
    const message = String(request.body.message || "").trim();
    if (!/^[0-9a-f-]{36}$/i.test(conversationId) || !message || message.length > 5000) {
        response.status(400).json({ message: "Invalid message." });
        return;
    }
    try {
        const conversation = await getNehaConversation(conversationId);
        if (!conversation) {
            response.status(404).json({ message: "Conversation not found." });
            return;
        }
        const hasAccess = actor.kind === "customer"
            ? conversation.customer_id === actor.user.id
            : nehaStaffCanAccess(actor, conversation);
        if (!hasAccess) {
            response.status(403).json({ message: "Access denied." });
            return;
        }
        // neha_messages.sender_id is a customer UUID, so staff messages carry their login ID in sender_name instead.
        const saved = actor.kind === "customer"
            ? await saveNehaMessage(conversationId, actor.user.id, "customer", actor.user.full_name || "Customer", message)
            : await saveNehaMessage(conversationId, null, actor.role === "partner" ? "partner" : "admin", actor.adminId, message);
        // Emit real-time event
        partnerEvents.emit(NEHA_MESSAGE_CHANNEL, { conversationId, message: saved });
        response.status(201).json({ message: saved });
    }
    catch (error) {
        console.error("Neha message send failed", error);
        response.status(503).json({ message: "Could not send message." });
    }
});
app.post("/api/neha/agent-status", requireAdmin, async (request, response) => {
    const adminId = sessionAdminId(response);
    const adminRole = sessionAdminRole(response);
    const status = request.body.status || 'online';
    if (!['online', 'away', 'offline'].includes(status)) {
        response.status(400).json({ message: "Invalid status." });
        return;
    }
    try {
        // Convert admin role to agent role (owner/manager/support/analyst -> admin)
        const agentRole = (adminRole === 'partner' || adminRole === 'agent') ? adminRole : 'admin';
        const agentStatus = await updateAgentStatus(adminId, adminId, agentRole, status);
        partnerEvents.emit(AGENT_STATUS_CHANNEL, { agentId: adminId, status });
        response.json({ agentStatus });
    }
    catch (error) {
        console.error("Agent status update failed", error);
        response.status(503).json({ message: "Could not update status." });
    }
});
app.get("/api/neha/agents", async (_request, response) => {
    try {
        const agents = await getAvailableAgents();
        response.json({ agents });
    }
    catch (error) {
        console.error("Available agents fetch failed", error);
        response.status(503).json({ message: "Could not load agents." });
    }
});
app.get("/api/neha/stream/:conversationId", requireUser, async (request, response) => {
    const user = sessionUser(response);
    const conversationId = String(request.params.conversationId);
    const conversation = /^[0-9a-f-]{36}$/i.test(conversationId)
        ? await getNehaConversation(conversationId).catch(() => null)
        : null;
    if (!conversation || conversation.customer_id !== user.id) {
        response.status(404).json({ message: "Conversation not found." });
        return;
    }
    // Set SSE headers
    response.setHeader("Content-Type", "text/event-stream");
    response.setHeader("Cache-Control", "no-cache");
    response.setHeader("Connection", "keep-alive");
    const onNewMessage = (event) => {
        if (event.conversationId === conversationId) {
            response.write(`data: ${JSON.stringify(event.message)}\n\n`);
        }
    };
    const onAgentStatus = (event) => {
        response.write(`data: ${JSON.stringify({ type: "agent-status", agentId: event.agentId, status: event.status })}\n\n`);
    };
    partnerEvents.on(NEHA_MESSAGE_CHANNEL, onNewMessage);
    partnerEvents.on(AGENT_STATUS_CHANNEL, onAgentStatus);
    request.on("close", () => {
        partnerEvents.off(NEHA_MESSAGE_CHANNEL, onNewMessage);
        partnerEvents.off(AGENT_STATUS_CHANNEL, onAgentStatus);
    });
});
app.post("/api/assessments", requireUser, upload.single("report"), async (request, response) => {
    const assessmentType = request.body.assessmentType === "business" ? "business" : "individual";
    const user = sessionUser(response);
    const requiredFields = assessmentType === "business"
        ? ["businessName", "fullName", "mobile", "email", "businessType"]
        : ["fullName", "mobile", "email", "city", "goal"];
    const missingField = requiredFields.find((field) => !String(request.body[field] || "").trim());
    if (missingField) {
        response.status(400).json({ message: `${fieldLabels[missingField]} is required.` });
        return;
    }
    const mobile = String(request.body.mobile).replace(/\D/g, "");
    const email = String(request.body.email).trim();
    if (mobile.length !== 10 || !/^\S+@\S+\.\S+$/.test(email)) {
        response.status(400).json({ message: "Enter a valid email address and 10-digit mobile number." });
        return;
    }
    const fields = assessmentType === "business"
        ? ["businessName", "fullName", "mobile", "email", "businessType", "cmr", "funding"]
        : ["fullName", "mobile", "email", "city", "score", "goal"];
    const formData = Object.fromEntries(fields.map((field) => [
        field,
        String(request.body[field] || "").trim(),
    ]));
    const rows = fields.map((field) => ({
        label: fieldLabels[field],
        value: formData[field] || "Not provided",
    }));
    const title = assessmentType === "business" ? "Business CMR Assessment" : "Personal Credit Assessment";
    const subjectName = assessmentType === "business" ? formData.businessName : formData.fullName;
    const text = [`New ${title}`, "", ...rows.map(({ label, value }) => `${label}: ${value}`), "", `Report attached: ${request.file ? "Yes" : "No"}`].join("\n");
    const htmlRows = rows.map(({ label, value }) => `<tr><td style="padding:10px 12px;color:#65708a;border-bottom:1px solid #e5edf6">${escapeHtml(label)}</td><td style="padding:10px 12px;color:#081446;font-weight:700;border-bottom:1px solid #e5edf6">${escapeHtml(value)}</td></tr>`).join("");
    try {
        await saveAssessment({
            userId: user.id,
            assessmentType,
            fields: formData,
            report: request.file,
        });
    }
    catch (error) {
        console.error("Assessment database save failed", error);
        response.status(503).json({ message: "We could not save your assessment. Please try again or contact us on WhatsApp." });
        return;
    }
    const transport = createMailTransport();
    if (!transport) {
        response.status(201).json({
            message: "Your assessment was saved securely. Our team will contact you shortly.",
            emailSent: false,
        });
        return;
    }
    try {
        const result = await transport.sendMail({
            from: process.env.SMTP_FROM || process.env.SMTP_USER || "Scorenow Website <no-reply@scorenow.in>",
            to: "info@scorenow.in",
            replyTo: email,
            subject: `${title}: ${subjectName}`,
            text,
            html: `<div style="font-family:Arial,sans-serif;max-width:640px;margin:auto;color:#081446"><div style="padding:22px;background:#087af5;color:white"><h1 style="margin:0;font-size:22px">Scorenow</h1><p style="margin:5px 0 0">${title}</p></div><div style="padding:22px;background:#f7fbff"><p>A new assessment was submitted through the Scorenow website.</p><table style="width:100%;border-collapse:collapse;background:white">${htmlRows}</table><p style="margin:18px 0 0;color:#65708a;font-size:12px">Credit report attached: <strong>${request.file ? "Yes" : "No"}</strong></p></div></div>`,
            attachments: request.file ? [{
                    filename: path.basename(request.file.originalname),
                    content: request.file.buffer,
                    contentType: request.file.mimetype,
                }] : [],
        });
        response.status(201).json({
            message: "Your assessment was saved and sent to our team. We will contact you shortly.",
            emailSent: true,
            messageId: result.messageId,
        });
    }
    catch (error) {
        console.error("Assessment email failed", error);
        response.status(201).json({
            message: "Your assessment was saved successfully. Our team will contact you shortly.",
            emailSent: false,
        });
    }
});
app.use((error, _request, response, _next) => {
    if (error instanceof multer.MulterError && error.code === "LIMIT_FILE_SIZE") {
        response.status(413).json({ message: "The selected report exceeds the 10 MB limit." });
        return;
    }
    response.status(400).json({ message: error.message || "Invalid assessment submission." });
});
// Build Score: the customer asks for expert help; the request becomes a lead in the agent CRM.
app.get("/api/score-building/requests", requireUser, async (_request, response) => {
    try {
        response.json({ requests: await listScoreBuildRequests(sessionUser(response).id) });
    }
    catch (error) {
        console.error("Score building list failed", error);
        response.status(500).json({ message: "Unable to load your requests." });
    }
});
app.post("/api/score-building/requests", requireUser, async (request, response) => {
    try {
        const created = await createScoreBuildRequest(sessionUser(response).id, request.body || {});
        fireWebhooks("request.created", { kind: "score_build" });
        response.status(201).json({ request: created, message: "Request received. Our credit expert will call you soon." });
    }
    catch (error) {
        if (error instanceof ScoreBuildError) {
            response.status(error.status).json({ message: error.message });
            return;
        }
        console.error("Score building request failed", error);
        response.status(500).json({ message: "Unable to send your request. Please try again." });
    }
});
// Every customer request with its status timeline ("My requests").
app.get("/api/customer-requests", requireUser, async (_request, response) => {
    try {
        response.json({ requests: await listCustomerRequests(sessionUser(response).id) });
    }
    catch (error) {
        console.error("Customer requests list failed", error);
        response.status(500).json({ message: "Unable to load your requests." });
    }
});
app.get("/api/admin/customer-requests", requireAdmin, requireAdminRoles("owner", "manager", "support"), async (request, response) => {
    try {
        response.json(await listAdminCustomerRequests({
            status: String(request.query.status || ""),
            kind: String(request.query.kind || ""),
            q: String(request.query.q || ""),
        }));
    }
    catch (error) {
        console.error("Admin customer requests list failed", error);
        response.status(500).json({ message: "Unable to load customer requests." });
    }
});
app.patch("/api/admin/customer-requests/:id", requireAdmin, requireAdminRoles("owner", "manager", "support"), async (request, response) => {
    try {
        const updated = await updateCustomerRequest(String(request.params.id), sessionAdminId(response), request.body || {});
        response.json({ request: updated, message: "Request updated." });
    }
    catch (error) {
        if (error instanceof ScoreBuildError) {
            response.status(error.status).json({ message: error.message });
            return;
        }
        console.error("Admin customer request update failed", error);
        response.status(500).json({ message: "Unable to update this request." });
    }
});
app.post("/api/product-enquiries", requireUser, async (request, response) => {
    try {
        const result = await createProductEnquiry(sessionUser(response).id, request.body || {});
        if (!result.duplicate)
            fireWebhooks("request.created", { id: result.id, kind: "product_enquiry" });
        response.status(201).json({
            id: result.id,
            message: result.duplicate
                ? "You already asked about this. Track it in My requests."
                : "Request sent. Our team will check your eligibility and contact you. Track it in My requests.",
        });
    }
    catch (error) {
        if (error instanceof ScoreBuildError) {
            response.status(error.status).json({ message: error.message });
            return;
        }
        console.error("Product enquiry failed", error);
        response.status(500).json({ message: "Unable to send your request. Please try again." });
    }
});
app.post("/api/score-building/chat", requireUser, async (_request, response) => {
    try {
        response.json({ conversationId: await openScoreBuildChat(sessionUser(response).id) });
    }
    catch (error) {
        console.error("Score building chat open failed", error);
        response.status(503).json({ message: "Chat is unavailable right now. Please try again." });
    }
});
// Health Assessment Requests
app.post("/api/health-assessment-requests", requireUser, async (request, response) => {
    try {
        const { fullName, mobile, email, requestType, description } = request.body;
        if (!fullName || !mobile) {
            response.status(400).json({ message: "Full name and mobile are required." });
            return;
        }
        const user = sessionUser(response);
        const result = await submitHealthAssessmentRequest({
            userId: user.id,
            fullName: String(fullName).trim(),
            mobile: String(mobile).replace(/\D/g, ""),
            email: email ? String(email).trim() : undefined,
            requestType: (requestType === "business" ? "business" : "personal"),
            description: description ? String(description).trim() : undefined,
        });
        response.status(201).json(result);
    }
    catch (error) {
        console.error("Health assessment request save failed", error);
        response.status(500).json({ message: "Failed to submit health assessment request." });
    }
});
app.get("/api/health-assessment-requests", requireUser, async (_request, response) => {
    try {
        const requests = await listHealthAssessmentRequests({ limit: 50 });
        response.json(requests);
    }
    catch (error) {
        console.error("Failed to fetch health assessment requests", error);
        response.status(500).json({ message: "Failed to fetch health assessment requests." });
    }
});
app.get("/api/admin/health-assessment-requests", requireAdmin, requireAdminRoles("owner", "manager", "support"), async (request, response) => {
    try {
        const status = String(request.query.status || "");
        const limit = Math.min(parseInt(String(request.query.limit || 50)), 200);
        const offset = parseInt(String(request.query.offset || 0));
        const requests = await listHealthAssessmentRequests({
            status: status || undefined,
            limit,
            offset,
        });
        response.json(requests);
    }
    catch (error) {
        console.error("Failed to fetch health assessment requests", error);
        response.status(500).json({ message: "Failed to fetch health assessment requests." });
    }
});
app.put("/api/admin/health-assessment-requests/:id/status", requireAdmin, requireAdminRoles("owner", "manager", "support"), async (request, response) => {
    try {
        const { status } = request.body;
        if (!status || !["pending", "reviewed", "closed"].includes(status)) {
            response.status(400).json({ message: "Valid status is required." });
            return;
        }
        const adminId = sessionAdminId(response);
        const result = await updateHealthAssessmentStatus(String(request.params.id), status, adminId);
        if (!result) {
            response.status(404).json({ message: "Health assessment request not found." });
            return;
        }
        response.json(result);
    }
    catch (error) {
        console.error("Failed to update health assessment status", error);
        response.status(500).json({ message: "Failed to update health assessment status." });
    }
});
// Testimonials
app.post("/api/testimonials", async (request, response) => {
    try {
        const { customerName, customerImageUrl, rating, reviewText, resultDescription } = request.body;
        if (!customerName || !rating || !reviewText) {
            response.status(400).json({ message: "Customer name, rating, and review text are required." });
            return;
        }
        if (rating < 1 || rating > 5) {
            response.status(400).json({ message: "Rating must be between 1 and 5." });
            return;
        }
        const result = await submitTestimonial({
            customerName: String(customerName).trim(),
            customerImageUrl: customerImageUrl ? String(customerImageUrl).trim() : undefined,
            rating: parseInt(String(rating)),
            reviewText: String(reviewText).trim(),
            resultDescription: resultDescription ? String(resultDescription).trim() : undefined,
        });
        response.status(201).json(result);
    }
    catch (error) {
        console.error("Testimonial save failed", error);
        response.status(500).json({ message: "Failed to submit testimonial." });
    }
});
app.get("/api/testimonials", async (_request, response) => {
    try {
        const testimonials = await listTestimonials(true);
        response.json(testimonials);
    }
    catch (error) {
        console.error("Failed to fetch testimonials", error);
        response.status(500).json({ message: "Failed to fetch testimonials." });
    }
});
app.get("/api/admin/testimonials", requireAdmin, requireAdminRoles("owner", "manager"), async (request, response) => {
    try {
        const publishedOnly = String(request.query.published || "false") === "true";
        const testimonials = await listTestimonials(publishedOnly);
        response.json(testimonials);
    }
    catch (error) {
        console.error("Failed to fetch testimonials", error);
        response.status(500).json({ message: "Failed to fetch testimonials." });
    }
});
const isSafeImageUrl = (value) => {
    try {
        const url = new URL(value);
        return url.protocol === "https:" || url.protocol === "http:";
    }
    catch {
        return false;
    }
};
const testimonialPhotoTypes = new Set(["image/jpeg", "image/png", "image/webp"]);
const testimonialUpload = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: 2 * 1024 * 1024, files: 1 },
    fileFilter: (_request, file, callback) => {
        if (!testimonialPhotoTypes.has(file.mimetype)) {
            callback(new Error("Photo must be a JPG, PNG, or WebP image."));
            return;
        }
        callback(null, true);
    },
});
// Parses the single optional photo upload and reports file errors as JSON.
const receiveTestimonialPhoto = (request, response, next) => {
    testimonialUpload.single("photo")(request, response, (error) => {
        if (!error) {
            next();
            return;
        }
        const message = error instanceof multer.MulterError && error.code === "LIMIT_FILE_SIZE"
            ? "Photo must be 2 MB or smaller."
            : error instanceof Error ? error.message : "Unable to read the uploaded photo.";
        response.status(400).json({ message });
    });
};
const isUuid = (value) => /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value);
const formFlag = (value) => value === true || value === "true" || value === "on";
const parseTestimonialInput = (request) => {
    const body = request.body ?? {};
    const name = String(body.customerName ?? "").trim();
    const review = String(body.reviewText ?? "").trim();
    const imageUrl = String(body.customerImageUrl ?? "").trim();
    const resultDescription = String(body.resultDescription ?? "").trim();
    const consentNote = String(body.consentNote ?? "").trim();
    const ratingValue = Number(body.rating);
    const consentObtained = formFlag(body.consentObtained);
    const published = formFlag(body.published);
    if (name.length < 2 || name.length > 120)
        return { error: "Customer name must be 2–120 characters." };
    if (!Number.isInteger(ratingValue) || ratingValue < 1 || ratingValue > 5)
        return { error: "Rating must be between 1 and 5." };
    if (review.length < 10 || review.length > 1000)
        return { error: "Review must be 10–1000 characters." };
    if (resultDescription.length > 300)
        return { error: "Result must be 300 characters or fewer." };
    if (imageUrl && (imageUrl.length > 500 || !isSafeImageUrl(imageUrl)))
        return { error: "Photo link must be a valid http or https URL." };
    if (consentNote.length > 500)
        return { error: "Consent note must be 500 characters or fewer." };
    if (published && !consentObtained)
        return { error: "Record the customer's consent before publishing their name, photo and review." };
    const file = request.file;
    return {
        input: {
            customerName: name,
            rating: ratingValue,
            reviewText: review,
            resultDescription: resultDescription || undefined,
            customerImageUrl: imageUrl || undefined,
            photo: file ? { data: file.buffer, mime: file.mimetype } : null,
            removePhoto: formFlag(body.removePhoto),
            consentObtained,
            consentNote: consentNote || undefined,
            published,
        },
    };
};
app.get("/api/testimonials/:id/photo", async (request, response) => {
    const id = String(request.params.id);
    if (!isUuid(id)) {
        response.status(404).end();
        return;
    }
    try {
        const photo = await getTestimonialPhoto(id);
        if (!photo) {
            response.status(404).end();
            return;
        }
        response.set({ "Content-Type": photo.photo_mime, "Cache-Control": "public, max-age=86400", "X-Content-Type-Options": "nosniff" });
        response.send(photo.photo_data);
    }
    catch (error) {
        console.error("Testimonial photo lookup failed", error);
        response.status(500).end();
    }
});
app.get("/api/admin/testimonials/:id/photo", requireAdmin, requireAdminRoles("owner", "manager"), async (request, response) => {
    const id = String(request.params.id);
    if (!isUuid(id)) {
        response.status(404).end();
        return;
    }
    try {
        const photo = await getTestimonialPhoto(id, false);
        if (!photo) {
            response.status(404).end();
            return;
        }
        response.set({ "Content-Type": photo.photo_mime, "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" });
        response.send(photo.photo_data);
    }
    catch (error) {
        console.error("Testimonial photo lookup failed", error);
        response.status(500).end();
    }
});
app.post("/api/admin/testimonials", requireAdmin, requireAdminRoles("owner"), receiveTestimonialPhoto, async (request, response) => {
    const parsed = parseTestimonialInput(request);
    if ("error" in parsed) {
        response.status(400).json({ message: parsed.error });
        return;
    }
    try {
        response.status(201).json(await createTestimonial(parsed.input, sessionAdminId(response)));
    }
    catch (error) {
        console.error("Failed to create testimonial", error);
        response.status(500).json({ message: "Failed to create testimonial." });
    }
});
app.put("/api/admin/testimonials/:id", requireAdmin, requireAdminRoles("owner"), receiveTestimonialPhoto, async (request, response) => {
    const id = String(request.params.id);
    if (!isUuid(id)) {
        response.status(404).json({ message: "Testimonial not found." });
        return;
    }
    const parsed = parseTestimonialInput(request);
    if ("error" in parsed) {
        response.status(400).json({ message: parsed.error });
        return;
    }
    try {
        const updated = await updateTestimonial(id, parsed.input, sessionAdminId(response));
        if (!updated) {
            response.status(404).json({ message: "Testimonial not found." });
            return;
        }
        response.json(updated);
    }
    catch (error) {
        console.error("Failed to update testimonial", error);
        response.status(500).json({ message: "Failed to update testimonial." });
    }
});
for (const action of ["publish", "unpublish"]) {
    app.put(`/api/admin/testimonials/:id/${action}`, requireAdmin, requireAdminRoles("owner"), async (request, response) => {
        const id = String(request.params.id);
        if (!isUuid(id)) {
            response.status(404).json({ message: "Testimonial not found." });
            return;
        }
        try {
            const result = await setTestimonialPublished(id, action === "publish");
            if (result === "no-consent") {
                response.status(409).json({ message: "Record the customer's consent before publishing this testimonial." });
                return;
            }
            if (!result) {
                response.status(404).json({ message: "Testimonial not found." });
                return;
            }
            response.json(result);
        }
        catch (error) {
            console.error(`Failed to ${action} testimonial`, error);
            response.status(500).json({ message: `Failed to ${action} testimonial.` });
        }
    });
}
app.delete("/api/admin/testimonials/:id", requireAdmin, requireAdminRoles("owner"), async (request, response) => {
    const id = String(request.params.id);
    if (!isUuid(id)) {
        response.status(404).json({ message: "Testimonial not found." });
        return;
    }
    try {
        if (!await deleteTestimonial(id)) {
            response.status(404).json({ message: "Testimonial not found." });
            return;
        }
        response.json({ success: true });
    }
    catch (error) {
        console.error("Failed to delete testimonial", error);
        response.status(500).json({ message: "Failed to delete testimonial." });
    }
});
const publicSiteContent = async () => {
    const stored = await listSiteContent();
    const storedOrNull = (key) => (validateSiteContent(key, stored[key]).ok ? stored[key] : null);
    return {
        subscription_plans: resolveSubscriptionPlans(stored.subscription_plans),
        report_price: { amount: resolveReportPrice(stored.report_price) },
        service_plans: storedOrNull("service_plans"),
        fd_plans: storedOrNull("fd_plans"),
        business_plan_prices: storedOrNull("business_plan_prices"),
    };
};
// Public values come from the admin-editable catalogue; null means the site uses its built-in copy for that section.
// ---- Website CMS (owner only). The public site reads only the published copy. ----
const CMS_CHANNEL = "cms-published";
app.get("/api/cms", async (_request, response) => {
    try {
        response.setHeader("Cache-Control", "no-cache");
        const { version, doc } = await getPublishedCms();
        const { mobile: _mobile, ...web } = doc;
        response.json({ version, doc: web });
    }
    catch {
        response.json({ version: 0, doc: null });
    }
});
// The mobile app reads only its own settings; it listens to /api/cms/stream for new versions.
app.get("/api/cms/mobile", async (_request, response) => {
    try {
        response.setHeader("Cache-Control", "no-cache");
        const { version, doc } = await getPublishedCms();
        response.json({ version, mobile: doc.mobile });
    }
    catch {
        response.json({ version: 0, mobile: null });
    }
});
app.get("/api/cms/stream", (request, response) => {
    response.writeHead(200, { "Content-Type": "text/event-stream", "Cache-Control": "no-cache, no-transform", Connection: "keep-alive", "X-Accel-Buffering": "no" });
    const send = (version) => response.write(`event: version\ndata: ${version}\n\n`);
    const onPublish = (version) => send(version);
    partnerEvents.on(CMS_CHANNEL, onPublish);
    const heartbeat = setInterval(() => response.write(": ping\n\n"), 25000);
    getCmsVersion().then(send).catch(() => undefined);
    request.on("close", () => { clearInterval(heartbeat); partnerEvents.off(CMS_CHANNEL, onPublish); });
});
app.get("/api/cms/assets/:id", async (request, response) => {
    const id = String(request.params.id);
    if (!/^[0-9a-f-]{36}$/i.test(id)) {
        response.status(404).end();
        return;
    }
    const asset = await getCmsAsset(id).catch(() => null);
    if (!asset) {
        response.status(404).end();
        return;
    }
    response.setHeader("Content-Type", asset.mime);
    response.setHeader("Cache-Control", "public, max-age=31536000, immutable");
    response.setHeader("Content-Security-Policy", "default-src 'none'; style-src 'unsafe-inline'");
    response.send(asset.data);
});
app.get("/api/admin/cms", requireAdmin, requireAdminRoles("owner"), async (_request, response) => {
    response.json({ ...(await getCmsAdminState()), assets: await listCmsAssets() });
});
app.put("/api/admin/cms/draft", requireAdmin, requireAdminRoles("owner"), async (request, response) => {
    const result = validateCmsDoc(request.body?.doc);
    if (!result.ok) {
        response.status(400).json({ message: result.error });
        return;
    }
    await saveCmsDraftKeepingMobile(result.value, sessionAdminId(response));
    response.json({ ok: true });
});
app.put("/api/admin/cms/draft/mobile", requireAdmin, requireAdminRoles("owner"), async (request, response) => {
    const result = validateMobile(request.body?.mobile);
    if (!result.ok) {
        response.status(400).json({ message: result.error });
        return;
    }
    await saveMobileDraft(result.value, sessionAdminId(response));
    response.json({ ok: true });
});
app.post("/api/admin/cms/publish", requireAdmin, requireAdminRoles("owner"), async (request, response) => {
    const note = typeof request.body?.note === "string" ? request.body.note.slice(0, 200) : "";
    await publishCmsDraft(sessionAdminId(response), note);
    const version = await getCmsVersion();
    partnerEvents.emit(CMS_CHANNEL, version);
    fireWebhooks("cms.published", { version });
    auditAdmin(request, response, "cms.publish", { type: "cms", id: String(version), details: { note } });
    response.json({ ok: true, version });
});
app.post("/api/admin/cms/discard", requireAdmin, requireAdminRoles("owner"), async (request, response) => {
    await discardCmsDraft(sessionAdminId(response));
    auditAdmin(request, response, "cms.discard", { type: "cms" });
    response.json({ ok: true });
});
app.post("/api/admin/cms/restore/:id", requireAdmin, requireAdminRoles("owner"), async (request, response) => {
    const ok = await restoreCmsVersion(Number(request.params.id), sessionAdminId(response));
    if (!ok) {
        response.status(404).json({ message: "Version not found." });
        return;
    }
    auditAdmin(request, response, "cms.restore", { type: "cms", id: String(request.params.id) });
    response.json({ ok: true });
});
app.post("/api/admin/cms/assets", requireAdmin, requireAdminRoles("owner"), express.raw({ type: "image/*", limit: "2mb" }), async (request, response) => {
    try {
        const name = String(request.header("x-file-name") || "image").slice(0, 120);
        const id = await saveCmsAsset(name, String(request.header("content-type") || "").split(";")[0], Buffer.isBuffer(request.body) ? request.body : Buffer.alloc(0), sessionAdminId(response));
        auditAdmin(request, response, "cms.upload", { type: "cms_asset", id });
        response.json({ id, url: `/api/cms/assets/${id}` });
    }
    catch (error) {
        response.status(400).json({ message: error instanceof Error ? error.message : "Upload failed." });
    }
});
// ---- Owner API settings: integrations, data collections, webhooks ----
const ownerOnly = [requireAdmin, requireAdminRoles("owner")];
app.get("/api/data/:slug", async (request, response) => {
    const rows = await listRecords(String(request.params.slug), true).catch(() => null);
    if (!rows) {
        response.status(404).json({ message: "Not found." });
        return;
    }
    response.setHeader("Cache-Control", "no-cache");
    response.json({ items: rows.map((row) => ({ id: row.id, ...row.data })) });
});
app.get("/api/admin/cms/api", ...ownerOnly, async (_request, response) => {
    response.json({ integrations: await listIntegrations(), collections: await listCollections(), webhooks: await listWebhooks(), events: WEBHOOK_EVENTS, groups: [...new Set(INTEGRATION_KEYS.map((item) => item.group))] });
});
app.put("/api/admin/cms/api/integrations/:key", ...ownerOnly, async (request, response) => {
    try {
        await saveIntegration(String(request.params.key), String(request.body?.value ?? ""), sessionAdminId(response));
        auditAdmin(request, response, "cms.integration_set", { type: "integration", id: String(request.params.key) });
        response.json({ ok: true });
    }
    catch (error) {
        response.status(400).json({ message: error instanceof Error ? error.message : "Could not save." });
    }
});
app.delete("/api/admin/cms/api/integrations/:key", ...ownerOnly, async (request, response) => {
    try {
        await resetIntegration(String(request.params.key));
        auditAdmin(request, response, "cms.integration_reset", { type: "integration", id: String(request.params.key) });
        response.json({ ok: true });
    }
    catch (error) {
        response.status(400).json({ message: error instanceof Error ? error.message : "Could not reset." });
    }
});
app.put("/api/admin/cms/api/collections", ...ownerOnly, async (request, response) => {
    const result = validateCollection(request.body);
    if (!result.ok) {
        response.status(400).json({ message: result.error });
        return;
    }
    await upsertCollection(result);
    auditAdmin(request, response, "cms.collection_saved", { type: "collection", id: result.slug });
    response.json({ ok: true });
});
app.delete("/api/admin/cms/api/collections/:slug", ...ownerOnly, async (request, response) => {
    await deleteCollection(String(request.params.slug));
    auditAdmin(request, response, "cms.collection_deleted", { type: "collection", id: String(request.params.slug) });
    response.json({ ok: true });
});
app.get("/api/admin/cms/api/collections/:slug/records", ...ownerOnly, async (request, response) => {
    const rows = await listRecords(String(request.params.slug), false);
    if (!rows) {
        response.status(404).json({ message: "Collection not found." });
        return;
    }
    response.json({ items: rows.map((row) => ({ id: row.id, ...row.data })) });
});
app.post("/api/admin/cms/api/collections/:slug/records", ...ownerOnly, async (request, response) => {
    const result = await saveRecord(String(request.params.slug), typeof request.body?.id === "string" ? request.body.id : null, request.body?.data);
    if (!result.ok) {
        response.status(400).json({ message: result.error });
        return;
    }
    auditAdmin(request, response, "cms.record_saved", { type: "collection", id: String(request.params.slug) });
    response.json({ ok: true, id: result.id });
});
app.delete("/api/admin/cms/api/collections/:slug/records/:id", ...ownerOnly, async (request, response) => {
    await deleteRecord(String(request.params.slug), String(request.params.id));
    auditAdmin(request, response, "cms.record_deleted", { type: "collection", id: String(request.params.slug) });
    response.json({ ok: true });
});
app.post("/api/admin/cms/api/webhooks", ...ownerOnly, async (request, response) => {
    try {
        const secret = await createWebhook({ name: String(request.body?.name ?? ""), url: String(request.body?.url ?? ""), events: Array.isArray(request.body?.events) ? request.body.events.map(String) : [] });
        auditAdmin(request, response, "cms.webhook_created", { type: "webhook" });
        response.status(201).json({ ok: true, secret });
    }
    catch (error) {
        response.status(400).json({ message: error instanceof Error ? error.message : "Could not create the webhook." });
    }
});
app.post("/api/admin/cms/api/webhooks/:id/test", ...ownerOnly, async (request, response) => {
    response.json({ status: await testWebhook(String(request.params.id)) });
});
app.patch("/api/admin/cms/api/webhooks/:id", ...ownerOnly, async (request, response) => {
    await setWebhookActive(String(request.params.id), request.body?.active === true);
    response.json({ ok: true });
});
app.delete("/api/admin/cms/api/webhooks/:id", ...ownerOnly, async (request, response) => {
    await deleteWebhook(String(request.params.id));
    auditAdmin(request, response, "cms.webhook_deleted", { type: "webhook" });
    response.json({ ok: true });
});
app.get("/api/site-content", async (_request, response) => {
    try {
        response.json(await publicSiteContent());
    }
    catch (error) {
        console.error("Site content lookup failed", error);
        response.status(500).json({ message: "Unable to load site content." });
    }
});
app.put("/api/admin/site-content/:key", requireAdmin, requireAdminRoles("owner", "manager"), async (request, response) => {
    const key = String(request.params.key);
    if (!isSiteContentKey(key)) {
        response.status(404).json({ message: "Unknown content section." });
        return;
    }
    const result = validateSiteContent(key, request.body?.value);
    if (!result.ok) {
        response.status(400).json({ message: result.error });
        return;
    }
    try {
        await saveSiteContent(key, result.value, sessionAdminId(response) || "unknown");
        auditAdmin(request, response, "site_content_updated", { type: "site_content", id: key });
        response.json(await publicSiteContent());
    }
    catch (error) {
        console.error("Site content save failed", error);
        response.status(500).json({ message: "Unable to save this section." });
    }
});
// Removes the admin override so the section goes back to the built-in default.
app.delete("/api/admin/site-content/:key", requireAdmin, requireAdminRoles("owner", "manager"), async (request, response) => {
    const key = String(request.params.key);
    if (!isSiteContentKey(key)) {
        response.status(404).json({ message: "Unknown content section." });
        return;
    }
    try {
        await deleteSiteContent(key);
        auditAdmin(request, response, "site_content_reset", { type: "site_content", id: key });
        response.json(await publicSiteContent());
    }
    catch (error) {
        console.error("Site content reset failed", error);
        response.status(500).json({ message: "Unable to reset this section." });
    }
});
// ---------- Partner workspace: profile, tickets, feedback, wallet, sessions ----------
const PARTNER_ROLES = ["partner", "agent"];
const partnerName = async (email) => (await getPartnerProfile(email))?.fullName || email;
const cleanText = (value, max) => String(value ?? "").trim().replace(/\r\n/g, "\n").slice(0, max + 1);
app.get("/api/admin/portal/profile", requireAdmin, requireAdminRoles(...PARTNER_ROLES), async (_request, response) => {
    try {
        const profile = await getPartnerProfile(sessionAdminId(response));
        if (!profile) {
            response.status(404).json({ message: "Profile not found." });
            return;
        }
        response.json({ profile });
    }
    catch (error) {
        console.error("Partner profile load failed", error);
        response.status(500).json({ message: "Unable to load your profile." });
    }
});
app.get("/api/admin/portal/tickets", requireAdmin, requireAdminRoles(...PARTNER_ROLES), async (_request, response) => {
    try {
        response.json({ tickets: await listPartnerTickets(sessionAdminId(response)) });
    }
    catch (error) {
        console.error("Partner ticket list failed", error);
        response.status(500).json({ message: "Unable to load your tickets." });
    }
});
app.post("/api/admin/portal/tickets", requireAdmin, requireAdminRoles(...PARTNER_ROLES), async (request, response) => {
    const category = String(request.body?.category ?? "");
    const priority = String(request.body?.priority ?? "normal").toLowerCase();
    const subject = cleanText(request.body?.subject, 140);
    const message = cleanText(request.body?.message, 4000);
    if (!PARTNER_TICKET_CATEGORIES.includes(category) || !["low", "normal", "high"].includes(priority) ||
        subject.length < 3 || subject.length > 140 || message.length < 5 || message.length > 4000) {
        response.status(400).json({ message: "Choose a category and enter a subject (3–140 characters) and a description (5–4000 characters)." });
        return;
    }
    try {
        const email = sessionAdminId(response);
        const id = await createPartnerTicket({ email, name: await partnerName(email), category, priority: priority, subject, message });
        auditAdmin(request, response, "partner_ticket_created", { type: "support_ticket", id, details: { category } });
        response.status(201).json({ ticket: await getPartnerTicket(email, id) });
    }
    catch (error) {
        console.error("Partner ticket create failed", error);
        response.status(500).json({ message: "Unable to raise this ticket. Please try again." });
    }
});
app.get("/api/admin/portal/tickets/:id", requireAdmin, requireAdminRoles(...PARTNER_ROLES), async (request, response) => {
    try {
        const ticket = await getPartnerTicket(sessionAdminId(response), String(request.params.id));
        if (!ticket) {
            response.status(404).json({ message: "Ticket not found." });
            return;
        }
        response.json({ ticket });
    }
    catch (error) {
        console.error("Partner ticket load failed", error);
        response.status(500).json({ message: "Unable to load this ticket." });
    }
});
app.post("/api/admin/portal/tickets/:id/comments", requireAdmin, requireAdminRoles(...PARTNER_ROLES), async (request, response) => {
    const message = cleanText(request.body?.message, 4000);
    if (message.length < 2 || message.length > 4000) {
        response.status(400).json({ message: "Enter a reply (2–4000 characters)." });
        return;
    }
    try {
        const email = sessionAdminId(response);
        const ticket = await addPartnerTicketComment(email, await partnerName(email), String(request.params.id), message);
        if (!ticket) {
            response.status(404).json({ message: "Ticket not found." });
            return;
        }
        response.json({ ticket });
    }
    catch (error) {
        console.error("Partner ticket reply failed", error);
        response.status(500).json({ message: "Unable to send your reply." });
    }
});
app.post("/api/admin/portal/feedback", requireAdmin, requireAdminRoles(...PARTNER_ROLES), async (request, response) => {
    const rating = Number(request.body?.rating);
    const topic = String(request.body?.topic ?? "");
    const comments = cleanText(request.body?.comments, 2000);
    if (!Number.isInteger(rating) || rating < 1 || rating > 5 || !FEEDBACK_TOPICS.includes(topic) || comments.length > 2000) {
        response.status(400).json({ message: "Choose a star rating and a topic." });
        return;
    }
    try {
        await savePartnerFeedback(sessionAdminId(response), rating, topic, comments);
        response.status(201).json({ ok: true });
    }
    catch (error) {
        console.error("Partner feedback save failed", error);
        response.status(500).json({ message: "Unable to send your feedback." });
    }
});
app.get("/api/admin/portal/activity", requireAdmin, requireAdminRoles(...PARTNER_ROLES), async (_request, response) => {
    try {
        response.json({ activity: await listPartnerActivity(sessionAdminId(response), 100) });
    }
    catch (error) {
        console.error("Partner activity load failed", error);
        response.status(500).json({ message: "Unable to load your activity log." });
    }
});
app.get("/api/admin/portal/sessions", requireAdmin, requireAdminRoles(...PARTNER_ROLES), async (request, response) => {
    try {
        const current = createHash("sha256").update(bearerToken(request)).digest("hex");
        const sessions = await listOwnAdminSessions(sessionAdminId(response));
        response.json({
            sessions: sessions.map((session) => ({
                current: session.token_hash === current,
                ipAddress: session.ip_address,
                userAgent: session.user_agent,
                signedInAt: session.created_at,
                expiresAt: session.expires_at,
            })),
        });
    }
    catch (error) {
        console.error("Partner session list failed", error);
        response.status(500).json({ message: "Unable to load your sign-in activity." });
    }
});
app.post("/api/admin/portal/sessions/revoke-others", requireAdmin, requireAdminRoles(...PARTNER_ROLES), async (request, response) => {
    try {
        const current = createHash("sha256").update(bearerToken(request)).digest("hex");
        const revoked = await revokeOtherAdminSessions(sessionAdminId(response), current);
        auditAdmin(request, response, "partner_signed_out_other_devices", { details: { revoked } });
        response.json({ revoked });
    }
    catch (error) {
        console.error("Partner session revoke failed", error);
        response.status(500).json({ message: "Unable to sign out other devices." });
    }
});
app.get("/api/admin/portal/wallet", requireAdmin, requireAdminRoles("partner"), async (_request, response) => {
    try {
        response.json({ ...(await getPartnerWallet(sessionAdminId(response))), minTopup: WALLET_MIN_TOPUP_RUPEES, maxTopup: WALLET_MAX_TOPUP_RUPEES });
    }
    catch (error) {
        console.error("Partner wallet load failed", error);
        response.status(500).json({ message: "Unable to load your wallet." });
    }
});
app.post("/api/admin/portal/wallet/orders", requireAdmin, requireAdminRoles("partner"), async (request, response) => {
    const rupees = Number(request.body?.amount);
    if (!Number.isInteger(rupees) || rupees < WALLET_MIN_TOPUP_RUPEES || rupees > WALLET_MAX_TOPUP_RUPEES) {
        response.status(400).json({ message: `Enter a whole amount between ₹${WALLET_MIN_TOPUP_RUPEES} and ₹${WALLET_MAX_TOPUP_RUPEES.toLocaleString("en-IN")}.` });
        return;
    }
    if (!isSimulatedPayments() && !isRazorpayConfigured()) {
        response.status(503).json({ message: "Online payments are not configured yet. Please try again later." });
        return;
    }
    try {
        const email = sessionAdminId(response);
        const simulated = isSimulatedPayments();
        const order = simulated
            ? { id: simulatedId("order"), amount: rupees * 100, currency: "INR" }
            : await createRazorpayOrder({ amountPaise: rupees * 100, receipt: `wal_${Date.now()}`, notes: { partnerEmail: email, purpose: "partner_wallet_topup" } });
        await createWalletTopup(email, rupees * 100, order.id, simulated ? "simulated" : "razorpay");
        const profile = await getPartnerProfile(email);
        response.status(201).json({
            simulated, orderId: order.id, amount: order.amount, currency: order.currency,
            keyId: simulated ? undefined : process.env.RAZORPAY_KEY_ID,
            prefill: { name: profile?.fullName ?? "", email, ...(profile?.kyc.verified && profile.kyc.mobile ? { contact: `+91${profile.kyc.mobile}` } : {}) },
        });
    }
    catch (error) {
        console.error("Wallet order creation failed", error);
        response.status(502).json({ message: "Unable to start the payment. Please try again." });
    }
});
app.post("/api/admin/portal/wallet/verify", requireAdmin, requireAdminRoles("partner"), async (request, response) => {
    const email = sessionAdminId(response);
    const orderId = String(request.body?.orderId ?? "");
    let paymentId = String(request.body?.paymentId ?? "");
    const signature = String(request.body?.signature ?? "");
    try {
        const topup = orderId ? await findWalletTopup(email, orderId) : null;
        if (!topup) {
            response.status(404).json({ message: "We could not find that payment." });
            return;
        }
        if (topup.status !== "pending") {
            response.status(409).json({ message: "This payment was already processed." });
            return;
        }
        if (topup.gateway === "simulated") {
            if (!isSimulatedPayments()) {
                await failWalletTopup(topup.id);
                response.status(400).json({ message: "Simulated payments are no longer accepted. Please pay again." });
                return;
            }
            paymentId = simulatedId("pay");
        }
        else if (!paymentId || !signature || !isValidPaymentSignature(orderId, paymentId, signature)) {
            await failWalletTopup(topup.id);
            response.status(400).json({ message: "Payment verification failed. If money was deducted, it will be refunded by Razorpay." });
            return;
        }
        if (!(await completeWalletTopup(topup.id, paymentId))) {
            response.status(409).json({ message: "This payment was already processed." });
            return;
        }
        auditAdmin(request, response, "partner_wallet_topup", { type: "wallet", id: topup.id, details: { amountPaise: Number(topup.amount_paise) } });
        response.json(await getPartnerWallet(email));
    }
    catch (error) {
        console.error("Wallet payment verification failed", error);
        response.status(500).json({ message: "Payment received, but we could not update your wallet yet. Please raise a ticket with the payment reference." });
    }
});
// ---------- Partner onboarding & KYC ----------
const partnerApplicationAttempts = new Map();
const canSubmitPartnerApplication = (ipAddress) => {
    const now = Date.now();
    const attempt = partnerApplicationAttempts.get(ipAddress);
    if (!attempt || attempt.resetAt <= now) {
        partnerApplicationAttempts.set(ipAddress, { count: 1, resetAt: now + 60 * 60 * 1000 });
        return true;
    }
    if (attempt.count >= 5)
        return false;
    attempt.count += 1;
    return true;
};
const PARTNER_DOCUMENT_FIELDS = {
    pan_card: { required: true, imagesOnly: false },
    aadhaar: { required: true, imagesOnly: false },
    selfie: { required: true, imagesOnly: true },
    address_proof: { required: false, imagesOnly: false },
    bank_proof: { required: true, imagesOnly: false },
};
const partnerApplicationUpload = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: 5 * 1024 * 1024, files: 5, fields: 30 },
    fileFilter: (_request, file, callback) => {
        if (!allowedReportTypes.has(file.mimetype)) {
            callback(new Error("Only PDF, JPG, and PNG documents are accepted."));
            return;
        }
        callback(null, true);
    },
}).fields(Object.keys(PARTNER_DOCUMENT_FIELDS).map((name) => ({ name, maxCount: 1 })));
const parsePartnerApplicationUpload = (request, response, next) => {
    if (!canSubmitPartnerApplication(requestIpAddress(request))) {
        response.status(429).json({ message: "Too many applications from this network. Please try again in an hour." });
        return;
    }
    partnerApplicationUpload(request, response, (error) => {
        if (!error) {
            next();
            return;
        }
        if (error instanceof multer.MulterError && error.code === "LIMIT_FILE_SIZE") {
            response.status(413).json({ message: "Each document must be no larger than 5 MB." });
            return;
        }
        response.status(400).json({ message: error instanceof Error ? error.message : "Unable to read the uploaded documents." });
    });
};
// The declared MIME type comes from the browser, so confirm the bytes really are a PDF, JPEG, or PNG.
const fileMatchesType = (file) => {
    const bytes = file.buffer;
    if (file.mimetype === "application/pdf")
        return bytes.subarray(0, 5).toString("latin1") === "%PDF-";
    if (file.mimetype === "image/jpeg")
        return bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
    if (file.mimetype === "image/png")
        return bytes.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]));
    return false;
};
const partnerApplicationInputFrom = (body) => {
    const text = (key, max) => String(body[key] ?? "").trim().replace(/\s+/g, " ").slice(0, max + 1);
    const input = {
        fullName: text("fullName", 120),
        mobile: String(body.mobile ?? "").replace(/\D/g, ""),
        email: String(body.email ?? "").trim().toLowerCase(),
        partnerType: text("partnerType", 60),
        businessName: text("businessName", 160),
        city: text("city", 100),
        pinCode: String(body.pinCode ?? "").trim(),
        address: text("address", 300),
        pan: String(body.pan ?? "").trim().toUpperCase(),
        aadhaarLast4: String(body.aadhaarLast4 ?? "").trim(),
        accountHolder: text("accountHolder", 120),
        accountNumber: String(body.accountNumber ?? "").trim(),
        ifsc: String(body.ifsc ?? "").trim().toUpperCase(),
    };
    const errors = [];
    if (input.fullName.length < 2 || input.fullName.length > 120)
        errors.push("full name");
    if (!/^[6-9]\d{9}$/.test(input.mobile))
        errors.push("mobile number");
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(input.email) || input.email.length > 254)
        errors.push("email address");
    if (!PARTNER_TYPES.includes(input.partnerType))
        errors.push("partner type");
    if (input.businessName.length < 2 || input.businessName.length > 160)
        errors.push("business name");
    if (input.city.length < 2 || input.city.length > 100)
        errors.push("city");
    if (!/^\d{6}$/.test(input.pinCode))
        errors.push("PIN code");
    if (input.address.length < 5 || input.address.length > 300)
        errors.push("business address");
    if (!/^[A-Z]{5}[0-9]{4}[A-Z]$/.test(input.pan))
        errors.push("PAN");
    if (!/^\d{4}$/.test(input.aadhaarLast4))
        errors.push("Aadhaar last 4 digits");
    if (input.accountHolder.length < 2 || input.accountHolder.length > 120)
        errors.push("account holder name");
    if (!/^\d{9,18}$/.test(input.accountNumber) || String(body.accountNumberConfirm ?? "").trim() !== input.accountNumber)
        errors.push("account number");
    if (!/^[A-Z]{4}0[A-Z0-9]{6}$/.test(input.ifsc))
        errors.push("IFSC code");
    if (body.declarationGenuine !== "on" || body.declarationConsent !== "on")
        errors.push("declarations");
    return { input, errors };
};
const sendPartnerApplicationMail = async (to, subject, text) => {
    try {
        const transport = createMailTransport();
        if (!transport)
            return false;
        await transport.sendMail({ from: process.env.SMTP_FROM || process.env.SMTP_USER || "Scorenow <no-reply@scorenow.in>", to, subject, text });
        return true;
    }
    catch (error) {
        console.error("Partner application email failed", error);
        return false;
    }
};
app.post("/api/partner-applications", parsePartnerApplicationUpload, async (request, response) => {
    const { input, errors } = partnerApplicationInputFrom(request.body ?? {});
    const files = (request.files ?? {});
    const documents = [];
    for (const [field, rule] of Object.entries(PARTNER_DOCUMENT_FIELDS)) {
        const file = files[field]?.[0];
        if (!file) {
            if (rule.required)
                errors.push("required documents");
            continue;
        }
        if (!fileMatchesType(file) || (rule.imagesOnly && file.mimetype === "application/pdf")) {
            errors.push("document files");
            continue;
        }
        documents.push({
            documentType: field,
            fileName: path.basename(file.originalname).replace(/[^\w .()-]/g, "_").slice(0, 180) || `${field}`,
            mimeType: file.mimetype,
            content: file.buffer,
        });
    }
    if (errors.length) {
        response.status(400).json({ message: `Please check: ${[...new Set(errors)].join(", ")}.` });
        return;
    }
    try {
        if ((await listAdminAccounts()).some((admin) => admin.email === input.email)) {
            response.status(409).json({ message: "This email already has a Scorenow team or partner account. Please sign in instead." });
            return;
        }
        const reference = await createPartnerApplication(input, documents);
        void sendPartnerApplicationMail(input.email, `Scorenow partner application ${reference} received`, `Hi ${input.fullName},\n\nThanks for applying to become a Scorenow partner. Your reference number is ${reference}.\n\nOur team will review your PAN, Aadhaar and bank details, usually within 1–2 working days. Once approved, you'll receive an email with a link to set up your partner sign-in.\n\nTeam Scorenow`);
        response.status(201).json({ reference });
    }
    catch (error) {
        if (error instanceof PartnerApplicationConflict) {
            response.status(409).json({ message: error.message });
            return;
        }
        console.error("Partner application submit failed", error);
        response.status(500).json({ message: "Unable to submit your application. Please try again." });
    }
});
const partnerApplicationRef = (request) => {
    const reference = String(request.params.reference);
    return partnerApplicationDatabaseId(reference) ? reference : null;
};
app.get("/api/admin/partner-applications", requireAdmin, requireAdminRoles("owner"), async (request, response) => {
    const status = String(request.query.status ?? "");
    if (status && !PARTNER_APPLICATION_STATUSES.includes(status)) {
        response.status(400).json({ message: "Choose a valid application status." });
        return;
    }
    try {
        response.json({ applications: await listPartnerApplications((status || undefined)) });
    }
    catch (error) {
        console.error("Partner application list failed", error);
        response.status(500).json({ message: "Unable to load partner applications." });
    }
});
app.get("/api/admin/partner-applications/:reference/documents/:documentId", requireAdmin, requireAdminRoles("owner"), async (request, response) => {
    const reference = partnerApplicationRef(request);
    const documentId = String(request.params.documentId);
    if (!reference || !/^\d+$/.test(documentId)) {
        response.status(400).json({ message: "Choose a valid document." });
        return;
    }
    try {
        const document = await getPartnerApplicationDocument(reference, documentId);
        if (!document) {
            response.status(404).json({ message: "Document not found." });
            return;
        }
        const safeName = document.file_name.replace(/["\\\r\n]/g, "_");
        response.setHeader("Content-Disposition", `${request.query.inline === "1" ? "inline" : "attachment"}; filename="${safeName}"`);
        response.setHeader("Cache-Control", "private, no-store");
        response.setHeader("X-Content-Type-Options", "nosniff");
        response.type(document.mime_type).send(document.content);
        auditAdmin(request, response, "partner_application_document_viewed", { type: "partner_application", id: reference, details: { fileName: safeName } });
    }
    catch (error) {
        console.error("Partner application document download failed", error);
        response.status(500).json({ message: "Unable to open this document." });
    }
});
app.post("/api/admin/partner-applications/:reference/approve", requireAdmin, requireAdminRoles("owner"), async (request, response) => {
    const reference = partnerApplicationRef(request);
    if (!reference) {
        response.status(400).json({ message: "Choose a valid application." });
        return;
    }
    try {
        const application = await getPartnerApplication(reference);
        if (!application) {
            response.status(404).json({ message: "Application not found." });
            return;
        }
        if (application.status !== "submitted") {
            response.status(409).json({ message: "This application has already been reviewed." });
            return;
        }
        if ((await listAdminAccounts()).some((admin) => admin.email === application.email)) {
            response.status(409).json({ message: "This email already has a team or partner account." });
            return;
        }
        const invite = await createAdminInvitation({ fullName: application.fullName, email: application.email, role: "partner", invitedBy: sessionAdminId(response) });
        await savePayoutProfile({ email: application.email, fullName: application.accountHolder, upiId: null, bankAccountNumber: application.accountNumber, ifsc: application.ifsc });
        const note = String(request.body?.note ?? "").trim().slice(0, 500) || null;
        const reviewed = await reviewPartnerApplication(reference, "approved", sessionAdminId(response), note);
        const requestOrigin = request.get("origin");
        const requestAppUrl = requestOrigin && /^https?:\/\//i.test(requestOrigin) ? new URL(requestOrigin).origin : null;
        const baseUrl = process.env.ADMIN_APP_URL || requestAppUrl || `${request.protocol}://${request.get("host")}`;
        const invitationUrl = `${baseUrl}${portalPathForRole("partner")}?invite=${invite.token}`;
        const emailed = await sendPartnerApplicationMail(application.email, "Your Scorenow partner application is approved", `Hi ${application.fullName},\n\nGood news — your Scorenow partner application ${reference} has been approved.\n\nSet up your partner password and PIN using this one-time link:\n${invitationUrl}\n\nTeam Scorenow`);
        auditAdmin(request, response, "partner_application_approved", { type: "partner_application", id: reference, details: { email: application.email } });
        void recordPartnerActivity({ actorEmail: sessionAdminId(response), actorRole: sessionAdminRole(response), event: "invited", targetEmail: application.email, details: { role: "partner", source: "application", reference } });
        response.json({ application: reviewed, invitationUrl, emailed });
    }
    catch (error) {
        console.error("Partner application approval failed", error);
        response.status(500).json({ message: "Unable to approve this application. Check whether the email is already registered." });
    }
});
app.post("/api/admin/partner-applications/:reference/reject", requireAdmin, requireAdminRoles("owner"), async (request, response) => {
    const reference = partnerApplicationRef(request);
    const note = String(request.body?.note ?? "").trim();
    if (!reference || note.length < 3 || note.length > 500) {
        response.status(400).json({ message: "Enter a reason for rejecting this application (3–500 characters)." });
        return;
    }
    try {
        if (!(await getPartnerApplication(reference))) {
            response.status(404).json({ message: "Application not found." });
            return;
        }
        const reviewed = await reviewPartnerApplication(reference, "rejected", sessionAdminId(response), note);
        if (!reviewed) {
            response.status(409).json({ message: "This application has already been reviewed." });
            return;
        }
        const emailed = await sendPartnerApplicationMail(reviewed.email, `Update on your Scorenow partner application ${reference}`, `Hi ${reviewed.fullName},\n\nThank you for applying to become a Scorenow partner. We're unable to approve application ${reference} at this time.\n\nReason: ${note}\n\nYou're welcome to apply again with updated details.\n\nTeam Scorenow`);
        auditAdmin(request, response, "partner_application_rejected", { type: "partner_application", id: reference, details: { email: reviewed.email } });
        response.json({ application: reviewed, emailed });
    }
    catch (error) {
        console.error("Partner application rejection failed", error);
        response.status(500).json({ message: "Unable to reject this application." });
    }
});
const startServer = async () => {
    try {
        await initializeDatabase();
        startDatabaseKeepAlive();
        await ensureCmsTables();
        await ensureCmsApiTables();
        await applyIntegrationOverrides();
        await initializeLeads();
        await initializeScoreBuilding();
        await initializeLegalCases();
        await initializePartnerApplications();
        await initializePartnerWorkspace();
        await initializeHr();
        await initializeFinance();
        setFinanceNotifier((userId, title, body) => notifyCustomer({ userId, title, body }));
        setFinanceMailer(async (to, subject, text) => {
            const transport = createMailTransport();
            if (!transport)
                return false;
            await transport.sendMail({ from: process.env.SMTP_FROM || process.env.SMTP_USER || "Scorenow <no-reply@scorenow.in>", to, subject, text });
            return true;
        });
        setHrMailer(async (to, subject, text) => {
            const transport = createMailTransport();
            if (!transport)
                return false;
            await transport.sendMail({ from: process.env.SMTP_FROM || process.env.SMTP_USER || "Scorenow <no-reply@scorenow.in>", to, subject, text });
            return true;
        });
        setLeadMailer(async (to, subject, text) => {
            const transport = createMailTransport();
            if (!transport)
                return false;
            await transport.sendMail({ from: process.env.SMTP_FROM || process.env.SMTP_USER || "Scorenow <no-reply@scorenow.in>", to, subject, text });
            return true;
        });
        const escalate = () => runLeadEscalation()
            .then((moved) => { if (moved)
            console.log(`Lead desk: ${moved} dispute case(s) moved up automatically.`); })
            .catch((error) => console.error("Lead dispute escalation failed", error));
        void escalate();
        setInterval(escalate, 60 * 60 * 1000).unref();
        app.listen(port, (error) => {
            if (error) {
                console.error(`Unable to start Scorenow API on port ${port}`, error);
                process.exit(1);
            }
            console.log(`Scorenow API is running at http://localhost:${port}`);
            if (isSimulatedPayments())
                console.warn("PAYMENTS_MODE=simulated: report payments are auto-approved and NOT charged.");
        });
    }
    catch (error) {
        console.error("Database initialization failed", error);
        process.exitCode = 1;
    }
};
void startServer();
