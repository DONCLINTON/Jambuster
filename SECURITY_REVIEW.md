# JAM BUSTER security and Supabase rollout review

Reviewed against the current GitHub source on 30 December 2026.

## Current Supabase components

- Supabase Auth for account registration, login and password reset.
- `profiles` for account profile information.
- `provider_verifications` for manually reviewed provider applications.
- Private `provider-verification` Storage bucket for identity, selfie and permit uploads.
- `jb_providers`, `jb_rates`, `jb_requests`, `jb_legs`, `jb_codes`, and `jb_locations` for booking and trip workflows.
- Security-definer RPC functions for creating requests, accepting jobs, advancing trip stages, sharing active GPS and retrieving booking contacts.

## Changes made during this review

- Driver online status, open job visibility and job acceptance now require an approved provider record and an unexpired permit.
- GPS writes are restricted to the Uganda service-area coordinate bounds.
- Booking creation rejects blank pickup or destination labels.
- The tracked `.env` file was removed from Git. Keep production configuration in Netlify environment variables and never commit service-role keys or database passwords.

## Supabase work still required

1. Confirm that `20261228_provider_verification.sql` has been run successfully.
2. Run `20261230_three_service_booking.sql` after the provider verification migration.
3. Confirm the current `profiles` table has `id`, `full_name`, and `phone` columns, because the contact RPC uses these fields.
4. Configure approved UGX rows in `jb_rates` only after the operator agrees and publishes the fare calculation.
5. Test with separate customer, rider, driver, pending provider, approved provider and administrator accounts.
6. Confirm the administrator's `app_metadata.role = 'admin'` claim is assigned through a trusted server-side process. Do not let users set their own admin claim.
7. Test private storage access: a provider must not be able to read another provider's documents; only authorised administrators should be able to review them.
8. Agree and implement a retention schedule and scheduled cleanup for old GPS records, rejected applications and identity documents.
9. Before collecting legal acceptance, finalise the legal operator name, physical address, support contacts, retention periods and service/insurance arrangements. Then add versioned user and provider acceptance records.
10. Test cancellation, stale bookings, provider release, permit expiry, code lockout and trip completion before public launch.

## Known limitations and launch blockers

- Permit and ID review is manual. The platform has no direct government database verification integration.
- Browser GPS requires permission, an active page and network access. It is not guaranteed background tracking.
- Vehicle handover currently records a text condition note; timestamped photo evidence and a stronger key custody workflow remain to be implemented.
- No fare rows are seeded. Booking requests remain disabled until real rates are configured.
- The legal pages are working drafts with operator and contact placeholders. They must be reviewed by a Ugandan lawyer before public use.
- A code review is not a substitute for live RLS testing, penetration testing or a legal/insurance review.
