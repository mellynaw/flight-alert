# Research: Flight Price Alerts

**Phase 0 output** — all NEEDS CLARIFICATION items resolved.

---

## Decision 1: Stack — Frontend + Backend

**Decision**: Next.js 14 (App Router) + TypeScript as unified web layer.

**Rationale**: A single Next.js deployment covers both the UI and the REST API
(via route handlers), reducing the deployment surface to one service. App Router
with React Server Components delivers fast initial page loads on mobile without
a separate static-site build pipeline. TypeScript throughout eliminates a class
of runtime errors in the price-check and OTP logic.

**Alternatives considered**:
- Express.js + React SPA — two separate services, more complex deployment; rejected
  (Constitution III: deploy simplicity).
- Remix — similar capability but smaller ecosystem; no meaningful advantage here.
- Nuxt.js / Vue — would work but adds an unfamiliar paradigm without payoff.

---

## Decision 2: Background Price-Check Worker

**Decision**: Dedicated Node.js process (`src/worker/scheduler.ts`) using
`node-cron`, packaged in the same repository with a separate Dockerfile target.

**Rationale**: Price monitoring must run on a schedule independent of HTTP
requests. `node-cron` has zero additional infrastructure dependencies (no Redis,
no message broker). The worker shares the Prisma client and business logic with
the web layer via `src/lib/`. In production, the worker runs as a second Railway
service pointing at the same PostgreSQL database.

**Alternatives considered**:
- BullMQ + Redis — excellent at scale but adds Redis as a dependency; over-engineered
  for < 10 k routes (Constitution IV).
- Vercel Cron — vendor lock-in; works only if the web layer is also on Vercel.
- n8n (existing) — useful for prototyping but not self-contained; unsuitable for a
  product where scheduling logic must be versioned alongside application code.

**Cadence**: every 3 hours. Configurable via `WORKER_CRON_SCHEDULE` env var.

---

## Decision 3: Database

**Decision**: PostgreSQL 16 + Prisma 5 (ORM + migrations).

**Rationale**: The data model is inherently relational (User → Routes →
PriceChecks → Alerts). Prisma gives type-safe queries and a migration workflow
that fits the "deploy-ready" principle — `prisma migrate deploy` runs on
container startup. PostgreSQL is supported as a managed plugin on Railway at
no extra configuration cost.

**Alternatives considered**:
- SQLite — not suitable for a multi-tenant product with concurrent writes from
  the worker and web layer.
- MongoDB — document model is a worse fit; joins across Route/PriceCheck/Alert
  would require manual aggregation.

---

## Decision 4: SerpApi Date-Range Sampling Strategy

**Decision**: For each active route, sample up to 7 evenly-distributed dates
within the outbound date range per check cycle. For round-trips, sample up to
3 outbound dates × 3 return dates = max 9 SerpApi calls per route.

**Rationale**: The SerpApi Google Flights endpoint (`engine=google_flights`)
requires a specific `outbound_date` — there is no native range query. Checking
every date in a 30-day range would cost 30 calls/route/cycle, which is
prohibitively expensive at scale. Sampling 7 dates (roughly every 4 days)
catches the majority of fare drops while keeping API cost proportional to the
number of active routes.

**Tradeoff**: A price drop on an unsampled date may not trigger an alert until
the next cycle where that date is sampled. Acceptable for a monitoring product
where the alert SLA is "within 30 minutes of the next check cycle", not
real-time.

**Implementation note**: The sampled dates rotate each cycle so that over time
every date in the range is covered.

---

## Decision 5: WhatsApp OTP Authentication

**Decision**: Custom OTP flow via Evolution API. No third-party auth library.

**Flow**:
1. User submits phone number → server generates 6-digit code.
2. Code is hashed (bcrypt) and stored in `otp_codes` table with a 5-minute
   expiry.
3. Plaintext code sent via Evolution API `POST /message/sendText/{instance}`.
4. User submits code → server hashes and compares → marks code as used →
   issues a 7-day JWT in an httpOnly cookie.

**Session**: JWT signed with `AUTH_SECRET` env var, stored in httpOnly + Secure
cookie. `jose` library handles signing/verification (lightweight, no
`jsonwebtoken` native module dependency).

**Re-authentication**: same OTP flow; no password ever stored.

**Alternatives considered**:
- NextAuth.js — adds ~300 KB dependency; OTP-only flow is 80 lines of custom
  code (Constitution IV).
- Auth0 / Clerk — vendor lock-in; phone-OTP plans are paid at scale.
- SMS OTP — adds a second external service; WhatsApp is already the alert
  channel, using it for OTP removes redundancy.

---

## Decision 6: Plan Tiers & Payments

**Decision**: v1 enforces free-tier route limits in application code. Paid
tier is manually assigned by the operator (no in-app payment flow in v1).
Stripe Checkout deferred to v1.1.

**Rationale**: Implementing Stripe Checkout, webhooks, and subscription lifecycle
correctly is a non-trivial scope. For an early product, manual upgrades (operator
sets `planTier = PAID` in the database) avoid this complexity while still allowing
the product to monetize. The upgrade prompt in the UI shows contact information.

**Free tier default**: 2 active routes (configurable via `FREE_TIER_ROUTE_LIMIT`
env var). Paid tier: unlimited (or a higher configurable cap).

---

## Decision 7: Deployment Target

**Decision**: Docker Compose (local dev) → Railway (production, two services).

**Local**: `docker compose up` brings up `web` (Next.js), `worker` (Node cron),
and `postgres`. Single command, under 10 minutes to first run.

**Production (Railway)**:
- Service `web`: built from `Dockerfile` target `web`, exposes port 3000.
- Service `worker`: built from `Dockerfile` target `worker`, no inbound port.
- Plugin: PostgreSQL (managed, connection string injected as `DATABASE_URL`).
- Environment variables managed via Railway dashboard (never in source).

**Alternatives considered**:
- Vercel + PlanetScale — Vercel cron has limitations; PlanetScale deprecated
  free tier; vendor lock-in concerns.
- Fly.io — viable but adds Fly-specific config overhead vs. Railway's simplicity.
- VPS (DigitalOcean) — maximum control but requires manual infra management;
  contradicts Constitution III for a solo project.
