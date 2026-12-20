# PDF MASTER

A full-stack PDF conversion and document-management platform: twelve real server-side PDF tools, anonymous or
account-based usage, conversion history, a user dashboard, subscription plans and 24-hour automatic file cleanup.

**PDF MASTER is a product of Emmanuel Darko Programs (Emmanet), founded and led by Emmanuel Darko** — a
final-year Information Technology (IT) student at Pentecost University, Accra, Ghana. See the `/about` page in
the app for the company and founder profile.

- **Frontend:** React 18 + TypeScript + Vite + Tailwind CSS + React Router + Lucide icons (`frontend/`)
- **Backend:** Python 3.11+ / FastAPI + SQLAlchemy 2 + Alembic + Pydantic v2 (`backend/`)
- **Data:** PostgreSQL (SQLite for local dev/tests), Redis + Celery (optional), local disk or any S3-compatible bucket
- **Deployment:** Vercel (frontend) + Render (Docker web service and Celery worker), plus `docker-compose.yml` for local full-stack runs

---

## 1. Features

### Tools (all real processing, no placeholders)

| # | Tool | Slug | What it does |
|---|------|------|--------------|
| 1 | PDF to Text | `pdf-to-text` | Extracts text to TXT or DOCX; OCR mode `auto` / `always` / `never` (auto OCR falls back to Tesseract on image-only pages) |
| 2 | PDF to Word | `pdf-to-word` | Rebuilds an editable DOCX from PyMuPDF text blocks: headings, paragraphs, bold/size detection, ruled tables via `find_tables()`, embedded images, page size and page breaks |
| 3 | PDF to Excel | `pdf-to-excel` | Detects tables with `find_tables()` and writes styled XLSX sheets (`separate` or `combined` mode, optional text fallback when no tables exist) |
| 4 | PDF to PowerPoint | `pdf-to-powerpoint` | Renders each page to a picture slide in PPTX (96–200 DPI, page-size or 16:9 slides, aspect-fit) |
| 5 | PDF to Images | `pdf-to-images` | PNG or JPG at 72–300 DPI with quality control, returned as a ZIP named `<name>_images.zip` |
| 6 | Images to PDF | `image-to-pdf` | Combines ordered JPG/PNG files into one PDF (fit/A4/Letter, orientation, margins, EXIF rotation, transparency flattened to white) |
| 7 | Merge PDF | `merge-pdf` | Merges 2–50 PDFs in the chosen order |
| 8 | Split PDF | `split-pdf` | Splits all pages into single PDFs, or extracts custom ranges (e.g. `1-3, 5, 8-10`), returned as a ZIP |
| 9 | Compress PDF | `compress-pdf` | Low / medium / high compression; reports original size, compressed size and savings; returns the original if it cannot be made smaller |
| 10 | Rotate PDF | `rotate-pdf` | Rotates all or selected pages by 90/180/270 degrees |
| 11 | OCR PDF | `ocr-pdf` | Tesseract OCR producing a searchable PDF, plain TXT, or both in a ZIP (language + DPI options) |
| 12 | Protect PDF | `protect-pdf` | Password-protect with AES-256 and print/copy permissions, or unlock a PDF when the correct password is supplied |

Every tool page has drag-and-drop upload (with multi-file ordering where relevant), per-tool options, upload and
processing progress, result highlights, download, error messages and FAQ content.

### Pages (23 routes)

`/` homepage, `/tools` all tools, 12 tool pages (`/tools/<slug>`), `/login`, `/register`, `/dashboard`,
`/history`, `/settings`, `/pricing`, `/about`, `/privacy`, `/terms`, and a catch-all 404 page. Dashboard, history and
settings are protected routes.

### Platform behaviour

- **Uploads:** drag/drop and file picker, multi-file, real content inspection (PDF header + parse via PyMuPDF,
  image decode via Pillow) rather than trusting file extensions. Default 50 MB per file, configurable up to a hard
  cap of 100 MB; combined-job limit, file-count limit, page limit and conversion timeout are all configurable.
- **Jobs:** every submission gets a UUID capability URL. Anonymous jobs can be polled and downloaded with that UUID;
  jobs owned by a user are only visible to that user (others get 404). Progress is persisted while processing runs.
