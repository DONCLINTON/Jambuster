# JAM BUSTER production readiness audit

Audit date: 30 December 2026
Repository: DONCLINTON/Jambuster
Branch reviewed: main

## Executive status

**Not ready for public bookings.** The current booking migration executes, but successful SQL execution does not establish that the booking workflow is safe or matches the agreed product requirements. Do not configure live rates or open public booking until the blockers below are resolved and tested.

The existing provider verification and booking migrations were inspected alongside the booking, trip, provider and verification frontend code.

## Confirmed blockers

### 1. Trip verification is not two-party verification

The current `jb_codes` table stores plaintext start and end codes. Codes are generated with `random()` and are four digits. The customer-facing RLS policy allows the customer to select both codes. The provider's `jb_advance` RPC accepts one code and alone changes the leg to in-progress or completed.

This does not implement the agreed protocol:
- Separate six-digit decimal codes for each participant.
- Each participant sees only their own code and enters the other participant's code.
- Both participants must confirm each phase.
- Separate start and end phases.
- Expiry, single use, replay prevention, rate limits, lockout and auditable reissue.
- An auditable support recovery path.

The current trip page also selects `jb_codes(start_code,end_code)` directly. The provider page calls `jb_advance`. Both client paths must be replaced as part of the same coordinated migration.

### 2. Fare model does not match the agreed commercial model

The current `jb_rates` table applies a base plus per-kilometre formula and rounds fares to UGX 500. That is not the agreed fare policy:
- Boda Hailing: UGX 750/km for a total route up to 4 km; UGX 500/km when the total route is above 4 km.
- Professional driver services: fare negotiated between customer and driver and confirmed by both parties; no fixed per-kilometre driver rate.
- A driver's boda transport to the customer is the driver's own arrangement and expense, not an extra customer charge.

The current booking screen displays a calculated fare for driver services and the database requires configured rates. The fare schema, negotiation state, immutable agreement record and UI must be redesigned together.

### 3. Distance is not road distance

The SQL and browser both estimate distance from coordinates using a straight-line haversine calculation multiplied by 1.3. This is not a reliable road route distance and must not be presented as an actual road-distance fare basis. A routing service and server-side validation/caching strategy are required before distance-based boda pricing is enabled.

### 4. Service taxonomy is stale

The current code exposes `driver`, `boda` and `combined`. The agreed product is:
- Jam Rescue: a professional driver reaches the customer using their own arrival transport, then drives the customer's car alone; the customer arranges their own transport.
- Driver Hailing: hire a professional driver to drive the customer's car outside a traffic-rescue scenario.
- Boda Hailing: request a boda ride.

The legacy `combined` service (a separate boda leg plus driver leg) is not the agreed flagship rescue workflow. The database and UI need a deliberate service taxonomy migration, not a cosmetic label change.

### 5. Database access and RPC review is incomplete

The booking migration grants authenticated users SELECT on all booking tables and relies on RLS. The code table policy exposes both plaintext codes to the customer. Security-definer functions need a complete privilege and state-transition review, including explicit function execute grants, ownership checks, row locking, cross-request isolation and safe search paths.

The current RPC set includes provider release, cancellation, job acceptance, location writes, contact lookup and trip advancement. These must be tested as a coherent state machine. In particular, a provider release after arrival, cancellation races, stale requests, multiple legs and provider concurrency require explicit rules and tests.

### 6. Provider verification needs production hardening

The current provider verification flow supports manual review and private document storage. Before launch:
- Verify every storage policy against cross-user read/write/delete attempts.
- Ensure document links are issued only to authorised administrators and are short-lived.
- Prevent provider type changes or sensitive identity fields from being changed after approval without a controlled re-review.
- Add audit records for every admin decision and status transition.
- Define document retention, deletion, appeal and suspension procedures.
- Verify admin claims are assigned only by a trusted server-side process.

### 7. Frontend workflow exposes legacy assumptions

The current trip UI displays both customer codes, and the provider UI asks for one customer code. The provider UI's stage buttons map directly to the single-party `jb_advance` RPC. The booking UI calculates approximate distance and fares client-side. These are not compatible with the agreed production verification and fare workflows.

## Required target architecture

Build one server-enforced booking and trip state machine shared by all three services. No client should be able to update protected trip states directly.

The verification engine must:
1. Generate independent six-digit decimal secrets using a cryptographically secure source.
2. Store only appropriately protected hashes, never retrievable plaintext.
3. Deliver each participant only their own code through an authorised server response.
4. Require each participant to submit the other participant's code for both start and completion.
5. Lock the booking/leg row during verification and state transition.
6. Enforce expiry, one-time use, attempt limits, rate limiting and replay protection.
7. Record participant, phase, outcome and timestamps in an append-only audit trail.
8. Provide controlled, auditable reissue and support recovery.
9. Remove customer read access to legacy `jb_codes` and retire the old `jb_advance` route safely.

The fare engine must distinguish route-based boda fares from mutually negotiated driver fares. An agreed driver fare must record amount, proposer, proposal time and both confirmations, and must not be unilaterally editable after agreement.

The routing engine must use a road-routing provider and must not trust client-submitted distance or fare values.

## Work already confirmed in the repository

- Supabase Auth is used for accounts.
- Provider identity and permit submissions are stored in a private storage bucket and manually reviewed.
- The booking migration defines provider, rate, request, leg, code and location tables and RPCs.
- The driver online/acceptance checks include provider approval and permit-expiry checks.
- GPS writes are constrained to the current Uganda coordinate bounds.
- The application uses Leaflet/OpenStreetMap for map display and browser GPS.

These are implementation facts, not a claim of production security.

## Next engineering sequence

1. Design the final canonical schema and state machine for the three agreed services.
2. Design the two-party verification, audit and recovery tables/functions.
3. Replace fare and road-distance logic.
4. Audit every RLS policy, table grant, RPC grant and security-definer function.
5. Update booking, provider and trip interfaces to the new contract.
6. Add automated SQL tests for permissions, races, replay, expiry, lockout, fare immutability and lifecycle transitions.
7. Run staging tests with separate customer, rider, driver and administrator accounts.
8. Only then prepare a single ordered production migration and deployment instructions.

## Important operational note

The existing SQL 2 migration was reported as successfully executed in Supabase. This audit does not ask the operator to rerun it. Any replacement migration must account for the live objects it already created and must be tested against a staging copy before production execution.

A source-code audit is not a substitute for live RLS tests, penetration testing, routing-provider validation, Ugandan legal review or insurance/operational readiness.
