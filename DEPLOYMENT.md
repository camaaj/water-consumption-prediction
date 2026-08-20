# Deployment Guide

Deploying **Water Consumption Prediction Using Machine Learning** to free hosting.
Working time is roughly 60–90 minutes; nothing here has a multi-day approval step.

---

## What gets deployed where

| Piece | Host | Free tier | URL you end up with |
|---|---|---|---|
| Next.js frontend | **Vercel** | Free forever, no sleep | `https://<name>.vercel.app` |
| FastAPI backend + ML models | **Render** | Free, sleeps after 15 min idle | `https://<name>.onrender.com` |
| PostgreSQL | **Neon** | Free forever, 0.5 GB | connection string only |

### One change worth knowing about

Locally the system ran as **two** Python processes — FastAPI on `:8000` and a
separate Flask ML service on `:4050` that FastAPI called over HTTP.

In production the models are loaded **in-process** by `Backend/ml_engine.py`, so
only one service is deployed. This matters on a free tier: two sleeping services
would mean FastAPI waking up, calling a *second* sleeping service, and hitting
its 10-second timeout before Flask finished booting.

`Backend/final_project/server.py` is untouched and still runs standalone for
local experiments and demos.

---

## Before you start

Create these three accounts (all free, all support "Sign in with GitHub"):

1. <https://neon.tech>
2. <https://render.com>
3. <https://vercel.com>

Have your GitHub repo pushed and up to date.

---

## Step 1 — Database (Neon)

1. Sign in to Neon → **New Project**.
2. Name it `water-prediction`. Pick the region closest to you
   (`AWS eu-central-1 (Frankfurt)` is the closest to East Africa).
3. On the project dashboard, open **Connection string** and copy the
   **psycopg2 / SQLAlchemy** variant. It looks like:

   ```
   postgresql://neondb_owner:npg_xxxxxxxx@ep-cool-name-123456.eu-central-1.aws.neon.tech/neondb?sslmode=require
   ```

4. Keep it somewhere safe for Step 2. **Treat it as a password** — anyone with
   this string has full access to your data.

> Why Neon and not Render's own Postgres: Render's free database is deleted
> after 30 days. Neon's free tier has no expiry, so your thesis demo does not
> die a month before your defence.

The tables create themselves on first boot — `Base.metadata.create_all()` runs
at startup, so there is no migration step.

---

## Step 2 — Backend (Render)

1. Render dashboard → **New** → **Web Service** → connect your GitHub repo.
2. Render reads `render.yaml` from the repo root and pre-fills most settings.
   Confirm these:

   | Setting | Value |
   |---|---|
   | Root Directory | `Backend` |
   | Runtime | Python |
   | Build Command | `pip install --upgrade pip && pip install -r requirements.txt` |
   | Start Command | `uvicorn main:app --host 0.0.0.0 --port $PORT` |
   | Instance Type | **Free** |
   | Health Check Path | `/health` |

3. Add the environment variables (**Environment** tab). The ones marked
   `sync: false` in `render.yaml` are deliberately not committed:

   | Key | Value |
   |---|---|
   | `PYTHON_VERSION` | `3.12.10` |
   | `APP_ENV` | `production` |
   | `DATABASE_URL` | the Neon string from Step 1 |
   | `ADMIN_EMAIL` | your real email |
   | `ADMIN_PASSWORD` | **a strong password you choose** |
   | `ADMIN_FULLNAME` | your name |
   | `CORS_ORIGINS` | `http://localhost:3000` for now — fixed in Step 4 |

4. **Create Web Service**. First build takes 5–10 minutes (scikit-learn and
   xgboost wheels are large).

5. When it goes live, check it:

   ```
   https://<your-service>.onrender.com/health
   ```

   You should get `{"status":"ok","service":"water-consumption-prediction"}`.

   Then confirm the model is actually loaded:

   ```
   https://<your-service>.onrender.com/public/meta
   ```

   This should list all 7 branches and 21 zones.

6. Copy your `https://<your-service>.onrender.com` URL for Step 3.

---

## Step 3 — Frontend (Vercel)

1. Vercel → **Add New** → **Project** → import the same repo.
2. **Root Directory: `Frontend`** — this is the setting people miss; Vercel
   defaults to the repo root and the build will fail without it.
3. Framework Preset: **Next.js** (auto-detected).
4. Add one environment variable **before** deploying:

   | Key | Value |
   |---|---|
   | `NEXT_PUBLIC_API_URL` | `https://<your-service>.onrender.com` |

   > `NEXT_PUBLIC_*` values are baked in at **build** time, not read at runtime.
   > If you change this later you must **redeploy**, not just restart.