- **Processing modes:** inline in the API process by default (`USE_CELERY=false`); set `USE_CELERY=true` with
  `REDIS_URL` to dispatch to Celery workers, with automatic fallback to inline processing if the broker rejects a task.
- **Retention:** uploaded and generated files expire after 24 hours (`FILE_RETENTION_HOURS`). A cleanup service
  (`python -m app.workers.cleanup`, the hourly Celery beat schedule, or `cleanup_expired()` called from application
  code) deletes expired storage objects, clears document references and prunes old refresh tokens.
- **Auth:** email + password registration, bcrypt hashing, short-lived JWT access tokens and rotating refresh
  tokens persisted (hashed jti, revocation) in `refresh_tokens`. The frontend axios client transparently refreshes
  expired access tokens once per request.
- **Plans:** Free (25 conversions/month, 50 MB files), Pro and Business seeded into `subscription_plans`; the free
  monthly limit is enforced server-side (HTTP 402 `plan_limit_reached`). Paid-plan checkout is **not** integrated —
  see Known limitations.
- **Security:** sliding-window per-IP rate limiting (HTTP 429 + `Retry-After`), CORS allow-list or regex, optional
  trusted hosts, security headers, path-traversal-safe storage keys, sandboxed download headers (`CSP: sandbox`,
  `X-Content-Type-Options: nosniff`), generic error messages for unexpected failures.
- **Storage:** `local` disk backend (atomic `.part` writes, path containment checks) or `s3` backend via `minio`
  for AWS S3, Cloudflare R2, MinIO, Backblaze B2, etc.

---

## 2. Project structure

```
pdf-master/
├── .env.example              # every backend setting with comments
├── .gitignore
├── .vscode/                  # launch.json (F5 full stack), tasks.json, settings.json, extensions.json
├── docker-compose.yml        # PostgreSQL + Redis + API + Celery worker
├── render.yaml               # Render blueprint (web + worker)
├── README.md
├── backend/
│   ├── Dockerfile            # multi-stage, python:3.11-slim-bookworm, non-root, Tesseract + eng data
│   ├── .dockerignore
│   ├── requirements.txt      # runtime dependencies only
│   ├── requirements-dev.txt  # + pytest, httpx
│   ├── alembic.ini
│   ├── alembic/
│   │   ├── env.py
│   │   └── versions/20261220_2029-837267848daa_initial_schema.py
│   ├── app/
│   │   ├── main.py           # create_app(), middleware, routers, /health
│   │   ├── core/             # config.py, security.py (JWT/bcrypt), rate_limit.py
│   │   ├── database/         # Base, engine/session, get_db
│   │   ├── models/           # User, Document, ConversionJob, ConversionHistory,
│   │   │                     # DownloadRecord, UsageRecord, RefreshToken, SubscriptionPlan
│   │   ├── schemas/          # Pydantic request/response models
│   │   ├── api/              # auth, users, tools, jobs, history, dashboard, plans, health, deps
│   │   ├── services/         # auth, jobs, uploads, plans, cleanup
│   │   ├── processors/       # base, common, registry + 12 tool modules
│   │   ├── storage/          # LocalStorage, S3Storage, key validation
│   │   ├── utils/            # filenames, ZIP builder, PDF/image inspection
│   │   └── workers/          # Celery app/tasks and cleanup CLI
│   └── tests/                # pytest suite with real generated PDFs/images
└── frontend/
    ├── vercel.json           # SPA rewrites + asset caching
    ├── .env.example
    ├── vite.config.ts        # dev proxy /api -> 127.0.0.1:8000, vendor chunks
    ├── tailwind.config.js
    └── src/
        ├── App.tsx, main.tsx
        ├── pages/            # Home, Tools, Tool (generic workspace), Login, Register, Dashboard,
        │                     # History, Settings, Pricing, Privacy, Terms, NotFound
        ├── layouts/          # MainLayout, AuthLayout, DashboardLayout
        ├── components/       # Navbar, Footer, Logo, ToolCard, FaqAccordion, ProtectedRoute, ...
        ├── context/          # AuthContext
        ├── hooks/            # useAuth, useServerInfo, useDocumentTitle
        ├── services/         # api.ts (axios + refresh), pdf.ts (typed API calls)
        ├── utils/            # tools.tsx (TOOL_CONFIGS for all 12 tools), format.ts
        └── styles/index.css  # Tailwind layers + component classes
```

