# Feature Specification: Flight Price Alerts

**Feature Branch**: `001-flight-price-alerts`

**Created**: 2026-05-18

**Status**: Draft

**Input**: User description: "Quero construir um produto que monitora preços de passagens aéreas saindo de São Paulo para destinos que o usuário escolhe. O usuário configura as rotas que quer monitorar, define um limite de preço por rota, e recebe um alerta quando o preço cai abaixo desse limite. O alerta chega via WhatsApp. O produto deve ser simples o suficiente para qualquer pessoa usar, sem precisar mexer em planilhas ou código. Já existe uma versão pessoal funcionando com n8n + Google Sheets + SerpApi + Evolution API, mas quero evoluir para algo que outras pessoas também possam usar, com uma interface amigável para configurar rotas e ver histórico de alertas."

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Route Configuration (Priority: P1)

A user wants to monitor flight prices between two airports of their choice.
They open the app, create an account using their WhatsApp number, and add a route by
selecting the origin airport, the destination airport, entering the maximum price they
are willing to pay, and specifying the travel period they are interested in. The route
becomes active immediately.

**Why this priority**: This is the core interaction of the product. Without it, no
other feature can function. Delivering this alone constitutes an MVP.

**Independent Test**: Can be fully tested by completing the registration flow, adding
one route, and confirming the route appears as active in the user's route list —
without any alert being sent.

**Acceptance Scenarios**:

1. **Given** a new visitor, **When** they enter their WhatsApp number and submit the
   registration form, **Then** they receive an OTP via WhatsApp and must enter it to
   activate their account and access the route configuration screen.
2. **Given** a registered user, **When** they add a route with destination, price limit,
   and travel period, **Then** the route appears in their active routes list.
3. **Given** a registered user, **When** they attempt to add a route with incomplete
   information, **Then** they see a clear inline error identifying what is missing.

---

### User Story 2 - WhatsApp Price Alert (Priority: P2)

A user has at least one active route configured. When the system detects a flight price
below the user's threshold for that route, the user receives a WhatsApp message with
flight details and a direct link to book.

**Why this priority**: This is the product's core value delivery. Without the alert,
the monitoring has no visible effect for the user.

**Independent Test**: Can be tested by triggering a price check for a route where the
current price is below the configured threshold and confirming a WhatsApp message is
received with flight details and a booking link.

**Acceptance Scenarios**:

1. **Given** an active route with a price threshold of R$ 800, **When** the system finds
   a flight at R$ 650, **Then** the user receives a WhatsApp message with airline, price,
   departure date, and booking link.
2. **Given** an active route, **When** the system finds all prices above the threshold,
   **Then** no WhatsApp message is sent.
3. **Given** an active route that already triggered an alert, **When** the system finds
   a price below the threshold again in the next check cycle, **Then** a new WhatsApp
   alert is sent only if it is lower than what was already announced in the last 3 days.

---

### User Story 3 - Alert History (Priority: P3)

A user wants to review all past alerts received for their routes, to understand price
trends and confirm that monitoring is working.

**Why this priority**: Builds user trust and lets them track historical deals without
relying on scrolling through WhatsApp chat history. Not required for MVP.

**Independent Test**: Can be tested by viewing the alert history screen and confirming
it lists past sent alerts with price, date, and route — even without a new alert being
triggered.

**Acceptance Scenarios**:

1. **Given** a user with at least one past alert, **When** they open the alert history
   screen, **Then** they see a chronological list of past alerts with route, price found,
   and date.
2. **Given** a user with no past alerts, **When** they open the alert history screen,
   **Then** they see a clear empty state message (not a blank screen or error).

---

### User Story 4 - Route Management (Priority: P4)

A user wants to edit, pause, or delete a route they previously configured — for example,
when their travel plans change or they are no longer interested in a destination.

**Why this priority**: Required for the product to be self-service long-term. Without
this, users must contact support to change their monitoring.

**Independent Test**: Can be tested by editing a route's price threshold, confirming
the change is saved, then pausing the route and confirming it no longer triggers alerts.

**Acceptance Scenarios**:

1. **Given** an active route, **When** the user changes the price threshold, **Then**
   future price checks use the new threshold.
2. **Given** an active route, **When** the user pauses it, **Then** the route no longer
   triggers alerts but remains visible as paused.
3. **Given** an active route whose outbound date range end date has passed, **When** the
   system runs its next scheduled check, **Then** the route is moved to `expired` status,
   price checks stop, and the user can still view its alert history.
3. **Given** any route, **When** the user deletes it, **Then** the route is removed from
   their account.

---

### Edge Cases

