# Aly Dashboard

A React, TypeScript, and Vite dashboard backed by Supabase and deployed as a static site on GitHub Pages.

## Requirements

- Node.js 20.19+ or 22.12+
- A Supabase project
- A Supabase project with Auth enabled

## Local development

1. Install dependencies with `npm ci`.
2. Copy `.env.example` to `.env.local` and set the Supabase project URL and publishable anon key.
3. Apply the SQL migration in `supabase/migrations`.
4. In Supabase Auth, disable public sign-ups and create or invite the dashboard owner. Add that user's UUID to `public.dashboard_admins` from the SQL Editor:

   ```sql
   insert into public.dashboard_admins (user_id)
   values ('<AUTH_USER_UUID>');
   ```

5. Run `npm run dev`.

## Checks

- `npm run build` creates the production frontend in `dist`.
- `npm run lint` runs ESLint.

## Deploy to GitHub Pages

The workflow in `.github/workflows/pages.yml` builds and deploys the site when changes are pushed to `main`. In the repository's **Settings → Secrets and variables → Actions → Variables**, add:

- `VITE_SUPABASE_URL`
- `VITE_SUPABASE_ANON_KEY`

Then enable **Settings → Pages → Build and deployment → GitHub Actions**. The project is configured for the repository URL `https://alyyousuf.github.io/ALY-DASH/`. The publishable anon key is intended for browser use; never add a service-role key to the site or repository. Never commit `.env.local`.

The database migration restricts reads and writes to authenticated users listed in `public.dashboard_admins`. Apply it before using the live dashboard, disable public sign-ups, and provision the admin deliberately. GitHub Pages serves static files only: link previews load directly in an iframe (some websites block embedding), and the `/api` serverless functions in this repository are not deployed on Pages.

The sign-in screen also offers a guest preview of the interface. Guest mode does not query or modify Supabase data.