Tool slugs are kebab-case in URLs/configs (`pdf-to-word`) and snake_case in the database (`pdf_to_word`). The
backend normalises both forms on every endpoint (convert, jobs filter, history filter), so either style works.

---

## 3. Quick start (Windows PowerShell)

Prerequisites: Python 3.11+ (tested with 3.11.9 and 3.13.14), Node.js 20+ (tested with 22), npm. Tesseract OCR is
optional and only needed for OCR tools.

```powershell
# 1. Backend
cd pdf-master\backend
py -3.11 -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install -r requirements-dev.txt

# 2. Configure (from the pdf-master root; copy and edit)
Copy-Item ..\.env.example ..\.env
# Local dev without PostgreSQL: leave DATABASE_URL empty (SQLite in backend\var\pdfmaster.db)
# and set AUTO_CREATE_TABLES=true for the first run, or run migrations:
$env:DATABASE_URL = ""
python -m alembic upgrade head
python -m uvicorn app.main:app --reload --port 8000

# 3. Frontend (new terminal)
cd pdf-master\frontend
npm ci
npm run dev
# open http://localhost:5173  (Vite proxies /api and /health to 127.0.0.1:8000)
```

Useful backend commands (from `backend/`):

```powershell
.\.venv\Scripts\python.exe -m pytest -q                 # full test suite
.\.venv\Scripts\python.exe -m alembic upgrade head      # apply migrations
.\.venv\Scripts\python.exe -m app.workers.cleanup       # delete expired files/tokens once
.\.venv\Scripts\python.exe -m celery -A app.workers.celery_app.celery_app worker --loglevel=info --concurrency=2
```

Useful frontend commands (from `frontend/`):

```powershell
npm run dev          # Vite dev server
npm run build        # tsc --noEmit && vite build -> dist/
npm run preview      # serve dist/ locally
npm run typecheck    # TypeScript only
```

### Run in VS Code

The repository ships a `.vscode/` folder (`launch.json`, `tasks.json`, `settings.json`, `extensions.json`).

1. **File → Open Folder…** and select the `pdf-master` folder (not the parent directory). Accept the prompt to
   install the recommended extensions (Python, Python Debugger, Tailwind CSS IntelliSense).
2. Press **F5** and pick **“Full stack: Backend + Frontend”**. This runs `backend: migrate`, starts Uvicorn under
   the debugger on `http://127.0.0.1:8000` (the API docs open automatically), starts the Vite dev server on
   `http://localhost:5173` and opens Edge on the app.
3. Prefer no debugger? Press **Ctrl+Shift+B** (task **`dev: servers`**) to start both dev servers in dedicated
   terminal panels. Individual tasks (`backend: migrate`, `backend: dev server`, `frontend: dev server`,
   `test: backend`, `build: frontend`) are available via **Terminal → Run Task…**.
4. Breakpoints in `backend/app/**` work with the backend launch config; the frontend launch config maps Edge
   sources to `frontend/src`. The Python interpreter and pytest discovery are preconfigured in
   `.vscode/settings.json` (tests also appear in the Testing sidebar).

The `.vscode` files use Windows virtual-environment paths (`backend/.venv/Scripts/python.exe`); on macOS/Linux
change them to `${workspaceFolder}/backend/.venv/bin/python`.

### OCR locally

OCR tools need the Tesseract binary and the `eng` language data. The Docker image installs them automatically.
On Windows, install Tesseract (e.g. `winget install UB-Mannheim.TesseractOCR` or the UB Mannheim installer) and
either add it to `PATH` or set `TESSERACT_CMD=C:\Program Files\Tesseract-OCR\tesseract.exe` in `.env`. The API
reports availability in `GET /api/v1/tools` (`limits.ocr_available`) and the OCR page shows a notice when the
binary is missing.

---

