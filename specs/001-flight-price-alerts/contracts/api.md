# API Contracts: Flight Price Alerts

**Base URL**: `/api`
**Format**: JSON request/response bodies.
**Auth**: All routes marked 🔒 require a valid session cookie (`auth_token`).
**Errors**: All errors return `{ "error": "<message>" }` with an appropriate HTTP status.

---

## Auth

### POST /api/auth/request-otp

Initiates registration or login by sending an OTP to the provided WhatsApp number.

**Request**
```json
{ "phone": "+5511999990000" }
```

**Response 200**
```json
{ "message": "OTP sent" }
```

**Response 429** — rate-limited (max 3 OTP requests per number per 15 minutes).

---

### POST /api/auth/verify-otp

Verifies the OTP code and issues a session cookie on success.

**Request**
```json
{ "phone": "+5511999990000", "code": "482910" }
```

**Response 200** — sets `auth_token` httpOnly cookie (7-day expiry).
```json
{ "user": { "id": "...", "phone": "+5511999990000", "name": null, "planTier": "FREE" } }
```

**Response 400** — invalid or expired code.
**Response 401** — code already used.

---

### POST /api/auth/logout 🔒

Clears the session cookie.

**Response 200**
```json
{ "message": "Logged out" }
```

---

## Users

### GET /api/users/me 🔒

Returns the current authenticated user profile.

**Response 200**
```json
{
  "id": "clxxx",
  "phone": "+5511999990000",
  "name": "Ana Silva",
  "planTier": "FREE",
  "activeRouteCount": 2,
  "freeRouteLimit": 3
}
```

---

### PATCH /api/users/me 🔒

Updates the user's display name.

**Request**
```json
{ "name": "Ana Silva" }
```

**Response 200** — returns updated user object (same shape as GET /api/users/me).

---

### DELETE /api/users/me 🔒

Permanently deletes the account and all associated data (LGPD compliance).
Requires confirmation field to prevent accidental deletion.

**Request**
```json
{ "confirm": true }
```

**Response 200**
```json
{ "message": "Account deleted" }
```

---

## Routes

### GET /api/routes 🔒

Returns all routes for the current user (active, paused, and expired).

**Response 200**
```json
{
  "routes": [
    {
      "id": "clxxx",
      "tripType": "ONE_WAY",
      "originCode": "GRU",
      "destinationCode": "LIS",
      "priceThreshold": 2500.00,
      "outboundFrom": "2026-07-01",
      "outboundTo": "2026-07-31",
      "returnFrom": null,
      "returnTo": null,
      "status": "ACTIVE",
      "createdAt": "2026-05-18T00:00:00Z",
      "lastAlertPrice": 1980.00,
      "lastAlertAt": "2026-05-17T14:30:00Z"
    }
  ]
}
```

---

### POST /api/routes 🔒

Creates a new monitored route.

**Request (one-way)**
```json
{
  "tripType": "ONE_WAY",
  "originCode": "GRU",
  "destinationCode": "LIS",
  "priceThreshold": 2500.00,
  "outboundFrom": "2026-07-01",
  "outboundTo": "2026-07-31"
}
```

**Request (round-trip)**
```json
{
  "tripType": "ROUND_TRIP",
  "originCode": "GRU",
  "destinationCode": "LIS",
  "priceThreshold": 3800.00,
  "outboundFrom": "2026-07-01",
  "outboundTo": "2026-07-31",
  "returnFrom": "2026-07-15",
  "returnTo": "2026-07-30"
}
```

**Response 201** — returns created route object.

**Response 400** — validation error (e.g., past date, missing return range for round-trip).

**Response 403** — free-tier route limit reached.
```json
{ "error": "Route limit reached", "limitReached": true, "limit": 3 }
```

---

### GET /api/routes/:id 🔒

Returns a single route with its last 5 alerts.

**Response 200**
```json
{
  "route": { "...same fields as list..." },
  "recentAlerts": [{ "...alert fields..." }]
}
```

**Response 404** — route not found or does not belong to current user.

---

### PATCH /api/routes/:id 🔒

Updates a route's price threshold and/or date ranges. Only allowed for ACTIVE or
PAUSED routes; EXPIRED routes cannot be edited.

**Request** — all fields optional; only provided fields are updated.
```json
{
  "priceThreshold": 2200.00,
  "outboundFrom": "2026-08-01",
  "outboundTo": "2026-08-31"
}
```

**Response 200** — returns updated route object.
**Response 400** — validation error.
**Response 409** — route is EXPIRED and cannot be modified.

---

### PATCH /api/routes/:id/status 🔒

Pauses or resumes a route.

**Request**
```json
{ "status": "PAUSED" }
```
or
```json
{ "status": "ACTIVE" }
```

**Response 200** — returns updated route object.
**Response 409** — cannot change status of an EXPIRED route.

---

### DELETE /api/routes/:id 🔒

Permanently deletes a route and all its price checks and alerts.

**Response 200**
```json
{ "message": "Route deleted" }
```

---

## Alerts

### GET /api/alerts 🔒

Returns alert history for the current user, newest first. Supports pagination.

**Query params**: `?page=1&limit=20&routeId=<optional>`

**Response 200**
```json
{
  "alerts": [
    {
      "id": "clxxx",
      "routeId": "clyyy",
      "route": { "originCode": "GRU", "destinationCode": "LIS", "tripType": "ONE_WAY" },
      "priceFound": 1980.00,
      "airline": "TAP Air Portugal",
      "departureDate": "2026-07-14",
      "returnDate": null,
      "bookingLink": "https://...",
      "sentAt": "2026-05-17T14:30:00Z",
      "deliveryStatus": "SENT"
    }
  ],
  "pagination": { "page": 1, "limit": 20, "total": 47 }
}
```

---

## Health

### GET /api/health

Returns service status. Used by Railway health checks. No auth required.

**Response 200**
```json
{ "status": "ok", "db": "connected", "ts": "2026-05-18T00:00:00Z" }
```
