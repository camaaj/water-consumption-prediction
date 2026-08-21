# Deployment Guide

Publishing **Water Consumption Prediction Using Machine Learning**. Free, no
credit card, roughly 15 minutes.

---

## What is deployed

The public prediction form, as a **static site on Netlify**.

The form evaluates the trained model **in the visitor's browser**. The selected
model is Linear Regression, so the whole pipeline is arithmetic: engineer five
numeric features, one-hot encode branch and zone, standard-scale, then take a
dot product with 33 coefficients. Those parameters export to a 3.7 KB file
(`Frontend/src/lib/model.ts`), which is small enough to ship to the client.

That means no API server, no database, and nothing to keep awake.

The staff dashboard (login, customers, reports, activity logs) still needs the
FastAPI backend and Postgres, and runs locally — see *Running the full system
locally* below.

### Why not Vercel, Render or Hugging Face

Each was set up and then ruled out for a concrete, measured reason:

| Option | Why not |
|---|---|
| Vercel | `*.vercel.app` is unreachable from the deployment network. A live site (`swr.vercel.app`) fails to connect while `ui.shadcn.com` — also Vercel, custom domain — returns 200, so the domain is filtered, not the provider. |
| Render | Same: `docs.onrender.com`, a live Render service, fails to connect. Deployed services would be unreachable. |
| Hugging Face Spaces | Docker Spaces require a paid PRO plan. Only static Spaces are free. |

Netlify (`*.netlify.app`) was verified reachable against a live deployment
before being chosen.

`render.yaml` is kept in the repository in case the filtering is ever lifted and
the backend is hosted there.

---

## Deploy the form

1. <https://app.netlify.com> → **Sign up** → **GitHub**
2. **Add new site** → **Import an existing project** → **GitHub**
3. Authorise Netlify, then pick `water-consumption-prediction`
4. `netlify.toml` supplies the build settings; confirm they read:

   | Setting | Value |
   |---|---|
   | Base directory | `Frontend` |
   | Build command | `npm run build` |
   | Publish directory | `out` |

   Base directory is the one that breaks builds if wrong — the app is in
   `Frontend/`, not the repository root.

5. **Deploy**. First build takes 2–4 minutes.
6. **Site configuration → Change site name** to claim your subdomain, e.g.
   `water-consumption-prediction.netlify.app`.

No environment variables are needed. The form has no backend to point at.

### Verify

Open your site and submit **Hodan / Seebiyaano / 12.5 / 14.0**.

Expect **13.10 m³**, status *Normal usage*.

That number is the regression check — it is what the trained scikit-learn 1.6.1
artifacts produce. A different value means the exported parameters drifted from
the model.

---

## Working on another computer

The live site rebuilds itself from GitHub. Netlify watches the `main` branch, so
**pushing is deploying** — there is no separate publish step and no need to
touch the Netlify dashboard.

### One-time setup on the new machine