## 4. Environment variables

All settings are read from environment variables or `.env` (see `.env.example` for the full annotated list).

| Variable | Default | Notes |
|----------|---------|-------|
| `ENVIRONMENT` | `development` | `production` requires `SECRET_KEY` ≥ 32 chars and enables HSTS |
| `SECRET_KEY` | – | JWT signing key; generate with `python -c "import secrets; print(secrets.token_urlsafe(48))"` |
| `FRONTEND_URL`, `CORS_ORIGINS`, `CORS_ORIGIN_REGEX`, `TRUSTED_HOSTS` | localhost origins, `*` | CORS/trusted-host controls |
| `DATABASE_URL` | empty → SQLite `var/pdfmaster.db` | `postgres://` / `postgresql://` are normalised to `postgresql+psycopg://` |
| `AUTO_CREATE_TABLES` | `false` | `true` only for quick local runs; production uses Alembic |
| `STORAGE_BACKEND` | `local` | `local` or `s3` |
| `STORAGE_LOCAL_PATH` | `var/storage` | used by the local backend |
| `S3_ENDPOINT`, `S3_ACCESS_KEY`, `S3_SECRET_KEY`, `S3_BUCKET`, `S3_REGION`, `S3_SECURE` | – | required when `STORAGE_BACKEND=s3` |
| `USE_CELERY`, `REDIS_URL`, `CELERY_BROKER_URL`, `CELERY_RESULT_BACKEND` | `false`, – | `USE_CELERY=true` requires `REDIS_URL` |
| `MAX_UPLOAD_MB` / `MAX_UPLOAD_MB_LIMIT` | `50` / `100` | per-file limit cannot exceed the hard limit (100) |
| `MAX_TOTAL_UPLOAD_MB`, `MAX_FILES_PER_JOB`, `MAX_PAGES_PER_DOCUMENT` | `200`, `50`, `500` | job-level limits |
| `CONVERSION_TIMEOUT_SECONDS`, `RATE_LIMIT_PER_MINUTE`, `FILE_RETENTION_HOURS` | `180`, `120`, `24` | processing timeout, rate limit, retention |
| `TESSERACT_CMD`, `OCR_DEFAULT_LANGUAGE`, `OCR_MAX_DPI` | `tesseract`, `eng`, `300` | OCR configuration |

Frontend (`frontend/.env`): `VITE_API_URL` (backend origin; empty in local dev to use the Vite proxy),
optional `VITE_BILLING_URL` / `VITE_SALES_EMAIL` for paid-plan buttons.

No credentials are hard-coded in the repository.

---

## 5. API overview

Base URL: `/api/v1` (OpenAPI UI at `/docs`, health at `/health` and `/api/v1/health`).

| Method | Path | Auth | Purpose |
|--------|------|------|---------|
| POST | `/auth/register` | – | Create account, returns access + refresh tokens |
| POST | `/auth/login` | – | Sign in |
| POST | `/auth/refresh` | refresh token | Rotate refresh token, new token pair |
| POST | `/auth/logout` | refresh token | Revoke refresh token |
| GET | `/auth/me` | access | Current user (bootstrap) |
| GET/PATCH | `/users/me` | access | Read/update profile (name, email) |
| POST | `/users/me/password` | access | Change password (revokes all sessions) |
| GET | `/tools` | – | Tool metadata + live limits (`ocr_available`, sizes, retention) |
| POST | `/tools/{tool}/convert` | optional | Multipart `files` + JSON `options`; returns a job (completed inline or queued) |
| GET | `/jobs`, `/jobs/{id}` | optional / capability | List own jobs; fetch job status/progress/result |
| GET | `/jobs/{id}/download` | optional / capability | Stream result with `Content-Disposition`; records download + usage |
| GET | `/history` | access | Paginated history with `status`, `tool`, `search` filters |
| GET | `/dashboard` | access | Totals, monthly usage, storage used, tool usage, recent items |
| GET | `/plans` | – | Subscription plans |

Error responses use `{"detail": "..."}` (validation errors add an `errors` array). Tool errors carry codes such as
`invalid_page_range`, `incorrect_password`, `already_encrypted`, `ocr_unavailable`, `no_tables`, `plan_limit_reached`.

