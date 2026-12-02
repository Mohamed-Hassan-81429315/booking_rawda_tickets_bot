# Nusuk Rawdah Booking Platform

`frontend/` Next.js (App Router, TS, Tailwind, shadcn/ui, TanStack Query, Zustand), Arabic RTL, deploy on Vercel.
`backend/` FastAPI, SQLAlchemy, PostgreSQL, Redis, Celery (worker + beat), Pillow/OpenCV/PyMuPDF.

## Security model
- No OTP/CAPTCHA/access-control bypass. The account owner receives the OTP and types it in the UI. Only an encrypted session token is stored (Fernet); the Nusuk password and OTP are never stored.
- All data is scoped per user. JWT auth, bcrypt passwords, CORS allow-list, docs disabled in production.
- `PROVIDER=mock` is refused when `ENV=production`.
- Real Nusuk access is not enabled by selecting `PROVIDER=official` alone. The adapter paths and payloads in `backend/app/services/providers/official.py` are placeholders and must be mapped and verified against an authorized API specification and credentials before use. `GET /api/v1/meta` reports the selected provider and whether the app is in mock/demo mode; it does not verify authorization or API connectivity.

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
**Backend** (Railway/Render/Fly/VPS, not Vercel): deploy `backend/` with its Dockerfile (runs migrations, then uvicorn). Provision managed PostgreSQL and Redis. Run two more services from the same image: worker `celery -A app.workers.celery_app worker -l info` and beat `celery -A app.workers.celery_app beat -l info`. Set env vars from `.env.example` with `ENV=production`, `FRONTEND_URL=https://<your-app>.vercel.app`, `CORS_ORIGINS=["https://<your-app>.vercel.app"]`, and `ALLOW_REGISTRATION=false` after creating your users. The HTTPS frontend URL is used for expiring permit-image download links in booking emails.

**Frontend**: `cd frontend && npx vercel --prod` (or import the repo, Root Directory `frontend`). Set `NEXT_PUBLIC_API_URL=https://<backend-host>`.

## REST API (`/api/v1`, Bearer JWT)
| Method | Path | Purpose |
|---|---|---|
| POST | /auth/register, /auth/login | token |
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
| GET | /meta | selected provider and mock/demo mode (not an API connectivity check) |
=======
# booking_rawda_tickets_bot
