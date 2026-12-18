# AI RFID Library Management System

## Vercel deployment

The React/Vite frontend is deployed to Vercel as a static site. The Flask API
uses SQLite and Server-Sent Events, so host it on a persistent service that
supports a durable disk and long-lived HTTP streams. Do not deploy
`server/library.db` as a Vercel Function database: function files are read-only
outside temporary storage, and local writes are not durable across instances.

1. Deploy this repository to Vercel with the Vite framework preset. The checked
   in `vercel.json` sets `npm run build`, `dist`, and the SPA route fallback.
2. Deploy the Flask service separately with `python server/app.py`, and attach
   persistent storage. Set `LIBRARY_DB_PATH` to a file on that storage.
3. Set `ADMIN_USER` and `ADMIN_PASS` on the API host. Set `FRONTEND_ORIGINS` to
   the exact Vercel production origin and any preview origins that should be
   allowed, separated by commas.
4. Set `VITE_API_BASE_URL` in the Vercel project's Production and Preview
   build environments to the Flask API origin, with no trailing slash. Vite
   embeds this value in the generated frontend bundle.
5. Redeploy after changing `VITE_API_BASE_URL`, then verify `/api/health`, sign
   in, and check the admin RFID event stream against the deployed API.

For local development, leave `VITE_API_BASE_URL` unset and run Flask on port
3001; Vite proxies `/api` requests to it. `FRONTEND_ORIGINS` defaults to local
Vite origins for development.

The frontend remains usable with bundled book data if the API is unavailable,
but sign-in, live inventory, RFID actions, and persistent changes require the
separately hosted API.

## Local development

Run `npm run dev` in one terminal and `python server/app.py` in another. The Vite
server proxies `/api` to Flask on port 3001 when `VITE_API_BASE_URL` is unset.

## Commands

- `npm run build` type-checks and creates the production bundle.
- `npm run lint` runs Oxlint.
- `npm run preview` serves the production bundle locally.
