# Quickstart: Flight Price Alerts

Get the project running locally in under 10 minutes.

## Prerequisites

- Docker + Docker Compose
- Node.js 20 LTS
- A running Evolution API instance (local or cloud)
- A SerpApi API key

## 1. Clone and install

```bash
git clone <repo-url> flight-alert
cd flight-alert
npm install
```

## 2. Configure environment

```bash
cp .env.example .env
```

Edit `.env`:

```env
# Database (Docker Compose provides this automatically)
DATABASE_URL="postgresql://postgres:postgres@localhost:5432/flightalert"

# Auth
AUTH_SECRET="replace-with-32-char-random-string"

# Evolution API (WhatsApp)
EVOLUTION_API_URL="http://localhost:8080"
EVOLUTION_API_KEY="your-evolution-api-key"
EVOLUTION_INSTANCE="your-instance-name"

# SerpApi
SERPAPI_KEY="your-serpapi-key"

# Worker schedule (default: every 3 hours)
WORKER_CRON_SCHEDULE="0 */3 * * *"

# Plan limits
FREE_TIER_ROUTE_LIMIT=2
```

## 3. Start services

```bash
# Start PostgreSQL
docker compose up db -d

# Run migrations
npx prisma migrate dev

# Start the web app (terminal 1)
npm run dev

# Start the worker (terminal 2)
npm run worker:dev
```

The app is available at `http://localhost:3000`.

## 4. Verify

```bash
curl http://localhost:3000/api/health
# → { "status": "ok", "db": "connected", ... }
```

## Useful commands

| Command | Description |
|---------|-------------|
| `npm run dev` | Next.js dev server with hot reload |
| `npm run worker:dev` | Worker with tsx watch |
| `npm run build` | Production build |
| `npm run worker:start` | Worker in production mode |
| `npx prisma studio` | Visual database browser |
| `npx prisma migrate dev` | Apply pending migrations |
| `npm test` | Run unit tests |
| `docker compose up` | Start all services (web + worker + db) |

## Deploy to Railway

1. Push repo to GitHub.
2. Create a new Railway project, connect the repo.
3. Add a PostgreSQL plugin.
4. Create two services: `web` (Dockerfile target `web`) and `worker` (target `worker`).
5. Set all env vars from `.env.example` in the Railway dashboard.
6. Deploy — migrations run automatically on the web service start.
