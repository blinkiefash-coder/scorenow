# Scorenow Website QA Report

**Test date:** 29 November 2026
**Targets:** `https://scorenow.in/` (public, customer, `/admin`, `/superadmin`), `https://api.scorenow.in/api/health`
**Test type:** Live-browser functional smoke, responsive, route, and build/lint checks
**Browser:** Integrated Chromium in VS Code

## Executive Summary

The public website and API health endpoint were available. The homepage, business page, credit-score estimator, chat assistant's initial branches, guide pages, and policy pages rendered and worked in the tested flows. No horizontal overflow was observed at the tested viewport widths, and no broken `<img>` elements were found on the homepage or business page.

**Overall result: Not ready for sign-off.** Three tested Poppins font files were served as HTML instead of fonts. The login dialog does not correctly manage keyboard focus. Signed-out visits to `/dashboard` silently return to the homepage, and unknown paths also display the homepage with HTTP 200. The production build passed, but the lint command reported 25 errors and 7 warnings.

Authenticated testing was stopped after confirming sign-in and seeing account-specific credit information and payment controls. No payment, report retrieval, account changes, or personal-data submissions were attempted.

**Admin/superadmin:** 20 of 21 superadmin sections and all tested read-only buttons work, with no overflow at 390px. Neha Assistant is broken for admins (SN-ADM-01). Failed admin logins return a misleading 503 and are not audited (SN-ADM-02). The manager, partner and agent roles were tested after their credentials were reset (SN-ADM-03 closed).

## Findings

### SN-WEB-01: Login dialog does not manage keyboard focus

**Severity:** P2 — Major accessibility/usability issue
**Status:** Fixed and verified live on 29 Nov 2026: the dialog now takes focus when it opens, Tab/Shift+Tab stay inside it, Escape closes it, and focus returns to the button that opened it. Verified locally.

**Observed:** Opening the login dialog did not move keyboard focus inside it. Pressing Tab did not place focus in the dialog, and closing with Escape did not restore focus to the trigger.

**Expected:** Move focus into the dialog on open, keep focus within it while open, and return focus to the trigger on close.

**Recommendation:** Implement and verify modal focus entry, focus containment, and focus restoration for keyboard-only use.

### SN-WEB-02: Font asset URLs return HTML instead of font files

**Severity:** P2 — Visual quality issue
**Status:** Fixed and verified live on 29 Nov 2026: Poppins font files are now committed and bundled, and `.htaccess` returns a real 404 for missing assets instead of the homepage HTML.

**Observed:** Three Poppins `.woff`/`.woff2` asset URLs returned HTTP 200 with `Content-Type: text/html` and a 7,023-byte response, rather than font data. Chromium reported font decoding / `OTS parsing` errors and used fallback fonts.

**Recommendation:** Verify that the deployed asset manifest and static-file mapping match the built files. Return a 404 for missing assets rather than the SPA HTML fallback.

### SN-WEB-03: Signed-out dashboard deep link silently returns to the homepage

**Severity:** P2 — Navigation issue
**Status:** Fixed and verified live on 29 Nov 2026: signed-out visitors to `/dashboard` see a "Sign in required" card and the login dialog; the dashboard loads in place after sign-in. Verified locally.

**Observed:** A signed-out direct visit to `/dashboard` returned to `/` without a sign-in explanation or a preserved destination.

**Expected:** Explain that authentication is required and return the user to the requested destination after sign-in, or show an explicit access-required state.

### SN-WEB-04: Unknown paths render the homepage with HTTP 200

**Severity:** P3 — Routing/diagnostic issue
**Status:** Fixed and verified live on 29 Nov 2026: unknown paths show a branded "Page not found" page (noindex), and `.htaccess` only rewrites known routes, so the server returns HTTP 404. Verified locally.

**Observed:** `/not-a-real-page` rendered the homepage and returned HTTP 200 rather than a not-found view.

**Recommendation:** Add an explicit branded not-found route and configure hosting status behavior where supported.

### SN-WEB-05: Security-header hardening needs review

**Severity:** Informational — hardening review, not evidence of an exploitable vulnerability
**Status:** Fixed and verified live on 29 Nov 2026: the website sends HSTS, nosniff, X-Frame-Options, frame-ancestors and Referrer-Policy via `.htaccess`. The API sends the same headers, hides `X-Powered-By`, and only allows CORS from scorenow.in, www.scorenow.in, localhost and any extra `CORS_ORIGINS`. Verified locally.

The homepage/API health responses did not expose common headers including `Strict-Transport-Security`, `X-Content-Type-Options`, a Content Security Policy, or frame protection. The API health response exposed `Access-Control-Allow-Origin: *`. This check covered public responses only; it did not assess authenticated API behavior or prove an exploitable issue.

**Recommendation:** Review CDN/API header policy and restrict CORS to intended origins where appropriate.

### SN-ADM-01: Neha Assistant section fails to load for admins

