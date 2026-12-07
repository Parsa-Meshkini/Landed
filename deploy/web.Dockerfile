# syntax=docker/dockerfile:1.7
# Production web entrypoint: builds ./frontend and serves it with Caddy, which also reverse-
# proxies /api/* to the API on the same origin (decision D1) and manages HTTPS certificates.
# Build context: repo root.   docker build -f deploy/web.Dockerfile .

FROM node:22-alpine AS build
WORKDIR /app
COPY frontend/package.json frontend/package-lock.json ./
RUN npm ci
COPY frontend/ ./
ARG VITE_API_BASE_URL=/api/v1
ARG VITE_STRIPE_PUBLISHABLE_KEY=
ARG VITE_GOOGLE_MAPS_API_KEY=
ARG VITE_UMAMI_WEBSITE_ID=
ENV VITE_API_BASE_URL=$VITE_API_BASE_URL \
    VITE_STRIPE_PUBLISHABLE_KEY=$VITE_STRIPE_PUBLISHABLE_KEY \
    VITE_GOOGLE_MAPS_API_KEY=$VITE_GOOGLE_MAPS_API_KEY \
    VITE_UMAMI_WEBSITE_ID=$VITE_UMAMI_WEBSITE_ID \
    VITE_USE_MOCKS=false
RUN npm run build

FROM caddy:2-alpine
COPY deploy/Caddyfile.prod /etc/caddy/Caddyfile
COPY --from=build /app/dist /srv