---

## 6. Testing and verification results

Measured on 2026-12-20 on Windows (Python 3.13.14 dev venv, Node 22.23.4).

### Backend test suite

```
cd backend && .venv\Scripts\python.exe -m pytest -q
81 passed, 3 skipped, 1 warning in 48.04s  # Tesseract not installed (OCR success tests skip automatically)
```

With a Tesseract binary available (`TESSERACT_CMD` set), the suite ran with **0 skipped** — 80 passed at the
time of that run, before the four regression tests described below were added. The three OCR success tests are
unchanged and do not depend on any of those additions.

- `tests/test_health_tools.py` – health, tool discovery, limits, auth-required endpoints.
- `tests/test_auth.py` – registration, duplicate email, login, refresh rotation/reuse, logout, profile and
  password change, anonymous capability URLs, dashboard/history/job filters, kebab-case slug round-trip.
- `tests/test_conversions.py` – every tool exercised with real generated PDFs/images, checking output bytes
  (DOCX paragraphs/tables/images, XLSX sheets/cells, PPTX slides, ZIP contents, rotated pages, compressed size,
  AES-256 encryption with correct/incorrect password, page ranges).
- `tests/test_errors_security.py` – content validation, size/count/page limits, path traversal, expired downloads
  (410), cleanup, plan limit (402), CORS, rate limiting (429), client-IP resolution.

**Bugs found in review and fixed (each with a regression test):**

| Bug | Fix |
|-----|-----|
| Rotate PDF → "Selected pages" from the web UI always failed: the UI sends `{"pages": "custom", "page_range": "1-3"}`, the backend only parsed `{"pages": "1-3"}` | `processors/rotate.py` accepts both forms (`test_rotate_pdf_custom_selection_from_web_ui`) |
| Rate limiter and audit IP trusted the left-most `X-Forwarded-For` value from any caller, so a direct client could bypass the 120 req/min limit by rotating the header | New `app/core/net.py`: forwarding headers are only honoured when the socket peer is loopback/private (our reverse proxy), and the right-most proxy-appended entry is used (`test_client_ip_*`, `test_rate_limiter_returns_429_after_limit`) |
| PDF to Excel, combined layout: two tables on one page both received the cumulative table number, and the sheet's frozen header jumped to the last table | `processors/excel.py` numbers each table individually and freezes only the first header (`test_pdf_to_excel_combined_mode_numbers_each_table`) |
| History page could get stuck on an empty page after results expired while it was open | `HistoryPage.tsx` re-clamps to the new last page when the requested page is past the end |
| `pdf-to-text` had a dead `ocr_mode` ternary and passed the raw configured OCR language to Tesseract without validation | `processors/text.py` uses `ocr_mode` directly and validates the language like OCR PDF does |

**OCR verification:** Tesseract is not installed system-wide on this machine, so the official UB Mannheim Windows
build (`tesseract-ocr-w64-setup-5.4.0.20240606.exe`, SHA-256 verified against the winget manifest) was unpacked
into a temporary directory and pointed to with `TESSERACT_CMD`. With that binary the full suite passes with
**0 skipped**, including `test_ocr_pdf_txt`, `test_ocr_pdf_searchable_pdf`,
`test_ocr_pdf_both_outputs_in_zip`, `test_ocr_pdf_invalid_language_is_rejected`,
`test_pdf_to_text_never_ocr_on_image_only_pdf_fails_cleanly` and `test_pdf_to_text_auto_ocr_on_scanned_pdf`
(auto-OCR fallback on an image-only PDF produces real text). Without a Tesseract binary the three OCR success
tests skip, `ocr_available` is reported as `false`, and OCR requests fail cleanly with `ocr_unavailable`. The
Dockerfile installs `tesseract-ocr` + `tesseract-ocr-eng`, so the same tests run in the image without changes.

### Frontend build

