# Deploying SOCGenie to Vercel

This branch (`vercel-deploy`) makes the existing SOCGenie application deployable on
Vercel **without changing its features or design**: the React/Vite console is served as
static files and the seven existing `/api/*` endpoints run as Vercel Functions on the
same domain.

## What runs where

| Part | On Vercel | Notes |
|---|---|---|
| Console (React + Vite) | Static files from `frontend/dist` | All 11 screens, charts, 3D views, seed demo data |
| `GET /api/health`, `GET /api/ai/status`, `POST /api/auth/login`, `POST /api/ai/chat`, `GET /api/admin/config`, `GET /api/ml/status`, `POST /api/ml/score` | Vercel Functions (`api/**/*.js`) | Thin wrappers around `server/src/app.ts`, compiled to `server/dist` during the build. The same handler still runs locally via `npm run server` |
| Python ML service (FastAPI + scikit-learn) | **Not hosted** | The trained model files are not in the repository. `/api/ml/status` and `/api/ml/score` honestly report "ML service not hosted"; rule-based detection is unaffected |
| LLM provider (OpenRouter / Anthropic) | External service | Optional. Without a key the assistant uses its rule-based fallback and says so |

## Connect the repository to Vercel

1. Vercel dashboard → **Add New… → Project** → import `SargunKaur15/SOCGenie`.
2. **Framework Preset:** *Other*. **Root Directory:** leave empty (repository root).
   Install, build and output settings come from `vercel.json` - do not override them:
   install `npm ci --prefix frontend`, build `npm run build:server --prefix frontend && npm run build --prefix frontend`,
   output `frontend/dist`.
3. **Production Branch:** set to `vercel-deploy` (Settings → Git) until you merge it, or merge it into `main` first.
4. Add the environment variables below (Settings → Environment Variables), then **Deploy**.
5. Project name `socgenie` gives `https://socgenie.vercel.app` if that name is free; otherwise Vercel
   suggests another (you can also add a domain under Settings → Domains).

## Environment variables (set in the Vercel dashboard - never in the repo)

| Variable | Required | Purpose |
|---|---|---|
| `AUTH_SECRET` | **Yes** | Signs session tokens. Without it each function instance invents its own secret and logins fail randomly. Generate: `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"` |
| `DEMO_ANALYST_PASSWORD` | **Yes** | Password for `analyst@socgenie.demo`. If blank, every login is refused (fails closed) |
| `DEMO_ADMIN_PASSWORD` | **Yes** | Password for `admin@socgenie.demo`. **Must differ** from the analyst password, otherwise admin login is disabled |
| `LLM_PROVIDER` | No | `openrouter` or `anthropic`. Blank = rule-based assistant only |
| `OPENROUTER_API_KEY` / `ANTHROPIC_API_KEY` | No | Key for the chosen provider (server-side only; never sent to the browser) |
| `LLM_MODEL` | No | Overrides the provider's default model |
| `ALLOWED_ORIGINS` | No | Extra browser origins (comma-separated). The Vercel production, deployment and branch URLs are allowed automatically |
| `TOKEN_TTL_SECONDS`, `RATE_LIMIT_MAX`, `AI_RATE_LIMIT_MAX`, `PROVIDER_TIMEOUT_MS` | No | Tuning; defaults are fine |

Not needed on Vercel: `PORT`, `SOCGENIE_ML_PORT`, any `VITE_*` variable.

## Demo accounts

* Analyst: `analyst@socgenie.demo`
* Admin: `admin@socgenie.demo`

The login screen's **Demo access** buttons fill the email and the password `socgenie-demo`.
The console opens for any password (the session is client-side, by design), but the backend only issues a
signed token - needed for the live AI assistant and admin config - when the password equals the server's
`DEMO_*_PASSWORD`. To make the demo buttons produce a fully authenticated session, set
`DEMO_ANALYST_PASSWORD=socgenie-demo`; note that this value is visible in the front-end code, so anyone with
the link could use your LLM quota (rate-limited). Keep `DEMO_ADMIN_PASSWORD` secret and type it manually.

## Five-minute demonstration sequence

1. **Login** → Demo access → SOC Analyst. Note the honest start-up checks (database / ML marked unavailable, rules active).
2. **Command Center** - KPI cards, 3D correlation map, timeline and severity charts; top bar shows live service status.
3. **Alerts** - filter by severity/technique, open an alert (evidence, MITRE context), change status, add a note.
4. **Investigation** - evidence chain, correlated alerts, 3D attack path, automated analysis panel.
5. **Incidents** - queue, KPIs, status workflow, notes.
6. **Log Explorer / Detection & ML** - load a sample from the built-in samples, run the seven rules, see alerts and risk scores; Detection & ML explains why live ML scoring is not running.
7. **MITRE ATT&CK** - 3D technique map with observed techniques highlighted.
8. **SOCGenie Assist** - pick an alert, run *Analyze Alert* / *Recommended Response* (labelled rule-based or LLM).
9. **Analytics** and **Settings** (sign in as admin to show the admin configuration view).

## Limitations to state honestly

* **ML scoring is not available online** (model files are not in the repo and a scikit-learn service cannot run on Vercel). The console says so; offline training results and evaluation metrics are in the README.
* **No database**: alerts, incidents and notes live in the browser session and reset on reload. Data shown is seeded demo data plus files you load.
* **Cold starts**: the first API call after idle time can take a few seconds. Open the site and log in a few minutes before presenting.
* **Rate limits are per function instance**, so they are looser than on a single server.
* **Free LLM models are unreliable** (rate-limited or slow at times). SOCGenie falls back to its rule-based assistant and labels the answer accordingly. A paid/Anthropic key is more dependable.
* This is an academic prototype, not a production security product, and no uptime guarantee is made.

## Updating the deployed site

Push to the production branch on GitHub; Vercel rebuilds automatically. Environment-variable changes need a redeploy
(Deployments → ⋯ → Redeploy).
