# Fr. Bakhomious Class — Q2 Scoring

The interface is a single-page `index.html` with Vercel API functions. It keeps a local copy for resilience and uses `/api/state` to share score actions across devices. Connected clients check for new actions every three seconds.

## Vercel and Neon

1. Import this repository in Vercel with the project root set to the repository root. No frontend build step is required.
2. Add Neon Postgres to the Vercel project through the Vercel Marketplace. The API reads `DATABASE_URL` (or `POSTGRES_URL` / `NEON_DATABASE_URL`) from the project environment.
3. Deploy. The API creates the append-only `q2_score_events` table on its first request; no manual SQL migration is needed.

## Admin editing access

Add `ADMIN_PASSWORD` as a Vercel project environment variable for Production and Preview, then redeploy. Use a unique, long password and keep it private. Visitors can view scores, photos, the tree, and history without signing in. Only an admin session can change scores, bank weekly points, reset, buy or move decorations, or update student photos. Admin sessions expire after 12 hours and use an HttpOnly, Secure, SameSite cookie. The API rejects score writes without a valid admin session.

The dashboard is read-only until `ADMIN_PASSWORD` is configured and the deployment is refreshed.

Scoring, class-wide scoring, weekly banking, resets, store purchases, decoration moves/removals, and student photo changes are saved as ordered database events. Photos and the class roster are included in the public app. This Q2 app is separate from the archived Q1 app.

## Local use

Use the deployed Vercel URL for shared scoring and admin login. For local API development, install dependencies and run `npm run dev` with `DATABASE_URL` and `ADMIN_PASSWORD` configured.