5. **Deploy**. You get `https://<project>.vercel.app`.

### Choosing your subdomain

Vercel → Project → **Settings** → **Domains** → add a `.vercel.app` subdomain.
Anything unclaimed works, e.g. `water-consumption-prediction.vercel.app`. Free,
instant, permanent.

---

## Step 4 — Connect the two (do not skip)

Go back to Render → **Environment** and update:

| Key | Value |
|---|---|
| `CORS_ORIGINS` | `https://<project>.vercel.app` |
| `FRONTEND_URL` | `https://<project>.vercel.app` |

No trailing slash. For several origins, comma-separate them:
`https://a.vercel.app,https://b.vercel.app`.

Save — Render redeploys automatically. Until you do this, the browser blocks
every API call with a CORS error and the site looks broken while the API is fine.

---

## Step 5 — Verify

1. Open `https://<project>.vercel.app/predict`
2. Branch **Hodan** → Zone **Seebiyaano** → September `12.5` → October `14.0`
3. Expect **13.10 m³**, status *Normal usage*, and the seven-model comparison.

   That exact number is the regression check — it is what the pinned
   scikit-learn 1.6.1 artifacts produce. A different number means a dependency
   version drifted.

4. Open `https://<project>.vercel.app/` and log in with the `ADMIN_EMAIL` /
   `ADMIN_PASSWORD` you set in Step 2.

---

## Free-tier behaviour you should plan around

**Render sleeps after 15 minutes of inactivity.** The next request takes
**~50 seconds** while the container boots and loads the models. On the day of
your defence this looks like a broken site.

Two fixes, use both:

1. **Open the site 2–3 minutes before you present.** Simplest and most reliable.
2. **Keep it awake with a scheduled ping.** Free, takes 2 minutes to set up:
   - Go to <https://cron-job.org> (free, no card).
   - New cron job → URL `https://<your-service>.onrender.com/health`
   - Interval: every 10 minutes.

   That is why `/health` exists — it returns instantly and touches neither the
   database nor the models.

**Neon** suspends compute after ~5 minutes idle but resumes in well under a
second. You will not notice it.

**Vercel** never sleeps.

---

## Troubleshooting

**Vercel build fails: "No Next.js version detected"**
Root Directory is not set to `Frontend`. Settings → General → Root Directory.

**Site loads but every action fails; console shows a CORS error**
`CORS_ORIGINS` on Render does not exactly match your Vercel URL. It must include
`https://`, must not have a trailing slash, and must be the domain you actually
opened (a preview URL differs from the production one).

**"Cannot reach the prediction service"**
Usually Render is cold-starting — wait ~50 s and retry. If it persists, open
`/health` directly to separate a backend problem from a frontend one.

**Render build fails on `psycopg2-binary`**
Check `PYTHON_VERSION` is `3.12.10`. Some Python versions have no prebuilt wheel
and the build tries to compile from source.

**Login says "Invalid email" for the admin**
With `APP_ENV=production` no admin is auto-created unless `ADMIN_EMAIL` *and*
`ADMIN_PASSWORD` are both set. Set them and redeploy; the account is created on
the next boot. Check the Render logs for
`[startup] Admin account created for ...`.

**Predictions differ from the thesis numbers**
`Backend/requirements.txt` pins `scikit-learn==1.6.1` deliberately — the
artifacts were trained with it. Unpinning produces an
`InconsistentVersionWarning` and can change outputs. Do not "upgrade" those pins.

**Backend crashes with out-of-memory**
Measured usage is ~193 MB serving the public form and ~225 MB with every model
loaded, against a 512 MB limit, so this should not happen. If it ever does, set
`ML_EXCLUDE_MODELS=random_forest` on Render — that is the 32 MB artifact, and it
is not the selected final model (Linear Regression is).

---

## Security notes

The repository is public, so anything committed is readable by anyone.

- The hardcoded `admin@adt.org` / `password123` seed that used to run on every
  boot is now **development-only**. On a deployed instance (`APP_ENV=production`)
  the admin comes from `ADMIN_EMAIL` / `ADMIN_PASSWORD` and is stored
  bcrypt-hashed. Do not remove that guard — it was live admin access to anyone
  who read the repo.
- Never commit a real `.env`. `.env.example` holds placeholders only.
- If a Neon connection string is ever pushed to GitHub, rotate it in the Neon
  dashboard — deleting the commit is not enough.
- `/public/predict` is unauthenticated and rate-limited to 20 requests per
  minute per IP. It performs no database writes.
