# Nusuk Rawdah Booking Platform

`frontend/` Next.js (App Router, TS, Tailwind, shadcn/ui, TanStack Query, Zustand), Arabic RTL, deploy on Vercel.
`backend/` FastAPI, SQLAlchemy, PostgreSQL, Redis, Celery (worker + beat), Pillow/OpenCV/PyMuPDF.

## Security model
- No OTP/CAPTCHA/access-control bypass. The account owner receives the OTP and types it in the UI. Only an encrypted session token is stored (Fernet); the Nusuk password and OTP are never stored.
- All data is scoped per user. JWT auth, bcrypt passwords, CORS allow-list, docs disabled in production.
- Guest sessions use a unique server-generated app identity; they do not establish ownership of a user's email address or Nusuk account.
- Real Nusuk access is not enabled by selecting `PROVIDER=official` alone. The adapter paths and payloads in `backend/app/services/providers/official.py` are placeholders and must be mapped and verified against an authorized API specification and credentials before use. `GET /api/v1/meta` reports the selected provider and whether the app  has verify authorization or API connectivity.

## Local development
```bash
# infra
docker compose up -d db redis

# backend
cd backend
python3.12 -m venv .venv && source .venv/bin/activate
pip install -r requirements.txt
cp .env.example .env     # fill SECRET_KEY and FERNET_KEY (commands inside the file)
alembic upgrade head
uvicorn app.main:app --reload                                  # API  :8000  (/docs)
celery -A app.workers.celery_app worker -l info                # new terminal
celery -A app.workers.celery_app beat -l info                  # new terminal (exactly one beat)

# frontend
cd frontend
cp .env.example .env.local
npm install
npm run dev                                                    # :3000
```
OTP: the code is emailed through SMTP (MAIL_* in backend/.env). With no SMTP configured it is printed in the API log (development only).

## Tests
```bash
cd backend && pytest -q          # SQLite tests; no external services needed
cd frontend && npm run typecheck && npm run build
```

## Deploy
**Vercel (frontend and API)**: deploy from the repository root (`vercel --prod`, or import the repository with Root Directory `.`). The root `vercel.json` builds both services, routes `/api/*` and `/health` to FastAPI, and sends other paths to Next.js. Provision managed PostgreSQL and Redis, then configure the backend runtime variables in Vercel for each environment: `DATABASE_URL`, `REDIS_URL`, `SECRET_KEY`, `FERNET_KEY`, `ENV=production`, and `CORS_ORIGINS`. Configure `FRONTEND_URL` and `API_PUBLIC_URL` to match the deployed HTTPS origin and API routing. Set SMTP `MAIL_*` values for email-based login and notifications. Do not deploy from `frontend/` as the root directory for this multi-service setup.

Vercel does not run the persistent Celery worker and beat processes. Features that depend on scheduled/background tasks require those two processes to run on a separate always-on host, using the same backend environment and Redis connection. The `Nusuk_Rawda` demo provider is intentionally disabled in production, and the `official` provider adapter is a placeholder; live Nusuk operations require an authorized, implemented integration.

## REST API (`/api/v1`, Bearer JWT)
| Method | Path | Purpose |
|---|---|---|
| POST | /auth/register, /auth/login | token |
| POST | /auth/guest | create a guest app session |
| GET | /auth/me | current user |
| GET/POST | /accounts | list / add Nusuk account |
| DELETE | /accounts/{id} | remove |
| POST | /accounts/{id}/login/start | request OTP (sent to owner) |
| POST | /accounts/{id}/login/verify | `{otp}` entered by owner |
| GET/POST | /watches · PATCH/DELETE /watches/{id} | appointment monitors |
| GET | /slots?account_id&date_from&date_to | live slots |
| POST | /permits/book | manual booking |
| GET | /permits · /permits/{id}/qr | permits, QR PNG |
| GET | /notifications · POST /notifications/read-all | in-app alerts |
=======
# booking_rawda_tickets_bot
