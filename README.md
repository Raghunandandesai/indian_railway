# RAIL SAATHI – Smart Railway Passenger Companion

> **Your Journey, Your Comfort, Your Companion.**  
> *One Platform. Every Railway Journey.*

## Overview
**RAIL SAATHI** is an academic Project Based Learning (PBL) platform for Computer Science and Engineering (AI & ML). It combines a vibrant 3D railway web interface built with **React, TypeScript, Three.js, Motion, and Tailwind CSS**, an interactive **Node.js/Express** live full-stack server for instant preview on port `3000`, and a companion **Java Spring Boot + MySQL** backend reference architecture in `/backend-java/`.

> **Academic Demonstration Notice:** All passenger IDs (`RS-PASS-1001` .. `RS-PASS-1010`), PNR references (`PNR-DEMO-*`), live train tracking, food payment checkouts, and application-level seat exchanges are demonstration records. RailSaathi does not connect to official Indian Railways servers, and official berth reassignment remains subject to applicable railway rules and authorization.

---

## Key Features
1. **3D Railway Landing Environment** — Animated 3D locomotive + illuminated passenger coaches, rotating wheels, extended rails & sleepers, station platform, changing railway signal lights, moving clouds, and smooth camera follow controls.
2. **Passenger Registration & Identity Validation** — Unique RailSaathi Passenger ID generation (`RS-PASS-XXXX`), `scrypt` password hashing, and strict distinction from government ID documents.
3. **Smart Seat Swap (Primary Module)** — Multi-step journey verification (`VERIFY MY JOURNEY`), preference selection, smart compatibility matching, two-party mutual consent workflow, interactive **3D Seat Exchange Animation**, optimistic locking, and status-coded dashboard tabs (`Pending`, `Accepted`, `Rejected`, `Cancelled`, `Completed`).
4. **3D Coach Navigator** — Interactive 72-berth 3D sleeper coach with orbit/zoom, clickable berths, entrance/exit markers, and an animated glowing aisle route from the coach entrance to your berth.
5. **My Journey Circle** — Privacy-first trusted contact sharing with revocable tokens and a 7-stage animated journey timeline.
6. **Food on Track** — Veg/Non-Veg meal catalogue, station-linked delivery, sandbox checkout, and 5-stage order tracker.
7. **Saathi AI Assistant** — Uses `@google/genai` (`gemini-4-hydrogen`) server-side when `GEMINI_API_KEY` is set, with a rule-based demonstration fallback.
8. **Saathi Emergency Support & Admin Dashboard** — Categorized assistance logging (with explicit 139 / 112 non-replacement notice) and role-aware admin oversight.

---

## Quick Start (Live Full-Stack Preview)
```bash
npm install
npm run dev
```
Open `http://localhost:3000`.

Run deterministic unit tests (12 scenarios):
```bash
npx --yes tsx --test src/shared/seatSwapEngine.test.ts
```

---

## Demo Login Accounts (Academic Demonstration Only)
- **Passenger A (Primary Demo):** `RS-PASS-1001` (`aarav.sharma@railsaathi.demo`) / `RailSaathi@2026`  
  - Train `12627` Sample Express · Date `15-12-2026` · PNR `PNR-DEMO-8841` · Bengaluru → Chennai · Coach `S3`, Berth `42` (Middle)
- **Passenger B (Compatible Match):** `RS-PASS-1002` (`suhaan.m@railsaathi.demo`) / `RailSaathi@2026`  
  - Train `12627` Sample Express · Date `15-12-2026` · PNR `PNR-DEMO-8842` · Bengaluru → Chennai · Coach `S3`, Berth `38` (Lower)
- **Administrator:** `RS-PASS-1010` (`admin@railsaathi.demo`) / `AdminSaathi@2026`

---

## Java Spring Boot + MySQL Setup (`/backend-java`)
1. Create the MySQL schema:
   ```bash
   mysql -u root -p < backend-java/src/main/resources/schema.sql
   ```
2. Configure environment variables (`RAILSAATHI_DB_URL`, `RAILSAATHI_DB_USER`, `RAILSAATHI_DB_PASS`, `RAILSAATHI_JWT_SECRET`).
3. Run Spring Boot:
   ```bash
   cd backend-java && mvn spring-boot:run
   ```

---

## REST API Endpoints
- `POST /api/passengers/register` — Register passenger & generate unique `RS-PASS-XXXX`
- `POST /api/auth/login` — Authenticate passenger & issue signed token
- `GET /api/passengers/{id}` — Retrieve safe passenger profile
- `POST /api/journeys/verify` — Validate Passenger ID, train, date, PNR, coach & berth
- `GET /api/journeys/{id}` — Fetch journey + seat details
- `POST /api/seat-exchange/request` — Create swap request & compute compatible matches
- `GET /api/seat-exchange/matches/{requestId}` — Retrieve compatible swap candidates
- `POST /api/seat-exchange/propose/{requestId}` — Send mutual review proposal to target passenger
- `POST /api/seat-exchange/accept/{requestId}` — Finalize mutual consent atomically with optimistic lock
- `POST /api/seat-exchange/reject/{requestId}` — Decline swap request
- `POST /api/seat-exchange/cancel/{requestId}` — Cancel pending swap request
- `GET /api/seat-exchange/history/{passengerId}` — Fetch swap transactions & request history
- `GET /api/coach/{coachId}/layout` — Fetch 72-berth 3D coach coordinates & aisle waypoints
- `POST /api/journey-circle/share` — Share journey progress with a trusted contact
- `POST /api/food/orders` — Place station-linked sandbox food order
- `GET /api/notifications/{passengerId}` & `/api/notifications/stream/{passengerId}` — Notification feed & SSE push
- `POST /api/emergency/request` — Log emergency assistance request
