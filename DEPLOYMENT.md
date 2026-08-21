# Deployment Guide

Deploying **Water Consumption Prediction Using Machine Learning** to free hosting.
Roughly 60–90 minutes of work; nothing here needs a credit card or a multi-day
approval.

---

## Why not Vercel and Render

The obvious choices don't work from the network this project is developed and
demonstrated on. Measured directly:

| Domain | Result |
|---|---|
| `swr.vercel.app` (a live Vercel site) | TCP connection fails |
| `docs.onrender.com` (a live Render service) | TCP connection fails |
| `ui.shadcn.com` (on Vercel, custom domain) | HTTP 200 |

DNS resolves correctly in every case — only the connection to the serving IPs
fails. So `*.vercel.app` and `*.onrender.com` are filtered at the network level,
while the same providers' infrastructure is reachable under other domains.
Deploying there would produce a site that cannot be opened locally.

The hosts below were each verified reachable against a real live deployment.

---

## What goes where

| Piece | Host | Free tier | URL |
|---|---|---|---|
| Next.js frontend | **Netlify** | Free, no sleep | `https://<name>.netlify.app` |
| FastAPI + ML models | **Hugging Face Spaces** | Free, sleeps after 48h idle | `https://<user>-<space>.hf.space` |
| PostgreSQL | **Neon** | Free, 0.5 GB, no expiry | connection string only |

Neon is unaffected by the filtering above — the backend reaches it
server-to-server, never from a local browser.

### One architectural change

Locally the system ran as **two** Python processes: FastAPI on `:8000` and a
separate Flask ML service on `:4050` that FastAPI called over HTTP.

In production the models load **in-process** via `Backend/ml_engine.py`, so only
one service is deployed. On free hosting two sleeping services would mean
FastAPI waking, calling a second sleeping service, and hitting its 10-second
timeout before that one finished booting.

`Backend/final_project/server.py` is unchanged and still runs standalone for
local experiments.

---

## Step 1 — Database (Neon)

1. <https://console.neon.tech> → sign in with GitHub → **New Project**
2. Name `water-prediction`, region **AWS eu-central-1 (Frankfurt)**
3. Copy the **connection string** (psycopg2/SQLAlchemy variant):

   ```
   postgresql://neondb_owner:npg_xxxx@ep-xxxx.eu-central-1.aws.neon.tech/neondb?sslmode=require
   ```

Treat it as a password. Tables create themselves on first boot —
`Base.metadata.create_all()` runs at startup, so there is no migration step.

> Neon rather than Render's Postgres: Render's free database is deleted after 30
> days. Neon's free tier has no expiry.

---

## Step 2 — Backend (Hugging Face Spaces)

1. <https://huggingface.co/join> — create an account (email only)
2. **New Space**:
   - Name: `water-consumption-prediction-api`
   - License: MIT
   - SDK: **Docker** → **Blank**
   - Hardware: **CPU basic (free)**
   - Visibility: **Public**
3. Upload the two files from `deploy/huggingface/` in this repo:
   - `Dockerfile`
   - `README.md`

   Use **Files → Add file → Upload files** in the Space.

4. **Settings → Variables and secrets** — add all six:

   | Name | Kind | Value |
   |---|---|---|
   | `DATABASE_URL` | secret | Neon string from Step 1 |
   | `ADMIN_EMAIL` | secret | your email |
   | `ADMIN_PASSWORD` | secret | a strong password you choose |
   | `APP_ENV` | variable | `production` |
   | `CORS_ORIGINS` | variable | `http://localhost:3000` (fixed in Step 4) |
   | `FRONTEND_URL` | variable | same placeholder |

   **`APP_ENV=production` is load-bearing.** Without it the backend seeds a
   development admin whose credentials are readable in this public repository.

5. The Space builds automatically (5–10 minutes — scikit-learn, scipy and
   xgboost are large wheels). Watch the **Logs** tab for:

   ```
   [startup] Admin account created for <your email>.
   ```

6. Verify:

   ```
   https://<user>-water-consumption-prediction-api.hf.space/health
   https://<user>-water-consumption-prediction-api.hf.space/public/meta
   ```

   `/public/meta` should list 7 branches, 21 zones and
   `"final_model":"Linear Regression"`. That one proves the models actually
   loaded; `/health` alone does not.

The Dockerfile clones this repository at build time rather than committing the
models into the Space — Space repos need Git LFS above 10 MB and
`random_forest.joblib` is 32 MB. To pick up later commits, use
**Settings → Factory rebuild**.

