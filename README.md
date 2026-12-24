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
