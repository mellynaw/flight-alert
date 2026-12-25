---
description: "Task list for Flight Price Alerts feature implementation"
---

# Tasks: Flight Price Alerts

**Input**: Design documents from `specs/001-flight-price-alerts/`

**Prerequisites**: plan.md ✅ | spec.md ✅ | data-model.md ✅ | contracts/api.md ✅ | research.md ✅

**Tests**: Unit tests for core business logic (OTP, date sampler, price-check). Integration
tests for the API in the Polish phase. No TDD enforced — tests cover logic, not every endpoint.

**Organization**: Tasks grouped by user story for independent implementation and delivery.

## Format: `[ID] [P?] [Story?] Description`

- **[P]**: Can run in parallel (different files, no shared dependencies in flight)
- **[Story]**: Maps task to user story (US1–US4)
- File paths relative to repository root

---

## Phase 1: Setup

**Purpose**: Initialize project, install dependencies, create base configuration files.

- [x] T0X1 Initialize Next.js 14 project with TypeScript and App Router (`npx create-next-app@latest`)
- [x] T0X2 [P] Install core dependencies: `prisma`, `@prisma/client`, `jose`, `bcryptjs`, `zod`, `node-cron`, `tailwindcss`
- [x] T0X3 [P] Create full folder structure per plan.md (`src/app/`, `src/lib/`, `src/worker/`, `prisma/`, `tests/`)
- [x] T0X4 [P] Create `.env.example` with all required variables (DATABASE_URL, AUTH_SECRET, EVOLUTION_API_URL, EVOLUTION_API_KEY, EVOLUTION_INSTANCE, SERPAPI_KEY, WORKER_CRON_SCHEDULE, FREE_TIER_ROUTE_LIMIT)
- [x] T0X5 Create `docker-compose.yml` with three services: `web` (Next.js port 3000), `worker` (Node.js), `db` (PostgreSQL 16)

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: Schema, shared infrastructure, and cross-cutting concerns. No user story work
can begin until this phase is complete.

**⚠️ CRITICAL**: All US1–US4 tasks depend on this phase being done.

- [x] T0X6 Write Prisma schema with all 5 entities and enums (User, OtpCode, Route, PriceCheck, Alert) in `prisma/schema.prisma`
- [x] T0X7 Run initial Prisma migration (`npx prisma migrate dev --name init`) and commit generated files
- [x] T0X8 Create Prisma client singleton in `src/lib/db/client.ts`
- [x] T0X9 [P] Implement JWT session helpers (sign, verify, extract from cookie) in `src/lib/auth/session.ts` using `jose`
- [x] T0X0 [P] Create Zod validation schemas for all API request bodies in `src/lib/validation/schemas.ts`
- [x] T0X1 Create Next.js middleware to verify auth cookie and protect `(app)` routes in `src/middleware.ts`
- [x] T0X2 [P] Implement plan-tier route limit checker in `src/lib/plans/limits.ts` (reads FREE_TIER_ROUTE_LIMIT env var)
- [x] T0X3 [P] Create Evolution API WhatsApp client (sendText wrapper) in `src/lib/whatsapp/client.ts`
- [x] T0X4 [P] Create SerpApi Google Flights REST client in `src/lib/flights/client.ts`
- [x] T0X5 Implement date-range sampling logic (up to 7 evenly-distributed dates per range) in `src/lib/flights/sampler.ts`
- [x] T0X6 [P] Implement GET `/api/health` endpoint in `src/app/api/health/route.ts`
- [x] T0X7 [P] Create API error handler wrapper (catches Zod errors and returns `{ error }` JSON) in `src/lib/api/handler.ts`
- [x] T0X8 Create multi-stage `Dockerfile` with separate `web` and `worker` build targets
- [x] T0X9 [P] Configure Jest (`jest.config.ts`, `tsconfig.test.json`) for unit and integration tests
- [x] T0X0 Write unit test for date-range sampler in `tests/unit/flights/sampler.test.ts`

**Checkpoint**: Foundation ready — all user story work can now begin.

---

## Phase 3: User Story 1 — Route Configuration (Priority: P1) 🎯 MVP

**Goal**: A user can register with WhatsApp OTP, configure a monitored route, and see it active.

**Independent Test**: Register a new account with OTP, add one one-way route with a date range
and price threshold, and confirm it appears as ACTIVE in the routes list — with no alert sent.

### OTP Authentication (US1)

- [x] T0X1 [US1] Implement OTP generation (6-digit code), bcrypt hashing, and expiry logic in `src/lib/auth/otp.ts`
- [x] T0X2 [P] [US1] Implement POST `/api/auth/request-otp` (rate-limited, sends OTP via WhatsApp) in `src/app/api/auth/request-otp/route.ts`
- [x] T0X3 [US1] Implement POST `/api/auth/verify-otp` (verify hash, issue JWT cookie, set consentAt) in `src/app/api/auth/verify-otp/route.ts`
- [x] T0X4 [P] [US1] Implement POST `/api/auth/logout` (clear auth cookie) in `src/app/api/auth/logout/route.ts`
- [x] T0X5 Write unit test for OTP generation, hashing, and expiry in `tests/unit/auth/otp.test.ts`

