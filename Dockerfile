FROM node:22-alpine AS frontend-build
WORKDIR /app/frontend
COPY frontend/package.json frontend/package-lock.json ./
RUN npm ci
COPY frontend/ ./
RUN npm run build

FROM python:3.12-slim AS runtime
ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1

WORKDIR /app/backend

COPY backend/requirements.txt ./
RUN pip install --no-cache-dir -r requirements.txt

COPY backend/ ./
COPY --from=frontend-build /app/frontend/dist /app/frontend/dist
COPY --from=frontend-build /app/frontend/public/docs/BASSA_Constitution.pdf /app/frontend/public/docs/BASSA_Constitution.pdf

RUN python manage.py collectstatic --noinput

EXPOSE 8000

# Two server processes only when Redis connects them. Without it, a change made in
# one would take up to ten seconds to reach people served by the other.
CMD ["sh", "-c", "python manage.py migrate --noinput && python manage.py bootstrap_production && gunicorn config.asgi:application -k uvicorn.workers.UvicornWorker --bind 0.0.0.0:${PORT:-8000} --workers $([ -n \"$REDIS_URL\" ] && echo 2 || echo 1) --timeout 120"]
