# NeoFlame — Local Setup Guide

This guide explains how to clone the repository from GitHub and run **NeoFlame** on your own machine using either Docker (recommended) or a manual Node.js setup.

---

## Prerequisites

| Tool                    | Minimum version | Download                                       |
| ----------------------- | --------------- | ---------------------------------------------- |
| Git                     | any             | https://git-scm.com                            |
| Docker Desktop          | 24+             | https://www.docker.com/products/docker-desktop |
| Node.js _(manual only)_ | 22+             | https://nodejs.org                             |
| pnpm _(manual only)_    | 10+             | `npm install -g pnpm`                          |
| MySQL _(manual only)_   | 8.0+            | https://dev.mysql.com/downloads/               |

---

## Option A — Docker (Recommended, ~5 minutes)

Docker spins up both the app and a MySQL database automatically. No manual database setup required.

### 1. Clone the repository

```bash
git clone https://github.com/iaki1206/neoflame.git
cd neoflame
```

### 2. Create your environment file

```bash
cp .env.example .env
```

Open `.env` and set at minimum:

```env
DATABASE_URL=mysql://neoflame:neoflame@db:3306/neoflame
JWT_SECRET=any-random-string-at-least-32-characters-long
```

> **Note:** When using Docker Compose, the database host must be `db` (the service name), not `localhost`.

### 3. Start the application

```bash
docker-compose up --build
```

The first build takes 2–4 minutes. After that:

- App → **http://localhost:3000**
- Database → `localhost:3306` (user: `neoflame`, password: `neoflame`)

### 4. Run database migrations (first time only)

In a second terminal:

```bash
docker-compose exec app sh -c "pnpm db:push"
```

### 5. Stop the application

```bash
docker-compose down          # stop containers (data preserved)
docker-compose down -v       # stop + delete database volume
```

---

## Option B — Manual (Node.js + local MySQL)

Use this if you prefer not to use Docker or already have MySQL installed.

### 1. Clone and install dependencies

```bash
git clone https://github.com/iaki1206/neoflame.git
cd neoflame
pnpm install
```

### 2. Create a MySQL database

```sql
CREATE DATABASE neoflame;
CREATE USER 'neoflame'@'localhost' IDENTIFIED BY 'neoflame';
GRANT ALL PRIVILEGES ON neoflame.* TO 'neoflame'@'localhost';
FLUSH PRIVILEGES;
```

### 3. Create your environment file

```bash
cp .env.example .env
```

Edit `.env`:

```env
DATABASE_URL=mysql://neoflame:neoflame@localhost:3306/neoflame
JWT_SECRET=any-random-string-at-least-32-characters-long
```

### 4. Push the database schema

```bash
pnpm db:push
```

### 5. Start the development server

```bash
pnpm dev
```

App runs at **http://localhost:3000**

---

## Environment Variables Reference

| Variable                      | Required | Description                                             |
| ----------------------------- | -------- | ------------------------------------------------------- |
| `DATABASE_URL`                | **Yes**  | MySQL connection string                                 |
| `JWT_SECRET`                  | **Yes**  | Random secret for session cookies (min 32 chars)        |
| `VITE_APP_ID`                 | No       | NeoFlame OAuth App ID (leave blank = no login required) |
| `OAUTH_SERVER_URL`            | No       | NeoFlame OAuth backend URL                              |
| `VITE_OAUTH_PORTAL_URL`       | No       | NeoFlame login portal URL                               |
| `OWNER_OPEN_ID`               | No       | Owner's NeoFlame user ID                                |
| `BUILT_IN_FORGE_API_URL`      | No       | NeoFlame AI API base URL (LLM, storage)                 |
| `BUILT_IN_FORGE_API_KEY`      | No       | NeoFlame AI API key (server-side)                       |
| `VITE_FRONTEND_FORGE_API_KEY` | No       | NeoFlame AI API key (frontend)                          |
| `VITE_FRONTEND_FORGE_API_URL` | No       | NeoFlame AI API URL (frontend)                          |

> **Important:** The NeoFlame OAuth and AI API variables are only needed if you want to enable user login and LLM features. The core ICS anomaly detection, VoltRuptor simulation, AutoML pipeline, and all charts work without them.

## Features Available Without NeoFlame Credentials

The following features work fully offline with just a MySQL database:

- AutoML Pipeline (model training, SHAP explainability, model history)
- Experiments tracker (save AutoML runs, sync ingested datasets, comparison table with deltas + CSV copy)
- VoltRuptor attack simulation (all 8 attack types)
- TRK25 feature engineering and coverage heatmap
- Attack Taxonomy (36 SWaT attacks, P1–P6 subprocesses)
- Performance Metrics (confusion matrix, ROC curve)
- Comparative Report (SWaT vs HAI 22.04)
- Adaptive Retraining loop
- Settings and Alert Rules

---

## Troubleshooting

**Port 3000 already in use**

```bash
# Find and kill the process using port 3000
lsof -ti:3000 | xargs kill -9
```

**Database connection refused**

- Docker: make sure `docker-compose up` is running and the `db` service is healthy
- Manual: verify MySQL is running with `mysql -u neoflame -p neoflame`

**`pnpm db:push` fails**

- Check that `DATABASE_URL` in `.env` is correct
- Make sure the database and user exist (see Step 2 of Option B)

**White screen / app not loading**

- Check the browser console for errors
- Ensure `NODE_ENV` is set to `development` when running `pnpm dev`

---

## Production Build (without Docker)

```bash
pnpm build          # compiles frontend + backend to /dist
pnpm start          # runs the production server on port 3000
```

---

_For questions or issues, open a GitHub Issue at https://github.com/iaki1206/neoflame/issues_
