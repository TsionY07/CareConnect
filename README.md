# CareConnect

## Live deployment

- Frontend: https://care-connect-jade-rho.vercel.app
- Backend: https://careconnect-yz4k.onrender.com

The backend is hosted on Render's free tier and may spin down after inactivity. The first request after inactivity can take longer while the service starts.

CareConnect currently implements the first patient-and-appointment release from the project plan: patient registration and sign-in, editable patient profile, provider discovery, provider availability, appointment booking/rescheduling/cancellation, and role-based dashboards.

## Local Setup

Requirements: Node.js 20+ and PostgreSQL 14+.

1. Create a PostgreSQL database named `careconnect`.
2. Configure `server/.env` using `server/.env.example`. Keep any existing local secrets; set `DATABASE_URL` for your PostgreSQL instance and replace `SESSION_SECRET` with a long random value. The backend creates missing tables from `server/db/schema.sql` automatically before it begins listening.
3. Install dependencies if needed:

   ```powershell
   npm --prefix server install
   npm --prefix client install
   ```

4. Seed the optional demo users (the schema is created automatically at API startup):

   ```powershell
   npm --prefix server run db:setup
   npm --prefix server run db:seed
   ```

5. Run the API and client in separate terminals:

   ```powershell
   npm --prefix server run dev
   npm --prefix client run dev
   ```

   Open the Vite URL shown in the client terminal. The client proxies `/api` requests to `http://localhost:4000`.

Demo provider profiles use Ethiopian names and Addis Ababa locations. All demo provider and admin accounts use password `CareConnectDemo1!`:

- `admin@careconnect.test`
- `hana.bekele@careconnect.test`
- `dawit.tesfaye@careconnect.test`
- `selamawit.mekonnen@careconnect.test`

These provider accounts display as Dr. Hana Bekele (Bole), Dr. Dawit Tesfaye (Kazanchis), and Dr. Selamawit Mekonnen (Lideta). Appointment dates and times display in the `Africa/Addis_Ababa` timezone. Demo phone inputs use the `+251` country code as a hint.

Patient accounts are created through the registration page.

## API

- `GET /api/health`
- `POST /api/auth/register`, `POST /api/auth/login`, `GET /api/auth/me`, `PATCH /api/auth/profile`, `POST /api/auth/logout`
- `GET /api/providers`, `GET /api/providers/:providerId/availability` (local-day ISO boundaries), `POST /api/providers/availability`
- `GET /api/appointments`, `POST /api/appointments`, `PATCH /api/appointments/:appointmentId/reschedule`, `PATCH /api/appointments/:appointmentId/cancel`

## Scope and Deployment

Billing, insurance verification, check-in/queue management, messaging, email/SMS delivery, password recovery, and external calendar/payment integrations are not connected yet. The included database and login controls do not by themselves establish HIPAA compliance or compliance with any other health-data regulation. Before production, configure HTTPS, a production session secret and database, backups, audit/retention policies, jurisdictional review, and any required vendor agreements.
