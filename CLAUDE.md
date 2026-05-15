# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Architecture

Two independent Node projects living in one repo, plus a CSV-as-source-of-truth:

- **Frontend** (root): Create React App (CRA) — `src/App.js` is a single ~550-line component that owns essentially all UI state (words, filters, favorites, quiz, add-form, view). There is no router; view switching is a `currentView` string (`'words'` | `'chat'`). The only extracted component is `src/components/ChatWithAI.jsx`.
- **Backend** (`backend/`): Express + `mysql2/promise` + `chokidar` + `multer`. Single file: `backend/server.js`.
- **Database**: MySQL 8. The schema is created at runtime by `initializeDatabase()` in `server.js`; `backend/init.sql` is only used by the Docker MySQL container as an entrypoint script for charset/timezone setup.

### Frontend ↔ backend wiring

- The frontend hits `${REACT_APP_API_URL}` (default `http://localhost:5000/api`). Search and category filtering are **server-side** — typing in the search box fires `GET /api/words/search?q=...` (see `searchWords` in `src/App.js`), so the backend must be running for filters to work.
- The AI chat goes through the backend at `POST /api/chat`, which proxies to OpenAI using `OPENAI_API_KEY` from `backend/config.env`. The OpenAI key stays server-side. The `README.md` mentions `REACT_APP_OPENAI_API_KEY` in the frontend `.env`, but the current `ChatWithAI.jsx` implementation does not use it — the backend proxy is the real path. The footer note in `ChatWithAI.jsx` is correct (it refers to `OPENAI_API_KEY` in backend `config.env`).

### Backend gotchas baked into `server.js`

- **`config.env`, not `.env`.** `dotenv` is loaded with `path: './config.env'` and only when the process is started from the `backend/` directory. Running `node backend/server.js` from the repo root will silently miss the env file.
- **Two-stage DB connection.** `initializeDatabase()` opens a temporary connection with no database selected to run `CREATE DATABASE IF NOT EXISTS`, then uses the pool (which targets the named DB). Managed MySQL providers that deny `CREATE DATABASE` are handled by swallowing `ER_DBACCESS_DENIED_ERROR` / `ER_ACCESS_DENIED_ERROR` / `ER_SPECIFIC_ACCESS_DENIED_ERROR`. Don't "simplify" this into a single pooled connection — it will fail on first run when the DB doesn't exist.
- **Route order matters.** `/api/words/search` is defined before `/api/words/category/:category`. Reversing them makes `search` get caught by the `:category` parameter.
- **CSV file watcher.** `chokidar` watches `public/101_words_GRE.csv` (resolved relative to `backend/`, so `../public/...`). On both `add` (initial load) and `change`, `importWordsFromCSV` runs and inserts new rows, skipping case-insensitive duplicates already in the DB. Editing that CSV while the backend is running will re-import it.
- **Manual CSV uploads** land in `backend/uploads/`, get parsed, and are deleted after import. The directory is created at startup if missing.
- **Rate limit**: 100 requests / 15 min per IP on `/api/*` via `express-rate-limit`. Tests or scripts that loop over the API will hit this.
- **No `/api/file-changes` route exists** despite the README claiming one and a `file_changes` table appearing in the README schema. Only the `words` table is created at runtime. Don't trust the README on this point.

### CSV format contract

Header row required: `word,meaning,sentence,category,difficulty`. Both `word` and `meaning` are mandatory per row — rows missing either are skipped with a console log. The parser handles quoted fields with embedded commas but is hand-rolled (not a library), so multi-line quoted values are **not** supported.

## Commands

All commands assume you're in the repo root unless noted.

### Frontend (CRA)

```bash
npm install
npm start              # dev server on :3000, proxies nothing — needs backend on :5000
npm run build          # production build into /build
npm test               # CRA + jest in watch mode
npm test -- --watchAll=false                              # one-shot
npm test -- --watchAll=false --testPathPattern=App        # single test file
```

### Backend

```bash
cd backend
npm install
npm run dev            # nodemon
npm start              # plain node
```

Before first run, create `backend/config.env` (the `setup.sh` script generates a template). Minimum:

```
DB_HOST=localhost
DB_USER=root
DB_PASSWORD=
DB_NAME=gre_words
PORT=5000
OPENAI_API_KEY=         # optional, enables /api/chat
```

### Docker

```bash
cp .env.example .env             # then edit
docker-compose up -d             # mysql + backend + nginx-frontend
docker-compose up -d --build     # rebuild after code changes
docker-compose down -v           # wipe volumes (resets DB)
```

The frontend container serves the built React app via nginx on port 8080 (host) → 80 (container). MySQL is exposed on 3307 to avoid colliding with a host MySQL.

### Python utility

`101_words.py` is unrelated to the running app — it just pretty-prints `101_words_GRE.csv` to stdout. Note it expects the CSV in the current working directory, not `public/`.

## Conventions

- **No TypeScript, no linter beyond CRA defaults**, no Prettier config. Match the existing style (2-space indent, single quotes in JS, double quotes in JSX attributes).
- **No state management library.** Don't introduce Redux/Zustand/etc. for incremental changes — extend the `useState` hooks in `App.js` or lift state into a new component.
- **API base URL is read once at module load** (`const API_BASE_URL = process.env.REACT_APP_API_URL || ...`). Changing `REACT_APP_API_URL` requires restarting `npm start`.
- **Treat `imporvements.md` as a wishlist**, not a spec — it's an unsorted feature backlog, not a roadmap, and contains misspellings in the filename and contents.
- **`public/101_words_GRE.csv` is the seed data.** It's identical to `public/gre_words.csv` in the current tree; the backend only watches the `101_words_GRE.csv` filename.