```
cd frontend && npm run build
dist/index.html                   1.03 kB | gzip:  0.53 kB
dist/assets/index-jVfknUAm.css   61.21 kB | gzip: 10.23 kB
dist/assets/icons-BjAPvTt0.js    26.57 kB | gzip:  5.21 kB
dist/assets/react-Br3go-eD.js   165.00 kB | gzip: 53.95 kB
dist/assets/index--HmnBD8A.js   245.86 kB | gzip: 69.69 kB
```

TypeScript compiles with `tsc --noEmit` as part of the build (0 errors).

### Browser end-to-end check

A scripted headless Edge 159 session (Chrome DevTools Protocol) against the running dev stack passed **20/20**
checks with **0 console errors** and **0 failed API responses**: homepage hero headline and 12 tool links, All
Tools page, all 12 tool pages rendering a dropzone, registration through the form, dashboard, uploading
`sample-report.pdf` on `/tools/pdf-to-text` and completing the conversion in the UI, download initiation
(`Browser.downloadWillBegin` fired with `sample-report.txt`; the download endpoint returned 200 with the expected
content and `Content-Disposition`), history listing with resolved tool name, history tool filter, settings
profile, pricing/privacy/terms/login/404 pages and the protected-route redirect.

Note: this headless environment cancels every download at 0 bytes (also confirmed with a plain link, independent
of the app), so the final disk write could not be observed in the browser; the download content itself is covered
by the API tests and was re-fetched through the browser's network stack during the run.

### Alembic

- `alembic upgrade head` on a brand-new SQLite database creates all 8 tables plus `alembic_version`
  (`837267848daa`).
- `alembic check` against that database reports "No new upgrade operations detected".

---

## 7. Deployment footprint (measured)

Hard budget: **490 MB** combined deployment footprint. Development-only directories (`frontend/node_modules`,
`backend/.venv`, `frontend/dist` is build output) are gitignored and are not part of deployment artifacts.

| Artifact | Measured size |
|----------|---------------|
| Frontend production build (`frontend/dist`, 7 files) | 500,261 bytes = 0.50 MB (0.48 MiB); ~140 kB gzipped |
| Backend production-only venv (Python 3.11.9, `requirements.txt`, Windows x64) | 225,789,543 bytes = 215.3 MiB apparent (236 MiB on disk), **including** pip (14.4 MB) and setuptools (6.0 MB) |
| Backend runtime packages + console scripts (same venv, excluding pip/setuptools) | 205,369,977 bytes = 195.9 MiB (205.4 MB) |
| Backend application code (`app/`, `alembic/`, `alembic.ini`, `requirements.txt`) | 186,399 bytes = 0.18 MiB |
| **Combined measured payload** (runtime packages + app code + frontend dist, excluding pip/setuptools and the Python interpreter) | **206,056,637 bytes = 196.5 MiB (206.1 MB)** |

Largest runtime packages in the production venv (apparent size): PyMuPDF 54 MB, SQLAlchemy 21 MB, Pillow 16 MB,
pycryptodome 12 MB, lxml 10 MB, reportlab 9 MB, psycopg-binary libs 7 MB, pydantic-core 6 MB, wcwidth 6 MB,
redis 5 MB, pypdf 5 MB, pydantic 5 MB, celery 5 MB.

**Docker image size: not measured.** Docker is not installed on this machine, so the image could not be built.
The Dockerfile adds `python:3.11-slim-bookworm` (~120–130 MB uncompressed), `tesseract-ocr` + `tesseract-ocr-eng`
(~40–50 MB with dependencies) and Linux site-packages (expected smaller than the Windows measurement, roughly
150–170 MB), which puts the expected image in the ~330–380 MB range — an estimate only, not a measurement. Build
and check with `docker build -t pdf-master-api backend && docker images pdf-master-api`.

Footprint decision: an earlier build included `pdf2docx` (PDF→Word layout engine) and pulled
`opencv-python-headless` (126 MB), NumPy (58 MB with `numpy.libs`), fontTools (14 MB), fire and termcolor, pushing
the production venv to 435 MiB before pip/setuptools. To keep the service comfortably inside the 490 MB cap —
including in the Docker image — `pdf2docx` was removed and PDF→Word now uses the PyMuPDF + python-docx builder
(`backend/app/processors/word.py`), which preserves headings, paragraphs, tables and images with lower layout
fidelity than pdf2docx.

