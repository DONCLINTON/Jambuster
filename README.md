# JAM BUSTER

Responsive React and Vite starter for the JAM BUSTER website prototype.

## Included

- Responsive landing page
- Customer, motorcycle rider and professional driver account registration
- Supabase email and password authentication
- Initial account dashboard
- Netlify configuration and single page routing
- Supabase project configuration

## Run on a computer

Install Node.js, open a terminal in this folder, then run:

```bash
npm install
npm run dev
```

Open the local address printed by Vite.

## Supabase configuration

The supplied `.env` file is configured with the project URL and publishable key you provided. The publishable key is designed for use in a browser. Never add a Supabase service role key or database password to this project. Database access must be protected by Row Level Security policies.

For Netlify, add these environment variables in the site settings:

- `VITE_SUPABASE_URL`
- `VITE_SUPABASE_PUBLISHABLE_KEY`

In Supabase Authentication, configure the site URL and allowed redirect URLs for your local development address and deployed Netlify domain.

## Deploy to Netlify

Build command: `npm run build`

Publish directory: `dist`

Connect the GitHub repository to Netlify for automatic deployments. Add the two environment variables above in Netlify before building.

## Important prototype limitations

This is the first website prototype, not a complete dispatch platform. Live rescue booking, provider verification, secure assignment workflows, live GPS tracking, vehicle handover authorization, fare calculation, cash payment recording and admin controls still need implementation and testing. Do not use it for real customer trips until those controls and relevant local legal and insurance requirements have been addressed.

## Three service booking rollout

The booking workflow supports:
- Boda ride
- Professional driver (the driver arranges and pays for their own arrival boda transport; it is not billed to the customer)
- Combined rescue (boda passenger trip plus a separate professional driver vehicle trip)

### Database setup
Run `supabase/migrations/20261230_three_service_booking.sql` in the Supabase SQL Editor after the provider verification migration has been installed.

The migration creates the `jb_*` booking tables and RPC functions. Provider activation is synchronized from `provider_verifications`: only an application marked approved by an administrator creates or activates a matching `jb_providers` record. It does not expose a public provider self-approval function.

### Configure rates before enabling bookings
No sample prices are inserted. The booking page remains disabled until real UGX rates are agreed and inserted by an administrator. Once rates have been decided, add one row per service kind:

```sql
insert into public.jb_rates(kind, base_ugx, per_km_ugx, minimum_ugx)
values
  ('boda', <boda_base>, <boda_per_km>, <boda_minimum>),
  ('driver', <driver_base>, <driver_per_km>, <driver_minimum>);
```

The driver rate covers the professional driving service only. The driver's own transport to pickup is their responsibility.

### Important rollout note
This is an initial booking prototype. Before public launch, test RLS and RPC permissions with separate customer, approved provider, pending provider and administrator accounts; confirm local legal/insurance requirements; and agree operational fares and cancellation rules. The browser GPS share requires the provider to keep the page open.