### User Profile (US1)

- [x] T0X6 [P] [US1] Implement GET + PATCH `/api/users/me` in `src/app/api/users/me/route.ts`

### Routes API (US1)

- [x] T0X7 [US1] Implement GET `/api/routes` (list all user routes, including paused and expired) in `src/app/api/routes/route.ts`
- [x] T0X8 [US1] Implement POST `/api/routes` (create route with plan-tier limit check) in `src/app/api/routes/route.ts`

### UI — Authentication (US1)

- [x] T0X9 [P] [US1] Build login page (WhatsApp number input + LGPD consent checkbox) in `src/app/(auth)/login/page.tsx`
- [x] T0X0 [US1] Build OTP verification page (6-digit code input, resend link) in `src/app/(auth)/verify/page.tsx`

### UI — App Shell and Routes (US1)

- [x] T0X1 [US1] Create protected app layout with bottom navigation (Routes / Alerts / Account) in `src/app/(app)/layout.tsx`
- [x] T0X2 [US1] Build routes list page (cards per route showing origin, destination, status, last alert price) in `src/app/(app)/routes/page.tsx`
- [x] T0X3 [US1] Build route creation form (trip type selector, airport fields, price threshold, date range picker) in `src/app/(app)/routes/new/page.tsx`
- [x] T0X4 [US1] Show free-tier limit banner and upgrade prompt when user has reached max active routes in `src/app/(app)/routes/page.tsx`

**Checkpoint**: User Story 1 fully functional and testable independently (registration + route creation).

---

## Phase 4: User Story 2 — WhatsApp Price Alert (Priority: P2)

**Goal**: The worker detects a price below threshold and sends a WhatsApp alert with flight details.

**Independent Test**: Manually trigger a price check for a route with a known low threshold.
Confirm a WhatsApp message is received with airline, price, departure date, and booking link.

### Worker — Price Check Engine (US2)

- [x] T0X5 [US2] Implement route-expiry job (query ACTIVE/PAUSED routes with past outboundTo, set EXPIRED) in `src/worker/route-expiry.ts`
- [x] T0X6 [US2] Implement core price-check job: fetch sampled prices via SerpApi, persist PriceCheck, compare to threshold, trigger alert if below in `src/worker/price-check.ts`
- [x] T0X7 [US2] Implement alert dispatch: create Alert record, send WhatsApp message via Evolution API client, set deliveryStatus in `src/worker/price-check.ts`
- [x] T0X8 [P] [US2] Handle SerpApi errors and API rate-limit responses (log + skip route, do not crash worker) in `src/lib/flights/client.ts`
- [x] T0X9 [P] [US2] Handle Evolution API send failure (catch error, set Alert.deliveryStatus = FAILED, continue) in `src/lib/whatsapp/client.ts`
- [x] T0X0 [US2] Implement worker scheduler entry point with two cron jobs (price check + expiry) in `src/worker/scheduler.ts`
- [x] T0X1 [P] [US2] Add `worker:dev` and `worker:start` scripts to `package.json`
- [x] T0X2 Write unit test for price-check comparison and alert trigger logic in `tests/unit/worker/price-check.test.ts`

**Checkpoint**: Worker runs on schedule, detects qualifying prices, and delivers WhatsApp alerts.

---

## Phase 5: User Story 3 — Alert History (Priority: P3)

**Goal**: User views a chronological list of all past WhatsApp alerts received across all routes.

**Independent Test**: Open the alert history screen with at least one past alert. Confirm the
list shows route, price, airline, and date. Open with no past alerts and confirm an empty state
message is shown.

### Alerts API and UI (US3)

- [x] T0X3 [P] [US3] Implement GET `/api/alerts` (paginated, optional `?routeId` filter) in `src/app/api/alerts/route.ts`
- [x] T0X4 [US3] Build alert history page with paginated list (route label, airline, price, date) in `src/app/(app)/alerts/page.tsx`
- [x] T0X5 [US3] Add empty state to alert history page (friendly message when no alerts exist) in `src/app/(app)/alerts/page.tsx`

**Checkpoint**: User can review full alert history from the app without checking WhatsApp.

---

## Phase 6: User Story 4 — Route Management (Priority: P4)

**Goal**: User can edit a route's threshold and dates, pause/resume monitoring, delete a route,
and delete their account entirely.

**Independent Test**: Edit a route's price threshold and confirm the next price check uses the
new value. Pause the route and confirm no alert is sent even when price is below threshold.
Delete the route and confirm it disappears from the list.

### Routes Management API (US4)

- [x] T0X6 [P] [US4] Implement GET `/api/routes/:id` (single route with last 5 alerts) in `src/app/api/routes/[id]/route.ts`
- [x] T0X7 [P] [US4] Implement PATCH `/api/routes/:id` (edit threshold and date ranges; reject if EXPIRED) in `src/app/api/routes/[id]/route.ts`
- [x] T0X8 [P] [US4] Implement PATCH `/api/routes/:id/status` (pause/resume; reject if EXPIRED) in `src/app/api/routes/[id]/status/route.ts`
- [x] T0X9 [US4] Implement DELETE `/api/routes/:id` (cascade delete PriceChecks and Alerts) in `src/app/api/routes/[id]/route.ts`
- [x] T0X0 [P] [US4] Implement DELETE `/api/users/me` (LGPD full cascade deletion with `confirm: true` guard) in `src/app/api/users/me/route.ts`

