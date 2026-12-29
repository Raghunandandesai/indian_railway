# RAIL SAATHI — Smart Railway Passenger Companion

> **Your Journey, Your Comfort, Your Companion.**  
> *One Platform. Every Railway Journey.*

RAIL SAATHI is an academic **Project Based Learning (PBL)** platform for Computer Science and Engineering (AI & ML). It pairs an interactive **3D railway experience** (React, TypeScript, Three.js, Motion, Tailwind CSS) with a live **Node.js / Express** server on port `3000` and a companion **Java Spring Boot + MySQL** backend architecture in `/backend-java/`.

> **Academic Demonstration Notice:** All passenger IDs (`RS-PASS-1001`–`RS-PASS-1010`), PNR references (`PNR-DEMO-*`), live tracking, pantry/food checkouts, and seat exchanges are demonstration records. Rail Saathi does not connect to official Indian Railways servers, and official berth reassignment remains subject to applicable railway rules and authorization.

---

## Core Highlights

### 1. Mutual Seat Swapping
- Multi-step journey & Passenger ID verification (`VERIFY MY JOURNEY`) before unlocking exchanges
- Smart compatibility matching based on train, date, route segment, and berth/coach preferences
- Strict **two-party mutual consent** flow (`Pending` → `Awaiting Consent` → `Accepted` / `Rejected` / `Cancelled` / `Completed`)
- Atomic seat exchange with optimistic locking to prevent conflicting swaps
- Interactive **3D Seat Exchange Animation** on approval plus full audit history

### 2. 3D Seat & Coach Navigator
- Interactive **72-berth 3D sleeper coach** built with Three.js
- Smooth orbit/zoom controls with clickable berths to inspect berth numbers and types
- Entrance/exit markers with an **animated glowing aisle route** guiding you directly to your seat

### 3. Saathi AI Assistant
- Floating in-app chat widget and dedicated full-page assistant available anywhere in the platform
- Powered server-side by **`@google/genai` (`gemini-4-hydrogen`)** when `GEMINI_API_KEY` is configured
- Built-in rule-based fallback so the assistant stays responsive even without an API key

### 4. In-House Train Pantry & Food on Track
- Browse onboard **train pantry** offerings (e.g., *Deccan Express Pantry*) alongside station-linked meals
- Filter availability by **Veg / Non-Veg**, cuisine, or vendor search
- Link deliveries directly to your **coach, berth, and upcoming station**
- Cart management, sandbox checkout, and a **5-stage order tracker** (`Order Placed` → `Delivered`)

---

## Additional Features

| Feature | Description |
| --- | --- |
| **3D Railway Landing Scene** | Animated express train, illuminated coaches, rotating wheels, OHE catenary wires, changing signals, moving clouds, and smooth follow cameras |
| **Passenger Identity & Auth** | Unique RailSaathi Passenger ID generation (`RS-PASS-XXXX`), `scrypt` password hashing, and clear separation from government ID |
| **My Journey Circle** | 7-stage animated journey timeline and privacy-first sharing with revocable trusted-contact tokens |
| **Real-Time Notifications** | Live in-app alert feed pushed via Server-Sent Events (SSE) for swaps, food orders, and journey updates |
| **Emergency Support & Admin** | Categorized assistance logging (explicitly not replacing `139` / `112`) and role-aware admin oversight |

---

## Tech Stack

- **Frontend:** React, TypeScript, Three.js, Motion, Tailwind CSS, Lucide Icons
- **Live Preview Server:** Node.js, Express, Server-Sent Events, JSON atomic store (`data/railsaathi-db.json`)
- **Reference Backend:** Java, Spring Boot, Spring Data JPA, MySQL (`/backend-java`)
- **AI Integration:** Google GenAI SDK (`gemini-4-hydrogen`) with rule-based fallback

---

## Quick Start (Live Full-Stack Preview)

```bash
npm install
npm run dev
```

Open **`http://localhost:3000`**.

Run deterministic unit tests (12 scenarios across 9 test cases):

```bash
npx --yes tsx --test src/shared/seatSwapEngine.test.ts
```

---

## Demo Login Accounts

| Role | Passenger ID | Email | Password | Journey Details |
| --- | --- | --- | --- | --- |
| **Passenger A** | `RS-PASS-1001` | `aarav.sharma@railsaathi.demo` | `RailSaathi@2026` | Train `12627` · `15-12-2026` · `PNR-DEMO-8841` · Coach `S3`, Berth `42` (Middle) |
| **Passenger B** | `RS-PASS-1002` | `suhaan.m@railsaathi.demo` | `RailSaathi@2026` | Train `12627` · `15-12-2026` · `PNR-DEMO-8842` · Coach `S3`, Berth `38` (Lower) |
| **Admin** | `RS-PASS-1010` | `admin@railsaathi.demo` | `AdminSaathi@2026` | Role-aware dashboard access |

---

## Java Spring Boot + MySQL Setup (`/backend-java`)

1. Import the MySQL schema:
   ```bash
   mysql -u root -p < backend-java/src/main/resources/schema.sql
   ```
2. Set environment variables:
   ```text
   RAILSAATHI_DB_URL, RAILSAATHI_DB_USER, RAILSAATHI_DB_PASS, RAILSAATHI_JWT_SECRET
   ```
3. Start Spring Boot:
   ```bash
   cd backend-java && mvn spring-boot:run
   ```

---

## REST API Reference

| Module | Method & Endpoint | Purpose |
| --- | --- | --- |
| **Auth & Passengers** | `POST /api/passengers/register` | Register passenger & generate `RS-PASS-XXXX` |
| | `POST /api/auth/login` | Authenticate passenger & issue token |
| | `GET /api/passengers/{id}` | Fetch safe passenger profile |
| **Journeys** | `POST /api/journeys/verify` | Verify Passenger ID, train, date, PNR, coach & berth |
| | `GET /api/journeys/{id}` | Fetch journey & assigned seat details |
| **Seat Swap** | `POST /api/seat-exchange/request` | Create swap request & compute matches |
| | `GET /api/seat-exchange/matches/{requestId}` | Retrieve compatible candidates |
| | `POST /api/seat-exchange/propose/{requestId}` | Send mutual review proposal |
| | `POST /api/seat-exchange/accept/{requestId}` | Atomically approve mutual swap |
| | `POST /api/seat-exchange/reject/{requestId}` | Decline swap request |
| | `POST /api/seat-exchange/cancel/{requestId}` | Cancel pending request |
| | `GET /api/seat-exchange/history/{passengerId}` | Fetch swap history & transactions |
| **Coach Navigator** | `GET /api/coach/{coachId}/layout` | Get 72-berth 3D coordinates & aisle waypoints |
| **Pantry & Food** | `GET /api/food/menu` | Browse pantry & station meal availability |
| | `POST /api/food/orders` | Place coach/berth-linked sandbox order |
| **Journey Circle** | `POST /api/journey-circle/share` | Share live stage progress with trusted contact |
| **Notifications** | `GET /api/notifications/{passengerId}` | Fetch notification inbox |
| | `GET /api/notifications/stream/{passengerId}` | Real-time SSE notification stream |
| **Emergency** | `POST /api/emergency/request` | Log categorized assistance request |