---

## 8. Deployment

### Live deployment (this repository)

| Component | URL | Where |
|-----------|-----|-------|
| Frontend | https://pdf-master-nine-psi.vercel.app | Vercel project `pdf-master` (team `emmanueldarko1181-8923s-projects`), linked to `emmanueldarko-lab/PDF-MASTER` `main`; `VITE_API_URL` points at the API; pushes to `main` auto-deploy |
| API | https://pdf-master-emmanueldarko.onrender.com | Render Docker web service (`srv-dck669ifngtc73fqlrh0`), `USE_CELERY=false`, Tesseract available (`ocr: available`) |

**Free-plan caveat.** The Render service runs on the free instance type (the workspace has no payment method,
and disks require a paid plan), so it has **no persistent disk**: SQLite (`/app/var/pdfmaster.db`) and uploads
(`/data/storage`) live in the container filesystem and are wiped on every deploy, restart or spin-down. The
service also sleeps after 15 minutes idle, so the first request after that takes ~30–60 s. To make data durable:
add a card at https://dashboard.render.com/billing, change the instance type to `0.5c-512mb`, attach a 1 GB
disk at `/data`, and set `DATABASE_URL=sqlite:////data/pdfmaster.db` (or simply apply `render.yaml` as a
Blueprint, which provisions exactly that).

### Frontend → Vercel

1. In Vercel choose **Add New → Project** and import the `PDF-MASTER` repository. Leave **Root Directory** empty:
   the root `vercel.json` runs `npm ci` / `npm run build` inside `frontend/` and publishes `frontend/dist`
   (SPA rewrites to `/index.html` and long-lived cache headers for `/assets` are included). If you prefer to set
   the Root Directory to `frontend/`, that works too — `frontend/vercel.json` holds the same settings.
2. Environment variable: `VITE_API_URL=https://<your-render-service>.onrender.com` (no trailing slash). This is
   baked in at build time, so set it before the first deploy or redeploy after changing it.
3. Deploy. Optionally set `VITE_BILLING_URL` or `VITE_SALES_EMAIL`.
4. From the command line instead: `cd frontend && npx vercel@latest deploy --prod` (after `npx vercel@latest login`).
5. If a production build is made without `VITE_API_URL`, the app shows a **"Backend not configured"** banner at
   the top of every page (sign-in and conversions would otherwise fail silently against the SPA rewrite).

> The backend cannot run on Vercel serverless functions: uploads are capped at 4.5 MB per request, the unzipped
> function bundle is limited to 250 MB, there is no Tesseract binary and the filesystem is ephemeral. Deploy the
> backend on a container host (Render blueprint below) and point `VITE_API_URL` at it.

### Backend → Render

The repository ships two Blueprints. Render reads `render.yaml` from the repository root.

**Single service + persistent disk (`render.yaml` — default, recommended for small deployments)**

1. In Render choose **New + → Blueprint** and select this repository. Render reads `render.yaml` and proposes one
   Docker web service, `pdf-master-emmanueldarko`, with a 1 GB persistent disk mounted at `/data`. Its URL is
   therefore `https://pdf-master-emmanueldarko.onrender.com`. (Render service names are unique across all
   accounts — `pdf-master-api` was already taken, so change the `name:` in `render.yaml` if you fork this and
   yours is taken too.)
2. When prompted, enter `CORS_ORIGINS` = your Vercel URL (e.g. `https://pdf-master.vercel.app`). `SECRET_KEY` is
   generated automatically. `CORS_ORIGIN_REGEX` already allows every `*.vercel.app` origin.
3. Apply. The container runs `alembic upgrade head` and keeps the SQLite database (`/data/pdfmaster.db`) and
   uploaded/result files (`/data/storage`) on the disk. Processing is inline (`USE_CELERY=false`), so no Postgres,
   Redis or S3 bucket is needed.
4. A persistent disk requires a paid instance type; Render uses its default `0.5c-512mb` plan.

**Full production topology (`render.production.yaml`)**