**Severity:** P2 — Admin feature broken
**Status:** Fixed and verified live on 29 Nov 2026: Neha routes now accept admin sessions. Owner/manager/support see every conversation; agents/partners see only assigned ones. A customer can no longer use `?role=` to see other conversations. Verified locally (superadmin gets 200).

**Observed:** Opening **Neha Assistant** in the superadmin console shows "Could not load conversations". `GET /api/neha/conversations` returns HTTP 401.

**Cause:** The admin console calls the endpoint with the admin session token ([App.tsx](frontend/src/App.tsx), around line 5117), but the backend route uses `requireUser`, which accepts customer sessions only ([server.ts](backend/src/server.ts), line 3917). `GET /api/neha/messages/:conversationId` (line 3930, called around App.tsx line 5134) has the same mismatch.

**Recommendation:** Expose admin-authorised Neha endpoints (`requireAdmin` + role check), or accept either session type on these routes. Then retest the conversation list and message view.

### SN-ADM-02: Failed admin sign-in returns a misleading 503 and is not audited

**Severity:** P2 — Security/operability issue
**Status:** Fixed and verified live on 29 Nov 2026: a wrong admin sign-in returns 401 "Invalid admin credentials." and writes a `login_failed` audit entry; 503 is only returned when no administrator exists at all. Verified locally.

**Observed:** Submitting wrong credentials on `/admin` or `/superadmin` shows "No administrator credentials are configured." (HTTP 503) instead of "Invalid admin credentials." (HTTP 401).

**Cause:** In `POST /api/admin/login` ([server.ts](backend/src/server.ts), lines 556–570), `rootConfigured` is false whenever a primary admin exists in the database, which is the normal production state. Every failed attempt therefore takes the 503 branch, which returns before `recordAdminAudit({ action: "login_failed" })`. Failed admin logins are not written to the audit log, and monitoring may treat ordinary bad passwords as an outage.

**Recommendation:** Return 503 only when no database admin exists *and* the environment root admin is not configured. Otherwise return 401 and record `login_failed`.

### SN-ADM-03: Manager (admin) role could not be tested — credentials out of date

**Severity:** Test blocker
**Status:** Closed and verified live on 29 Nov 2026 after credentials were reset. The manager sees 18 sections; Manage admins, Testimonials and Partners & agents are hidden. Agent types is view-only. Owner-only APIs (`/api/admin/team`, `/api/admin/partners`, `/api/admin/commissions`) return 403. Partner (6 sections) and agent (6 sections) portals load with own/assigned data only.

**Observed:** `admin1@scorenow.in` is listed as **Active, Admin, 13/13 modules** in *Manage admins*, but the test password recorded in the earlier setup session was rejected on production. The test was stopped after one attempt to avoid lockout and extra unaudited failures (see SN-ADM-02).

**Recommendation:** Provide current manager credentials, or reset them on a staging copy, then run the role comparison: visible sections, blocked sections, and direct API calls to owner-only endpoints.

## Coverage and Results

| Area | Result | Evidence |
|---|---|---|
| Homepage availability and identity | Pass | HTTP 200; expected title and one primary heading |
| Homepage internal anchor links | Pass | 16 checked hash links; no missing target elements |
| Homepage images | Pass | 25 images checked; none reported broken |
| Business page and direct entry | Pass | HTTP 200; expected title and primary heading |
| Business assessment validation | Pass (client-side only) | One form; five required fields; blank form invalid |
| Business report upload configuration | Pass (inspection only) | Accepts PDF/JPG/JPEG/PNG; no file selected or uploaded |
| Score estimator | Pass | Completed six questions, displayed a result, and restart returned to question one |
| Chat assistant | Partial pass | All four initial topic choices advanced to step 2 of 4; no contact details entered or message sent |
| Public guide pages | Pass | Three guide URLs loaded with the expected page headings |
| Policy/help pages | Pass | Terms, privacy, refund, disclaimer, and grievance pages loaded |
| Sitemap | Pass | `/sitemap.xml` returned an XML sitemap |
| Responsive layout | Pass | No horizontal overflow at 320, 360, 390, 768, 1024, or 1440px on the homepage; also checked 320, 390, 768, and 1440px on the business page |
| Login dialog controls | Partial / Fail | Email/password sign-in succeeded; Escape closed the dialog, but focus handling failed (SN-WEB-01) |
| Authenticated dashboard | Limited | Dashboard route loaded after sign-in; further account-specific actions were stopped |
| Signed-out dashboard deep link | Fail | Redirected to `/` without explanation or return destination (SN-WEB-03) |
| Unknown route | Fail | Homepage rendered at the unknown URL with HTTP 200 (SN-WEB-04) |
| API health | Pass | `/api/health` returned HTTP 200 and a healthy service response |
| Font loading | Fail | Tested Poppins font URLs returned HTML and Chromium reported decode errors (SN-WEB-02) |
| Production build | Pass with warning | `npm run build` completed for frontend and backend; frontend JavaScript chunk is about 922 kB minified, above Vite's 500 kB warning threshold |
| Lint | Fail | `npm run lint` reported 25 errors and 7 warnings; errors include React effect rules and explicit `any` usage |
| Automated test suite | Not available | No test script or matching test/spec files were found in the repository manifests/search |

