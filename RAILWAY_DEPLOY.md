# Deploy to Railway (Postgres + FastAPI backend + React SSR frontend)

Free-tier friendly. Three services in one Railway project, deployed from your
GitHub repo. Everything below has been pre-configured in the code — you just set
variables and click deploy.

> **Prerequisite:** the repo must be on GitHub first (Railway deploys from it).
> If `git push` is blocked, fix auth first (`gh auth login` as the repo owner),
> then push.

---

## 1. Create the project + database

1. Go to <https://railway.app> → sign in with GitHub → **New Project**.
2. **New Project → Deploy from GitHub repo** → pick your repo.
3. In the project, click **New → Database → Add PostgreSQL**. Railway creates it
   and exposes a `DATABASE_URL` variable you can reference.

## 2. Backend service (FastAPI)

1. **New → GitHub Repo** → same repo.
2. Open the service → **Settings**:
   - **Root Directory:** `back end`
   - Start command is picked up automatically from `back end/Procfile`
     (`uvicorn app.main:app --host 0.0.0.0 --port $PORT`).
3. **Variables** tab — add:
   | Key | Value |
   |---|---|
   | `DATABASE_URL` | `${{Postgres.DATABASE_URL}}` *(reference the Postgres service)* |
   | `GROQ_API_KEY` | your Groq key (`gsk_...`) |
   | `FRONTEND_ORIGIN` | `*` *(simplest for a demo; or set to the frontend URL from step 3)* |
   | `RELOAD` | `false` |
4. **Settings → Networking → Generate Domain**. Copy the URL, e.g.
   `https://hcp-backend-production.up.railway.app`.
   Tables are created and demo data is seeded automatically on first boot.
   Verify: open `<backend-url>/api/v1/health` → `{"status":"healthy"}`.

## 3. Frontend service (React SSR)

1. **New → GitHub Repo** → same repo.
2. Open the service → **Settings → Root Directory:** `front end`
   (Railway/Nixpacks runs `npm install` → `npm run build` → `npm start`
   automatically; `npm start` runs the built Node server on `$PORT`).
3. **Variables** tab — add:
   | Key | Value |
   |---|---|
   | `NITRO_PRESET` | `node-server` *(builds a Node server instead of Cloudflare)* |
   | `VITE_API_BASE_URL` | `https://<your-backend-url>/api/v1` *(from step 2.4)* |
4. **Settings → Networking → Generate Domain**. That URL is your live app.

## 4. Wire the two together

- If you set `FRONTEND_ORIGIN=*` on the backend, you're done.
- (Optional, tighter) set the backend's `FRONTEND_ORIGIN` to the frontend's URL and
  redeploy the backend.

Open the frontend URL → **Log Interaction** → try the form and the AI chat.

---

## Notes / troubleshooting

- **`VITE_API_BASE_URL` is baked in at build time.** If you change the backend URL,
  redeploy the frontend so it rebuilds with the new value.
- **Free tier:** Railway gives a limited monthly credit; services pause when it's
  used up. Fine for a few days of demo.
- **Cold seed:** the backend seeds demo data only when the DB is empty (idempotent).
  To reset, drop the tables in the Postgres service and redeploy the backend.
- **No Docker needed** — Railway auto-detects Python and Node via Nixpacks.

## Alternative: deploy without GitHub (Railway CLI)

```bash
npm i -g @railway/cli
railway login                       # opens browser
# backend
cd "back end" && railway up
# frontend
cd "../front end" && railway up
```
Set the same variables in the Railway dashboard as above.