1. Copy `render.production.yaml` over `render.yaml`, push, then create the Blueprint. It defines:
   - `pdf-master-api` (Docker web service, health check `/health`, `STORAGE_BACKEND=s3`, `USE_CELERY=true`);
   - `pdf-master-worker` (same image, Celery worker command).
2. Provide the values marked `sync: false` in the Render dashboard:
   `DATABASE_URL` (PostgreSQL, e.g. Render Postgres or Neon), `REDIS_URL` (Render Key Value or Upstash),
   `S3_ENDPOINT`, `S3_ACCESS_KEY`, `S3_SECRET_KEY`, `S3_BUCKET`, `S3_REGION`, `CORS_ORIGINS`
   (`https://<your-app>.vercel.app`), `FRONTEND_URL`. `SECRET_KEY` is generated by Render.
3. The web service runs `alembic upgrade head` before starting Uvicorn; workers rely on the web service for
   migrations.
4. S3-compatible storage options: AWS S3, Cloudflare R2, MinIO, Backblaze B2 — any endpoint supported by the
   `minio` client. The bucket is created automatically if missing and credentials allow it.
5. Both services request the `0.5c-512mb` plan, Render's current ID for its entry paid instance (the older
   `starter` name is no longer in the Blueprint spec). Raise it in `render.production.yaml` if you need more
   CPU or RAM — note that a service with an attached disk cannot be scaled horizontally.

### Docker Compose (local full stack)

```powershell
cd pdf-master
Copy-Item .env.example .env      # set POSTGRES_PASSWORD and SECRET_KEY at minimum
docker compose up --build        # PostgreSQL + Redis + API + Celery worker on http://localhost:8000
```

---

## 9. Known limitations

- **OCR requires Tesseract** on the host (or the Docker image). Without it, OCR tools return a clear
  `ocr_unavailable` error and the UI shows a notice. OCR was verified locally against Tesseract 5.4.0
  (`eng` + `osd` language data) using the UB Mannheim Windows build; only English language data is installed by
  default, so other languages need their `traineddata` files added and enabled via the `language` option.
- **PDF to Word** is rebuilt from PyMuPDF text blocks, `find_tables()` tables and embedded images. Multi-column
  layouts, complex floating elements and exact fonts are approximated; it is not a pixel-perfect layout clone.
  This trade-off keeps the deployment under the 490 MB footprint cap.
- **PDF to PowerPoint** places each page as a high-resolution image on a slide; slide text is not editable.
- **PDF to Excel** extracts ruled/bordered tables detected by PyMuPDF; borderless tables may be missed unless
  `text_fallback` is enabled, which writes page text into the sheet.
- **Compression** at `high` rasterises pages to 110 DPI JPEG, which removes selectable text (reported in the
  response metadata as `text_preserved: false`). If compression cannot reduce size, the original file is returned.
- **Password recovery:** protected PDFs can only be unlocked with the correct password; there is no bypass.
- **Rate limiting** is in-process (sliding window per IP). With multiple API instances or worker replicas, use a
  shared store (e.g. Redis) or enforce limits at the edge; Celery workers do not apply the HTTP rate limiter.
  The client IP is the socket peer; `X-Forwarded-For` / `X-Real-IP` are only honoured when that peer is a
  loopback or private address (Render, nginx, Docker sidecar), using the right-most proxy-appended entry, so a
  direct client cannot spoof its address. If your proxy connects from a public address, the limiter will key on
  the proxy instead of the visitor.
- **Paid plans:** plans and prices are stored and displayed, but no payment provider is integrated. Paid-plan
  buttons show an honest "Billing not enabled" notice unless `VITE_BILLING_URL` / `VITE_SALES_EMAIL` are set.
  Upgrades are not applied automatically.
- **Email verification / password reset** flows are not implemented.
- **Inline processing mode** runs conversions in the API process (`run_in_threadpool`) with a per-job timeout; for
  heavy traffic enable Celery + Redis (single worker concurrency is configured in `render.yaml` and Compose).
- **Docker image** was not built in this environment (Docker unavailable), so its size is an estimate.
- **Local environment versions:** development and tests ran on Python 3.13.14 and Windows; the Docker image targets
  Python 3.11 slim. The production-only dependency check used Python 3.11.9 on Windows, not Linux.