- What happens when a user's WhatsApp number cannot receive messages at alert time?
- What happens when a destination has no available flights for the specified travel period?
- What happens when the price data source returns an error or rate-limits the system?
- How are flights with layovers handled — are they reported alongside direct flights?

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: System MUST allow users to register using their WhatsApp number as the
  primary identifier. Registration MUST include OTP verification: the system sends a
  one-time code via WhatsApp and the user must enter it to confirm ownership of the
  number before the account is activated.
- **FR-002**: Users MUST be able to add a monitored route by specifying: trip type
  (one-way or round-trip), origin city or airport, destination city or airport, maximum
  acceptable price in BRL, and a travel date range (start date + end date). For
  round-trip routes, users MUST also specify a return date range. The system monitors
  all matching flights within those ranges and reports the cheapest option found.
- **FR-003**: System MUST automatically check prices for all active routes on a
  recurring schedule without any user action.
- **FR-004**: System MUST send a WhatsApp message to the user when a monitored route's
  price drops below the configured threshold.
- **FR-005**: WhatsApp alert MUST include: trip type, airline, price found, departure
  date (and return date for round-trip), origin, destination, and a direct booking link.
- **FR-006**: Users MUST be able to view all their active and paused routes in a single
  screen.
- **FR-007**: Users MUST be able to edit a route's price threshold and travel period
  after creation.
- **FR-008**: Users MUST be able to pause or delete any of their monitored routes.
- **FR-011**: System MUST automatically move a route to `expired` status when its
  outbound date range end date passes. Expired routes MUST stop generating price checks.
  Alert history for expired routes MUST be preserved and remain viewable.
- **FR-012**: System MUST enforce a maximum number of simultaneous active routes per
  user based on their plan tier. Users on the free tier MUST be prevented from adding
  routes beyond their limit and shown a clear upgrade prompt. Users on a paid tier MUST
  have a higher (or unlimited) route allowance. Specific limits per tier are defined
  during planning.
- **FR-013**: System MUST present a privacy policy and require explicit consent before
  account creation is completed. Users MUST be able to request permanent deletion of
  their account and all associated personal data at any time, with deletion completed
  within a reasonable period. These requirements reflect LGPD (Lei Geral de Proteção
  de Dados) obligations.
- **FR-009**: Users MUST be able to view the history of alerts sent for their routes.
- **FR-010**: Users MUST be able to select any origin airport when configuring a route;
  the origin is not fixed to any city or country.

### Key Entities

- **User**: WhatsApp number (primary identifier), display name, account status, plan tier (free/paid), consent timestamp (LGPD)
- **Route**: owner (user), trip type (one-way/round-trip), origin (city/airport),
  destination (city/airport), price threshold (BRL), outbound date range,
  return date range (round-trip only), status (active/paused/expired), created date
- **PriceCheck**: associated route, lowest price found, checked at (timestamp)
- **Alert**: associated route, price found, sent at (timestamp), delivery status,
  booking link included

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: A first-time user with no technical background can register and configure
  their first route in under 5 minutes.
- **SC-002**: When a qualifying price is detected, the WhatsApp alert reaches the user
  within 30 minutes of the scheduled check running.
- **SC-003**: Users do not need any external tools — spreadsheets, automation platforms,
  or code — to manage their routes or view their alert history.
- **SC-004**: The product is fully usable on a mobile browser without app installation.
- **SC-005**: Users can manage all routes and review all past alerts from a single
  interface without needing to contact support.

## Assumptions

- Users can select any origin airport; there is no geographic restriction on origin.
- Prices are always displayed and thresholds always set in BRL.
- The product does not process payments or sell tickets; it links to external booking
  platforms for checkout.
- Users must have an active WhatsApp account to receive alerts. Email fallback is out
  of scope for v1.
- User registration is self-service and open; no admin approval is required to start
  monitoring. New accounts start on the free tier.
- The product has two plan tiers (free and paid); specific route limits and pricing
  per tier are defined during planning, not in this spec.
- The interface is a mobile-friendly web application; native iOS/Android apps are out
  of scope for v1.
- Direct flights and connecting flights are both eligible for alerts; the cheapest
  option found is included in the alert.
- Price checks run on a scheduled basis (e.g., every few hours); real-time streaming
  is out of scope.

## Clarifications

### Session 2026-05-18

- Q: Does the system monitor one-way flights, round-trips, or both? → A: Both — user selects trip type (one-way or round-trip) when configuring a route.
- Q: How does the system verify user identity during registration? → A: OTP via WhatsApp — system sends a one-time code to the number being registered; user must confirm before account is activated.
- Q: What happens to a route when its travel date range expires? → A: Automatically moved to `expired` status — price checks stop, alert history preserved, user can still view it.
- Q: Is there a limit on active routes per user? → A: Yes, differentiated by plan — free tier with limited routes, paid tier with higher allowance. Monetization in scope for v1; specific limits defined during planning.
- Q: Does the product need LGPD compliance in v1? → A: Yes — privacy policy + explicit consent at registration, and user-initiated full data deletion available.
