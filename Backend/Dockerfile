# Container image for the FastAPI backend (used by Railway).
#
# Serves the API and the ML models in one process — Backend/ml_engine.py loads
# the artifacts in-process, so the standalone Flask service is not deployed.
FROM python:3.12-slim

# libgomp1 is the OpenMP runtime scikit-learn and xgboost link against. Slim
# images omit it and `import xgboost` then fails at startup.
RUN apt-get update \
    && apt-get install -y --no-install-recommends libgomp1 \
    && rm -rf /var/lib/apt/lists/*

ENV PYTHONUNBUFFERED=1 \
    PIP_NO_CACHE_DIR=1

WORKDIR /app

# Copied first so dependency layers survive source-only changes; installing
# scikit-learn, scipy and xgboost takes several minutes.
COPY requirements.txt ./
RUN pip install --no-cache-dir -r requirements.txt

COPY . .

EXPOSE 8000

# Railway injects $PORT at runtime; the shell form expands it, and the default
# keeps `docker run` working locally.
CMD ["sh", "-c", "uvicorn main:app --host 0.0.0.0 --port ${PORT:-8000} --workers 1"]