---

## Step 3 — Frontend (Netlify)

1. <https://app.netlify.com> → sign in with GitHub
2. **Add new site** → **Import an existing project** → GitHub → pick the repo
3. `netlify.toml` in the repo root supplies the build settings — confirm:
   - Base directory `Frontend`
   - Build command `npm run build`
   - Publish directory `.next`
4. Before the first deploy, add the environment variable:

   | Key | Value |
   |---|---|
   | `NEXT_PUBLIC_API_URL` | `https://<user>-water-consumption-prediction-api.hf.space` |

   > `NEXT_PUBLIC_*` values are inlined at **build** time. Changing this later
   > requires a **redeploy**, not just a restart.

5. **Deploy**. Then **Site configuration → Change site name** to pick your
   subdomain, e.g. `water-consumption-prediction.netlify.app`.

---

## Step 4 — Connect the two (do not skip)

Back in the Space → **Settings → Variables and secrets**:

| Name | Value |
|---|---|
| `CORS_ORIGINS` | `https://<your-site>.netlify.app` |
| `FRONTEND_URL` | `https://<your-site>.netlify.app` |

No trailing slash. Comma-separate multiple origins. The Space restarts on save.

Until this is done the browser blocks every API call with a CORS error, and the
site looks broken while the API is actually fine.

---

## Step 5 — Verify

1. Open `https://<your-site>.netlify.app/predict`
2. Branch **Hodan**, Zone **Seebiyaano**, September `12.5`, October `14.0`
3. Expect **13.10 m³**, status *Normal usage*, and the seven-model comparison.

   That number is the regression check — it is what the pinned scikit-learn
   1.6.1 artifacts produce. A different value means a dependency drifted.

4. Open `https://<your-site>.netlify.app/` and log in with `ADMIN_EMAIL` /
   `ADMIN_PASSWORD`.

---

## Free-tier behaviour

**Hugging Face Spaces sleep after 48 hours of inactivity** — far friendlier than
Render's 15 minutes. A wake-up takes ~30 seconds. Opening the site the day
before a demo is enough; for extra safety, schedule a free ping to `/health`
every 10 minutes at <https://cron-job.org>. That endpoint exists for exactly
this: it touches neither the database nor the models.

**Neon** suspends compute after ~5 minutes idle but resumes in under a second.

**Netlify** does not sleep.

---

## Troubleshooting

**Netlify build fails: "no package.json found"**
Base directory is not `Frontend`. `netlify.toml` sets it; if the UI overrides it,
fix it under Site configuration → Build & deploy.

**Space build fails importing xgboost**
The image needs `libgomp1` (the OpenMP runtime). It is already in the
Dockerfile — don't remove it.

**Site loads but every action fails; console shows CORS**
`CORS_ORIGINS` does not exactly match the Netlify URL. It needs `https://`, no
trailing slash, and must be the domain you actually opened.

**Login says "Invalid email" for the admin**
With `APP_ENV=production`, no admin is created unless `ADMIN_EMAIL` *and*
`ADMIN_PASSWORD` are both set. Set them, restart, and check the logs for
`[startup] Admin account created for ...`.

**Predictions differ from the thesis numbers**
`Backend/requirements.txt` pins `scikit-learn==1.6.1` deliberately — the
artifacts were trained with it. Unpinning raises `InconsistentVersionWarning`
and can change outputs. Do not upgrade those pins.

**Out of memory**
Measured usage is ~193 MB serving the public form, ~225 MB with every model
loaded. Free Spaces provide 16 GB, so this should never occur. If it somehow
does, set `ML_EXCLUDE_MODELS=random_forest` — that is the 32 MB artifact, and it
is not the selected final model.

---

## Security notes

This repository is public, so anything committed is readable by anyone.

- The old startup seed created `admin@adt.org` / `password123` in **plain text**
  on every boot — live admin access for anyone who read the repo. Credentials
  now come from `ADMIN_EMAIL` / `ADMIN_PASSWORD` and are bcrypt-hashed; the old
  pair survives only as a development fallback when `APP_ENV` is not
  `production`. Do not remove that guard.
- Never commit a real `.env`. `.env.example` holds placeholders only.
- If a Neon connection string ever reaches GitHub, rotate it in the Neon
  dashboard — deleting the commit is not sufficient.
- `/public/predict` is unauthenticated, rate-limited to 20 requests per minute
  per IP, and performs no database writes.