### Route Management UI (US4)

- [x] T0X1 [US4] Build route detail page with edit form (threshold, dates) and status/delete actions in `src/app/(app)/routes/[id]/page.tsx`
- [x] T0X2 [US4] Add delete confirmation dialog (route deletion) in `src/app/(app)/routes/[id]/page.tsx`
- [x] T0X3 [US4] Add account deletion flow with LGPD confirmation dialog in `src/app/(app)/account/page.tsx`

**Checkpoint**: All four user stories independently functional and testable.

---

## Phase N: Polish & Cross-Cutting Concerns

**Purpose**: Documentation, integration tests, security hardening, end-to-end validation.

- [x] T0X4 [P] Write `README.md` covering local setup, environment variables, and Railway deploy steps
- [x] T0X5 Write integration test for full auth flow (request OTP → verify → access protected route) in `tests/integration/api/auth.test.ts`
- [x] T0X6 [P] Write integration test for routes API (create, list, edit, pause, delete) in `tests/integration/api/routes.test.ts`
- [x] T0X7 [P] Write integration test for alerts API (list, paginate, filter by route) in `tests/integration/api/alerts.test.ts`
- [x] T0X8 Security audit: verify OTP rate-limit (max 3/15 min), JWT expiry, httpOnly cookie flags, and Zod validation on all inputs
- [x] T0X9 Validate complete flow end-to-end in a clean Docker environment per `specs/001-flight-price-alerts/quickstart.md`
- [x] T060 [P] Remove all TODO/FIXME comments from production code or convert to linked issues

---

## Dependencies & Execution Order

### Phase Dependencies

- **Setup (Phase 1)**: No dependencies — start immediately.
- **Foundational (Phase 2)**: Depends on Phase 1 completion — blocks all user stories.
- **US1 (Phase 3)**: Depends on Phase 2 — no dependency on US2/US3/US4.
- **US2 (Phase 4)**: Depends on Phase 2 (DB schema, SerpApi + Evolution API clients). Independent of US1 UI but requires Route entity from Phase 2.
- **US3 (Phase 5)**: Depends on Phase 2 (Alerts table) and US2 (alerts must exist to display).
- **US4 (Phase 6)**: Depends on Phase 2 (Route CRUD) and US1 (route list UI to extend).
- **Polish (Phase N)**: Depends on all user story phases being complete.

### User Story Dependencies

- **US1 (P1)**: Can start right after Phase 2 — MVP blocker.
- **US2 (P2)**: Can start after Phase 2 in parallel with US1.
- **US3 (P3)**: Requires US2 complete (alerts must be generated before history is useful).
- **US4 (P4)**: Can start after Phase 2 in parallel with US1 and US2.

### Within Each User Story

- Prisma schema changes → migrate → generate client before using new models.
- API route implementation before UI page that calls it.
- `src/lib/` helpers before the API routes that use them.
- Worker logic before scheduler wires it up.

### Parallel Opportunities

```bash
# Phase 2 — all [P] tasks can run in parallel after T006+T007:
T008, T009, T010, T012, T013, T014, T016, T017, T019

# Phase 3 — after T021 (OTP logic):
T022, T024, T026 can run in parallel
T029 (login UI) can run in parallel with T022

# Phase 4 — after T036 (price-check core):
T038, T039, T041 can run in parallel

# Phase 6 — all route management API endpoints [P]:
T046, T047, T048, T050 can run in parallel
```

---

## Implementation Strategy

### MVP First (User Story 1 Only)

1. Complete Phase 1: Setup
2. Complete Phase 2: Foundational (CRITICAL — blocks everything)
3. Complete Phase 3: User Story 1 (T021–T034)
4. **STOP and VALIDATE**: Register, add a route, confirm it appears as ACTIVE
5. Deploy to Railway and smoke-test the live URL

### Incremental Delivery

1. Phase 1 + Phase 2 → foundation ready
2. Phase 3 (US1) → **MVP**: users can register and configure routes
3. Phase 4 (US2) → **Core value**: alerts arrive via WhatsApp
4. Phase 5 (US3) → alert history visible in-app
5. Phase 6 (US4) → full self-service route management
6. Phase N → polish, tests, security audit

---

## Notes

- `[P]` tasks = different files, no in-flight dependency conflicts
- `[USx]` maps every implementation task to a testable user story slice
- Run `npx prisma generate` after any schema change before starting dependent tasks
- `FREE_TIER_ROUTE_LIMIT` defaults to 2 — override in `.env` for testing higher limits
- The worker and web app share `src/lib/` — changes there affect both processes
- Avoid cross-story file conflicts: T028/T033 write to different files under `src/app/(app)/routes/`
