# OrderDesk

Sales order book for J.J. Industries: multi-line orders with discount and GST per line, part dispatches, pending-by-party and pending-by-value reports.

- `web/` – the live app. Plain static files (no build step), hosted on Netlify or Vercel. Data and staff logins are in Supabase.
- `supabase/schema.sql` – database tables and access rules. Only emails listed in `od_staff` can sign in and see data.
- `backend/`, `frontend/` – the earlier Emergent version (FastAPI + MongoDB + React), kept for reference only.

`web/config.js` holds the Supabase URL and publishable key. Both are meant to be public; access is enforced by row level security.