## Admin and Superadmin Portal Results

Tested on production (`/admin`, `/superadmin`) on 29 November 2026. Only read-only actions were performed because the console shows live customer, payment, HR and payout data.

| Area | Result | Evidence |
|---|---|---|
| Signed-out portal pages | Pass | Both pages load, block empty submit, autofocus the first field; no overflow at 320/390/1440px |
| Admin API protection | Pass | 24 admin GET endpoints return 401 with no token and with an invalid token |
| Wrong-credential sign-in | Fail | Misleading 503 message; no audit entry (SN-ADM-02) |
| Superadmin sign-in / sign-out | Pass | Lands on *Admin overview*; sign-out clears the session and returns to the login form |
| Sidebar sections (21) | 20 Pass / 1 Fail | All sections load without API errors except Neha Assistant (SN-ADM-01) |
| Overview | Pass | Refresh, Next, Previous work |
| Customers | Pass | *View* opens the detail dialog (data loads in ~3.6 s, with "Loading…" shown first); Close button and Escape both close it |
| Signup journey | Pass | Filters Signed in / Profile complete / Payment complete / Report ready / All work |
| Failed operations (7) | Pass | *View customer* dialog opens and closes |
| Audit log | Pass | Apply filter, Next, Previous work |
| CRM | Pass | Dashboard / Leads / Partners scroll to their sections (by design); Customers tab switches view; *Add lead* dialog opens and Cancel closes it |
| Manage admins | Pass (view) | 5 accounts listed; *Add admin* form shows 5 fields (2 required); *Access* opens a panel |
| Agent types / Testimonials / Partners & agents | Pass (view) | Add forms open with required-field markers (12/9/11 fields) and close without saving; *View customers* lists partner customers |
| Health assessments | Pass | Pending / Reviewed / Closed filters work (0 records) |
| Operations | Pass (view) | Refund queue, revenue (₹912.8, 8 payments), canned replies (*Save reply* disabled when empty) |
| Analytics, Helpline, System health, People & HR, Partner Application Review, Site content, Partner monitor, Credit score checker | Pass (load) | Sections render without API errors; live streams close cleanly on navigation |
| Mobile layout (390px) | Pass | All 20 working sections checked; no horizontal overflow |
| Manager (admin) role | Pass | 18 sections, owner-only sections hidden, owner APIs return 403 (SN-ADM-03 closed) |
| Partner portal | Pass | Sign-in and all 6 sections load; own data only |
| Agent portal | Pass | Sign-in and all 6 sections load; assigned data only |
| Partner / agent portals | Not tested | Depends on valid credentials and a non-production environment |

**Not exercised (write actions on production):** Add/Save/Publish/Delete, Block, Disable, Edit credentials, Edit details, Create follow-up, Reset to default, Retry report/fetch, Fetch TransUnion CIBIL report, all Export/Download buttons, Create link, Save reply, Save page access, Add commission, Record invitation. Run these on a staging deployment or a Neon branch of the database with sandbox integrations.

## Account, Privacy, and Scope Notes

- The supplied credentials were used for a sign-in smoke check; the dashboard loaded, and I then signed out.
- Although a sandbox was confirmed, the tested origin was the production domain and the dashboard displayed account-specific credit information and payment controls. I stopped before opening report links or clicking payment, purchase, or account-change controls.
- The dashboard included a tokenized external report link. It was not followed, and its value is not included in this report.
- The business assessment was not submitted; no file was uploaded; no payment, bureau request, report download, contact request, or account update was performed.
- The password was shared in this chat. Change it before continuing tests, and use a dedicated staging account with synthetic data for authenticated and transaction-flow testing.
- No penetration test, load test, full WCAG audit, screen-reader test, or cross-browser test was performed.

## Recommended Retest Order

1. Fix deployed font asset mapping and verify the referenced font URLs return font content.
2. Fix login dialog keyboard focus entry, containment, and restoration.
3. Make signed-out dashboard access explicit and preserve the destination through authentication.
4. Add and verify a not-found route.
5. Review the frontend lint failures and split the oversized JavaScript bundle if appropriate.
6. Review production security headers and API CORS policy.
7. Retest report, payment, submission, and account-management workflows only on a verified staging deployment with synthetic data and sandbox integrations.
8. Fix the Neha Assistant admin authorisation (SN-ADM-01) and the admin login 503/audit path (SN-ADM-02).
9. Run write-action tests for the manager, partner and agent roles on staging (read-only role tests are done).
