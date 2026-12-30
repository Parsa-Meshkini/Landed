# syntax=docker/dockerfile:1.7
# Landed API image — used by docker-compose (dev) and Render/Railway (prod).

FROM python:3.12-slim AS base
ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PIP_NO_CACHE_DIR=1 \
    PIP_DISABLE_PIP_VERSION_CHECK=1
WORKDIR /app

FROM base AS deps
COPY requirements.lock .
RUN pip install --prefix=/install --require-hashes -r requirements.lock

# CVE-2026-137940: ReportLab needs Pillow but Landed does not use ImageMath.
# Remove the vulnerable extension before copying dependencies into the runtime.
RUN rm /install/lib/python3.12/site-packages/PIL/_imagingmath*.so

FROM base AS runtime
RUN groupadd --system landed && useradd --system --gid landed --home /app landed
COPY --from=deps /install /usr/local
RUN python -c "import importlib.util; assert importlib.util.find_spec('PIL._imagingmath') is None"
COPY --chown=landed:landed . .
USER landed
EXPOSE 8000
HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
    CMD python -c "import urllib.request,sys; sys.exit(0 if urllib.request.urlopen('http://127.0.0.1:8000/api/v1/health', timeout=4).status == 200 else 1)"
# --proxy-headers: trust X-Forwarded-For from the reverse proxy (real client IP for rate limits).
CMD ["sh", "-c", "uvicorn app.main:app --host 0.0.0.0 --port ${PORT:-8000} --workers ${WEB_CONCURRENCY:-2} --proxy-headers --forwarded-allow-ips='*'"]
