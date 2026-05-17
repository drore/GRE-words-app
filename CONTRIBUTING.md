# Contributing to GRE Words App

Thanks for thinking about contributing! This is a small open-source vocabulary app, and contributions of every size are welcome — fixing a typo in the README counts.

If you're new to open source, this guide is meant to be enough to get your first PR merged without having to ask. If anything is unclear, **that's a bug in this document** — open an issue and we'll fix it.

## What this project is

A React frontend (Create React App) talking to a small Express + MySQL backend. The two live in the same repo but are independent Node projects:

- **Frontend** at the repo root (`src/`, `public/`).
- **Backend** in `backend/`.
- **Seed data** at `public/101_words_GRE.csv` — the backend watches this file and re-imports on change.

The architecture deep-dive lives in [`CLAUDE.md`](./CLAUDE.md). It's written for AI assistants but reads just as well for humans and covers the non-obvious wiring (server-side search, the `config.env` quirk, route ordering, etc.).

## Run the app locally

You'll need Node.js 18+ and MySQL 8.

```bash
# Frontend (from the repo root)
npm install
npm start                       # serves on http://localhost:3000

# Backend (in a second terminal)
cd backend
npm install

# Create config.env (or run `bash ../setup.sh` from the repo root, which
# generates this for you):
cat > config.env <<'EOF'
DB_HOST=localhost
DB_USER=root
DB_PASSWORD=
DB_NAME=gre_words
PORT=5000
OPENAI_API_KEY=                 # optional, enables /api/chat
EOF
npm run dev                     # nodemon, restarts on change
```

The backend creates the database and tables itself on first run. The frontend talks to it at `http://localhost:5000/api`.

Prefer Docker? `docker-compose up -d` from the repo root brings up MySQL, the backend, and an nginx-served frontend. See [`DOCKER-DEPLOYMENT.md`](./DOCKER-DEPLOYMENT.md).

## Finding something to work on

- Browse [open issues](https://github.com/itsmanudon/GRE-words-app/issues).
- Filter for the [`good first issue`](https://github.com/itsmanudon/GRE-words-app/labels/good%20first%20issue) label if you're new.
- `ROADMAP.md` is a wishlist of features the project would like to grow into — pick anything that excites you.
- If you have an idea that isn't tracked, open a feature request first so we can sanity-check the direction before you build it.

Before starting work, leave a quick comment on the issue saying you'd like to take it. That avoids two people doing the same thing.

## Making a change

1. **Fork** the repo on GitHub.
2. **Clone** your fork: `git clone https://github.com/YOUR-USERNAME/GRE-words-app.git`.
3. **Branch** off `main`: `git checkout -b fix/short-description` or `feat/short-description`.
4. **Make your change.** Keep PRs focused — one issue per PR is ideal.
5. **Test it.** See "Testing" below.
6. **Commit** with a short, imperative message: `Fix CSV export quoting` (not "fixed quoting"). Reference the issue in the body if there is one: `Closes #42`.
7. **Push** to your fork and **open a Pull Request** against `main`. The PR template will prompt you for the details we need.

A maintainer will review, possibly request changes, and merge. We try to respond within a few days.

## Code style

There is intentionally no linter or formatter beyond what Create React App ships with — the bar is "matches the surrounding code". A few project conventions:

- 2-space indentation.
- Single quotes in JS, double quotes in JSX attributes.
- No TypeScript. No state management library — extend the existing `useState` hooks in `App.js` or lift state into a new component.
- Don't introduce big abstractions for small changes. Three similar lines is better than a premature helper.
- Don't add backwards-compatibility shims for code you're replacing. If something is no longer used, delete it.

If you're touching the backend, note that `dotenv` is loaded from `backend/config.env` (not `.env`) and only when the process starts from the `backend/` directory — see `CLAUDE.md` for the full list of gotchas.

## Commit messages

One short imperative line describing what changed, optionally followed by a paragraph on *why*. Skim recent commits with `git log --oneline` for the style. If the change closes an issue, include `Closes #N` in the body so GitHub auto-closes it on merge.

## Testing

```bash
# Frontend tests (CRA + Jest)
npm test                                       # watch mode
npm test -- --watchAll=false                   # one-shot, for CI-like runs
npm test -- --watchAll=false --testPathPattern=App   # single file

# Frontend production build (catches compile errors)
npm run build
```

The backend doesn't have a test suite yet — adding one is a great first contribution. For now, `node -c backend/server.js` will at least catch syntax errors.

For UI changes, please load the app in a browser and exercise the feature you touched. If something isn't easily testable, say so in the PR description rather than leaving it implied.

## Reporting bugs and requesting features

- **Bug?** Open an issue using the [bug report template](./.github/ISSUE_TEMPLATE/bug_report.md). Include reproduction steps — "it broke" is hard to act on.
- **Feature idea?** Open an issue using the [feature request template](./.github/ISSUE_TEMPLATE/feature_request.md). Start with the *problem* you're trying to solve, not the solution.
- **Security issue?** Please don't file a public issue. Reach out privately to the maintainer (see `CODE_OF_CONDUCT.md` for contact).

## Questions

Stuck? Confused? Wondering if your idea fits the project? Open an issue with the question — it's how we keep collective knowledge in the repo instead of in private DMs.

## Code of conduct

By participating in this project you agree to abide by the [Code of Conduct](./CODE_OF_CONDUCT.md). Short version: be kind, assume good faith.

Thanks again for being here.
