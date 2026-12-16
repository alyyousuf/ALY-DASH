# Aly Dashboard

A React, TypeScript, and Vite dashboard with Vercel serverless API routes backed by Supabase.

## Requirements

- Node.js 20.19+ or 22.12+
- A Supabase project
- Vercel for running the `/api` serverless functions

## Local development

1. Install dependencies with `npm ci`.
2. Copy `.env.example` to `.env.local` and set the Supabase project URL and publishable anon key in both the `VITE_` and server-side variables.
3. Apply the SQL migration in `supabase/migrations`.
4. In Supabase Auth, disable public sign-ups and create or invite the dashboard owner. Add that user's UUID to `public.dashboard_admins` from the SQL Editor:

   ```sql
   insert into public.dashboard_admins (user_id)
   values ('<AUTH_USER_UUID>');
   ```

5. Run the project with `vercel dev` so the Vercel API routes are available. `npm run dev` starts only the Vite frontend.

## Checks

- `npm run build` creates the production frontend in `dist`.
- `npm run lint` runs ESLint.

## Deploy to Vercel

Import the GitHub repository into Vercel and use the repository root as the project root. Vercel should detect Vite; use `npm run build` as the build command and `dist` as the output directory. Add `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, `SUPABASE_URL`, and `SUPABASE_ANON_KEY` in the Vercel project settings for each required environment. The anon/publishable key is intended for browser use; never use a service-role key in this application. Never commit `.env.local`.

All application API routes require a valid Supabase session. The included RLS migration restricts dashboard data to users listed in `public.dashboard_admins`; keep public sign-ups disabled and provision users deliberately.
