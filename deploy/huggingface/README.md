---
title: Water Consumption Prediction API
emoji: 💧
colorFrom: blue
colorTo: indigo
sdk: docker
app_port: 7860
pinned: false
---

# Water Consumption Prediction API

FastAPI backend for the thesis project *Water Consumption Prediction Using
Machine Learning*. Serves the trained regression models in-process and backs the
public prediction form.

Source: https://github.com/camaaj/water-consumption-prediction

## Endpoints

| Method | Path | Auth | Purpose |
|---|---|---|---|
| GET | `/health` | none | Liveness probe |
| GET | `/public/meta` | none | Branches, zones and model metrics for the form |
| POST | `/public/predict` | none | Predict November consumption (20 req/min per IP) |
| POST | `/login` | none | Staff/admin sign-in |
| … | | session token | Dashboard, customers, predictions, reports |

## Required Space secrets

Set these under **Settings → Variables and secrets**:

| Name | Kind | Value |
|---|---|---|
| `DATABASE_URL` | secret | Neon Postgres connection string |
| `ADMIN_PASSWORD` | secret | Password for the first admin account |
| `ADMIN_EMAIL` | secret | Email for that account |
| `APP_ENV` | variable | `production` |
| `CORS_ORIGINS` | variable | The Netlify site URL |
| `FRONTEND_URL` | variable | The same Netlify URL |

`APP_ENV=production` matters: it disables the development admin fallback, which
would otherwise seed a well-known email/password pair that is visible in the
public repository.

## Notes

The Dockerfile clones the GitHub repository at build time, so a **Factory
rebuild** picks up the latest commit on `main`. Model artifacts are pinned to
scikit-learn 1.6.1 — the version they were trained with — and must not be
upgraded, or predictions may drift from the values reported in the thesis.
