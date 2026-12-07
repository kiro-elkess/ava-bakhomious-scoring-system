# Fr. Bakhomious Class — Q2 Scoring

The interface is a single self-contained `index.html`. It keeps a local copy for resilience and uses the Vercel `/api/state` function to share score actions across devices. Connected clients check for new actions every three seconds.

## Vercel and Neon

1. Import this repository in Vercel with the project root set to the repository root. No frontend build step is required.
2. Add Neon Postgres to the Vercel project through the Vercel Marketplace. The API reads `DATABASE_URL` (or `POSTGRES_URL` / `NEON_DATABASE_URL`) from the project environment.
3. Deploy. The API creates the append-only `q2_score_events` table on its first request; no manual SQL migration is needed.

Scoring, class-wide scoring, weekly banking, resets, store purchases, decoration moves/removals, and student photo changes are saved as ordered database events. Photos and the class roster are included in the public app. This Q2 app is separate from the archived Q1 app.

## Local use

Open `index.html` directly for local-only scoring. For local API development, install dependencies and run `npm run dev` with `DATABASE_URL` configured.