1. Install [Node.js LTS](https://nodejs.org) (20.9+) and
   [Python 3.12](https://www.python.org/downloads/).
2. Clone and install:

   ```bash
   git clone https://github.com/camaaj/water-consumption-prediction.git
   cd water-consumption-prediction/Frontend
   npm install
   ```

3. Sign in to git as **camaaj** the first time you push — the account that owns
   the repository. Pushing as a different GitHub account fails with
   `403 Permission denied`.

Nothing else transfers: `.env`, `.env.local`, `node_modules/`, `.venv/` and
`Frontend/out/` are all deliberately git-ignored. Recreate the `.env` files from
`.env.example` (see *Running the full system locally*); the deployed form needs
neither.

### The update loop

```bash
git pull                       # start from the live version
# ...edit...
cd Frontend && npm run build    # catch build errors locally, not in Netlify
git add -A
git commit -m "describe the change"
git push
```

Netlify picks up the push within seconds and redeploys in 2–4 minutes. Watch it
under **Deploys** in the Netlify dashboard.

**Always run `npm run build` before pushing.** A TypeScript error fails the
Netlify build, and a failed build leaves the previous version live — so the site
stays up, but your change silently never appears.

### If a deploy breaks the site

Netlify keeps every previous deploy. In **Deploys**, open the last good one and
click **Publish deploy** to roll back instantly. Then fix the problem in git at
your own pace.

### Working on two machines

Always `git pull` before starting. If you edit the same files on both machines
without pulling, the second push is rejected and you have to merge by hand.

For anything risky, work on a branch:

```bash
git checkout -b try-something
git push -u origin try-something
```

Netlify builds a **Deploy Preview** at its own URL, so you can check the change
without touching the live site. Merge to `main` when you are happy.

Note that Deploy Previews inherit the project's visibility setting, which is
currently *Public* for production only — if a preview URL returns 401, that is
why.

## Retraining

If the model is retrained, the browser copy must be regenerated and re-verified:

```bash
python scripts/export_model.py     # rewrites Frontend/src/lib/model.ts
python scripts/verify_parity.py    # 507 cases, browser vs scikit-learn
```

`verify_parity.py` runs the site's own `predict.ts` under Node and compares it
against `ml_engine` case by case, including the edge cases that break naive
ports: a September reading of zero (the growth-rate divide), falling
consumption, unknown categories, and the training column `"Zone_Seebiyaano "`
whose trailing space must be trimmed when matching.

It must print `all match — the browser implementation is exact` before you
deploy. Commit the regenerated `model.ts` alongside the new artifacts.

`export_model.py` refuses to run if the final model is no longer
`LinearRegression`, because a tree-based final model cannot be exported this way
— the browser implementation would have to change too.

---

## Running the full system locally

For the dashboard, or to demonstrate all seven models side by side.

**1. Database** — PostgreSQL running locally, or a free Neon database
(<https://console.neon.tech>).

**2. Configuration** — copy `.env.example` to `.env` in the project root and fill in:

```
DATABASE_URL=postgresql://postgres:yourpassword@localhost:5432/WBP_DB
CORS_ORIGINS=http://localhost:3000
APP_ENV=development
```

**3. Backend**

```bash
cd Backend
python -m venv .venv && .venv/Scripts/activate     # Windows
pip install -r requirements.txt
uvicorn main:app --reload --port 8000
```

Tables create themselves at startup. In development an admin is seeded as
`admin@adt.org` / `password123`.

**4. Frontend**

```bash
cd Frontend
npm install
npm run dev
```

Create `Frontend/.env.local` with `NEXT_PUBLIC_API_URL=http://127.0.0.1:8000`
so the dashboard can reach the API, then open <http://localhost:3000/login>.

> The dependency pins in `Backend/requirements.txt` are deliberate:
> `scikit-learn==1.6.1` is the version the `.joblib` artifacts were trained
> with. A newer scikit-learn unpickles them with an
> `InconsistentVersionWarning` and may return different numbers than the thesis
> reports. Do not upgrade those pins.

---

## Troubleshooting

**Netlify build fails: "no package.json found"**
Base directory is not `Frontend`.

**Netlify build fails: "Page ... is missing generateStaticParams"**
Something added a dynamic route. Static export needs every route known at build
time.

**Form shows the wrong number**
Regenerate and re-verify (see *Retraining*). If `verify_parity.py` passes but
the site is still wrong, the deployed build is stale — trigger a redeploy.

**Dashboard says "Cannot reach server"**
Expected on the public site: only the prediction form is deployed. The dashboard
needs the local backend.

---

## Security notes

The repository is public, so anything committed is readable by anyone.

- The startup seed previously created `admin@adt.org` / `password123` in **plain
  text** on every boot — live admin access for anyone who read the repo. It is
  now bcrypt-hashed and only seeded when `APP_ENV` is not `production`;
  deployments must supply `ADMIN_EMAIL` and `ADMIN_PASSWORD`. Do not remove that
  guard.
- Never commit a real `.env`. `.env.example` holds placeholders only.
- If a database connection string ever reaches GitHub, rotate it — deleting the
  commit is not enough.
- The deployed form sends nothing anywhere: it holds no credentials, makes no
  network calls, and writes to no database.
