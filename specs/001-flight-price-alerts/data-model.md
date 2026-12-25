# Data Model: Flight Price Alerts

**Phase 1 output** — entities, fields, relationships, and state transitions.

---

## Entities

### User

Represents a registered product user, identified by their WhatsApp number.

| Field          | Type       | Constraints                          | Notes                              |
|----------------|------------|--------------------------------------|------------------------------------|
| id             | String     | PK, CUID                             |                                    |
| phone          | String     | UNIQUE, E.164 format                 | Primary identifier                 |
| name           | String?    | Optional                             | Display name                       |
| status         | UserStatus | Default: PENDING_VERIFICATION        | See state transitions below        |
| planTier       | PlanTier   | Default: FREE                        | FREE or PAID                       |
| consentAt      | DateTime?  | Set on OTP confirmation              | LGPD consent timestamp             |
| createdAt      | DateTime   | Auto                                 |                                    |
| updatedAt      | DateTime   | Auto                                 |                                    |

**State transitions (UserStatus)**:
```
PENDING_VERIFICATION → (OTP confirmed) → ACTIVE
ACTIVE → (admin action) → BLOCKED
BLOCKED → (admin action) → ACTIVE
```

---

### OtpCode

Short-lived one-time codes used for WhatsApp-based authentication.

| Field     | Type      | Constraints                    | Notes                              |
|-----------|-----------|--------------------------------|------------------------------------|
| id        | String    | PK, CUID                       |                                    |
| userId    | String    | FK → User.id                   |                                    |
| codeHash  | String    |                                | bcrypt hash of 6-digit plaintext   |
| expiresAt | DateTime  |                                | createdAt + 5 minutes              |
| usedAt    | DateTime? | Set on successful verification |                                    |
| createdAt | DateTime  | Auto                           |                                    |

**Validation rules**:
- Code is invalid if `usedAt IS NOT NULL` (already consumed).
- Code is invalid if `NOW() > expiresAt`.
- Maximum 3 active (unused, non-expired) OTP codes per user at any time; oldest
  is invalidated when a 4th is requested.

---

### Route

Represents a monitored flight route configured by a user.

| Field            | Type        | Constraints              | Notes                                   |
|------------------|-------------|--------------------------|-------------------------------------|
| id               | String      | PK, CUID                 |                                         |
| userId           | String      | FK → User.id, indexed    |                                         |
| tripType         | TripType    |                          | ONE_WAY or ROUND_TRIP                   |
| originCode       | String(3)   | IATA airport code        | e.g. GRU, GIG, BSB                     |
| destinationCode  | String(3)   | IATA airport code        | Must differ from originCode             |
| priceThreshold   | Decimal     | > 0, BRL                 |                                         |
| outboundFrom     | DateTime    |                          | Start of outbound date range            |
| outboundTo       | DateTime    |                          | End of outbound date range              |
| returnFrom       | DateTime?   | Required if ROUND_TRIP   | Start of return date range              |
| returnTo         | DateTime?   | Required if ROUND_TRIP   | End of return date range                |
| status           | RouteStatus | Default: ACTIVE          | See state transitions below             |
| createdAt        | DateTime    | Auto                     |                                         |
| updatedAt        | DateTime    | Auto                     |                                         |

**State transitions (RouteStatus)**:
```
ACTIVE → (user pauses) → PAUSED
PAUSED → (user resumes) → ACTIVE
ACTIVE or PAUSED → (outboundTo < NOW, detected by worker) → EXPIRED
ACTIVE or PAUSED or EXPIRED → (user deletes) → [deleted]
```

**Validation rules**:
- `outboundFrom` MUST be in the future at creation time.
- `outboundTo` MUST be >= `outboundFrom`.
- For ROUND_TRIP: `returnFrom` >= `outboundFrom`; `returnTo` >= `returnFrom`.
- A user on the FREE tier MUST NOT exceed `FREE_TIER_ROUTE_LIMIT` active routes.
- Only ACTIVE routes are included in worker price-check cycles.

---

### PriceCheck

Records the result of a single price-monitoring check cycle for a route.

| Field        | Type     | Constraints        | Notes                                  |
|--------------|----------|--------------------|----------------------------------------|
| id           | String   | PK, CUID           |                                        |
| routeId      | String   | FK → Route.id      |                                        |
| lowestPrice  | Decimal  | BRL                | Cheapest fare found across sampled dates |
| currency     | String   | Default: "BRL"     |                                        |
| checkedAt    | DateTime | Auto               |                                        |
| source       | String   | Default: "serpapi" |                                        |

---

### Alert

Records a WhatsApp alert sent to a user when a price threshold was crossed.

| Field          | Type        | Constraints       | Notes                                   |
|----------------|-------------|-------------------|-----------------------------------------|
| id             | String      | PK, CUID          |                                         |
| routeId        | String      | FK → Route.id     |                                         |
| priceCheckId   | String      | FK → PriceCheck.id |                                        |
| priceFound     | Decimal     | BRL               |                                         |
| airline        | String      |                   |                                         |
| departureDate  | DateTime    |                   | Specific date of cheapest found flight  |
| returnDate     | DateTime?   | Round-trip only   |                                         |
| bookingLink    | String      | URL               |                                         |
| sentAt         | DateTime    | Auto              |                                         |
| deliveryStatus | AlertStatus | Default: SENT     | SENT or FAILED                          |

---

## Enumerations

```
UserStatus:  PENDING_VERIFICATION | ACTIVE | BLOCKED
PlanTier:    FREE | PAID
TripType:    ONE_WAY | ROUND_TRIP
RouteStatus: ACTIVE | PAUSED | EXPIRED
AlertStatus: SENT | FAILED
```

---

## Relationships

```
User ──< Route ──< PriceCheck
User ──< OtpCode
Route ──< Alert
PriceCheck ──< Alert
```

---

## Key Indexes

- `User.phone` — unique; used on every auth lookup.
- `Route.userId` — filtered list queries.
- `Route.status + outboundTo` — worker query to find routes to expire.
- `Alert.routeId + sentAt DESC` — alert history per route.

---

## LGPD Data Deletion Scope

When a user requests account deletion, the following MUST be purged:

1. All `Alert` records linked to the user's routes.
2. All `PriceCheck` records linked to the user's routes.
3. All `Route` records owned by the user.
4. All `OtpCode` records for the user.
5. The `User` record itself.

Deletion is cascading and irreversible. A confirmation step in the UI is required
before the operation proceeds.
