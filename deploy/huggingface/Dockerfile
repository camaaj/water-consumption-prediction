# Hugging Face Space (Docker SDK) for the FastAPI backend.
#
# The source is cloned from GitHub at build time rather than committed into the
# Space. Space repos require Git LFS for files over 10 MB, and
# random_forest.joblib is 32 MB — cloning keeps the Space to two small files and
# avoids LFS entirely.
FROM python:3.12-slim

# libgomp1 is the OpenMP runtime that scikit-learn and xgboost link against;
# without it, importing xgboost fails at load time on slim images.
RUN apt-get update \
    && apt-get install -y --no-install-recommends git libgomp1 \
    && rm -rf /var/lib/apt/lists/*

# Spaces run the container as uid 1000.
RUN useradd -m -u 1000 user
USER user
ENV HOME=/home/user \
    PATH=/home/user/.local/bin:$PATH \
    PYTHONUNBUFFERED=1 \
    PIP_NO_CACHE_DIR=1
WORKDIR $HOME/app

ARG REPO_URL=https://github.com/camaaj/water-consumption-prediction.git
ARG REPO_REF=main

# Bump this to force a fresh clone on a normal rebuild. Deliberately not using
# `ADD <github-api-url>` for cache busting: unauthenticated GitHub API calls are
# rate limited to 60/hour per IP, and a shared build server can exhaust that and
# fail the build. Use "Factory rebuild" in the Space to clear the cache instead.
ARG CACHE_BUST=1

RUN git clone --depth 1 --branch $REPO_REF $REPO_URL repo

RUN pip install --no-cache-dir --user -r repo/Backend/requirements.txt

WORKDIR $HOME/app/repo/Backend

# Spaces route external traffic to this port.
EXPOSE 7860

CMD ["uvicorn", "main:app", "--host", "0.0.0.0", "--port", "7860", "--workers", "1"]
