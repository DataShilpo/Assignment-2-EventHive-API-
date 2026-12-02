# 🎉 EventHive API - Event & Ticket Booking Platform API

> **Assignment 2 submission** — a scalable, modular backend for managing community events,
> ticket reservations with seat-count inventory, and role-based event organization.

## 🔗 Links

- **Live Deployment:** https://assignment-2-event-hive-api.vercel.app
- **GitHub Repo:** https://github.com/DataShilpo/Assignment-2-EventHive-API-
- **Interview Video:** (https://drive.google.com/drive/folders/1g_UBb8OqX1WraIwqYh3nx3DMe75ADwld?usp=sharing)

## 📌 Project Overview

EventHive exposes 10 REST endpoints, covering three modules:

- **Auth** — register (attendee/organizer) and log in with JWT.
- **Events** — organizers create/update/delete their own events; everyone can browse/search.
- **Bookings** — any authenticated user books tickets with automatic seat validation,
  sees their own booking history, and cancels bookings (seats are returned).

Architecture is **feature-based & layered** (`route → controller → service → repository`) with a
centralized error handler (`AppError`) and JWT auth middleware that accepts both
`Authorization: Bearer <token>` and `Authorization: <token>`.

---

## ✨ Features

- JWT authentication with `attendee` / `organizer` roles (RBAC middleware)
- Event CRUD (organizer only, owner only) with case-insensitive search
- Ticket booking with seat inventory, automatic price calculation, and race-condition safety
- Booking history and cancellation (seats returned to the event)
- Centralized error handling with a custom `AppError`
- Database-level integrity: `CHECK`, `UNIQUE`, `NOT NULL`, foreign keys, `ON DELETE CASCADE`, `updated_at` triggers

## 🛠️ Tech Stack

Node.js 22 · Express 5 · TypeScript · PostgreSQL (`pg` Pool) · bcrypt (10 rounds) · jsonwebtoken · Zod

## 🚀 Setup

```bash
npm install
cp .env.example .env        # paste your NeonDB DATABASE_URL and a JWT_SECRET
npm run db:init             # creates tables, constraints, indexes and triggers in Neon
npm run dev                 # development server (tsx watch) -> http://localhost:5000
```

Other scripts:

```bash
npm run build && npm start       # compile and run the production build
npm run typecheck                # TypeScript check only
npm run db:reset -- --yes        # DELETE ALL DATA (tables stay)
npm run test:e2e                 # automated end-to-end test (needs an EMPTY database + running server)
```

### Testing with Postman
Import `postman/EventHive.postman_collection.json` and `postman/EventHive-Local.postman_environment.json`
(use `EventHive-Vercel…` for the deployed URL). The collection contains every endpoint, happy paths and error cases;
each request checks its expected status code and saves tokens / ids automatically.

## 🔐 Environment Variables

| Variable | Description |
| :--- | :--- |
| `PORT` | Server port (default `5000`) |
| `DATABASE_URL` | NeonDB connection string (use the pooled one, hostname contains `-pooler`) |
| `DIRECT_URL` | _Optional._ Neon direct (non-pooled) string, only used by `db:init` / `db:reset` |
| `JWT_SECRET` | Secret used to sign JWTs |
| `JWT_EXPIRES_IN` | Token lifetime, e.g. `7d` |

## 📂 Project Structure

```text
src/
├── app.ts / server.ts
├── config/        env.ts, db.ts (Pool + withTransaction)
├── db/            schema.sql, init.ts
├── middleware/    auth (authenticate, authorize), validate (Zod), error
├── types/         express.d.ts  (req.user)
├── utils/         AppError, response helper, shared Zod schemas
└── modules/
    ├── auth/      route → controller → service → repository (+ schema, types)
    ├── event/
    └── booking/
```

## 🔑 Authentication

Send the JWT in the `Authorization` header. Both formats are accepted:
`Authorization: Bearer <JWT_TOKEN>` or `Authorization: <JWT_TOKEN>`.
JWT payload: `{ "id": <user id>, "role": "<role>" }`.
Missing / malformed / expired / invalid token → `401`. Valid token with the wrong role → `403`.

## 📖 API Documentation

Base path: `/api/v1`. Success responses use `{ "success": true, "message": "...", "data": ... }`.
Errors use `{ "success": false, "message": "...", "errors": [{ "field": "...", "message": "..." }] }`.

| # | Method | Endpoint | Access | Success |
| :-: | :-- | :-- | :-- | :-: |
| 1 | POST | `/auth/signup` | Public | 201 |
| 2 | POST | `/auth/login` | Public | 200 |
| 3 | POST | `/events` | Organizer | 201 |
| 4 | GET | `/events` (`?search=`) | Public | 200 |
| 5 | GET | `/events/:id` | Public | 200 |
| 6 | PATCH | `/events/:id` | Organizer (owner) | 200 |
| 7 | DELETE | `/events/:id` | Organizer (owner) | 200 |
| 8 | POST | `/bookings` | Authenticated | 201 |
| 9 | GET | `/bookings` | Authenticated | 200 |
| 10 | PATCH | `/bookings/:id/cancel` | Authenticated (owner) | 200 |

### 1. `POST /auth/signup`
Body: `name`, `email`, `password` (6–72 chars), optional `role` (`attendee` default | `organizer`).
Errors: `400` validation · `409` email already registered.

### 2. `POST /auth/login`
Body: `email`, `password`. Returns `{ token, user: { id, name, email, role } }`.
Errors: `400` validation · `401` invalid email or password (same message for both).

### 3. `POST /events`
Body: `title`, `description`, `category`, `date` (ISO), `location`, `total_seats` (> 0), `price` (≥ 0, max 2 decimals).
`organizer_id` comes from the token; `available_seats = total_seats`.
Errors: `400` · `401` · `403`.

### 4. `GET /events`
Optional `search` → case-insensitive `ILIKE` on `title` or `description`. Newest first. Empty result → `200` with `[]`.

### 5. `GET /events/:id`
Includes a nested `organizer: { id, name, email }`. Errors: `400` invalid id · `404`.

### 6. `PATCH /events/:id`
Any of `title`, `description`, `category`, `date`, `location`, `total_seats`, `price` (at least one).
If `total_seats` changes: `available_seats = new_total_seats - confirmed_tickets_sold`; a negative result → `400`.
Errors: `400` · `401` · `403` · `404`.

### 7. `DELETE /events/:id`
Blocked with `400` if the event has confirmed bookings. Cancelled bookings are removed by cascade. Returns `data: null`.
Errors: `400` · `401` · `403` · `404`.

### 8. `POST /bookings`
Body: `event_id`, `tickets_booked` (> 0). Rules, in order: event exists (`404`) → not the organizer's own event (`403`) → event not in the past (`400`) → enough seats (`400`) → `total_price = price × tickets_booked` → seats decremented and booking created as `confirmed`, in one transaction with the event row locked.

### 9. `GET /bookings`
The caller's bookings, newest first, each with a nested `event: { id, title, date, location }`. Empty → `200` with `[]`.

### 10. `PATCH /bookings/:id/cancel`
Rules, in order: booking exists (`404`) → belongs to the caller (`403`) → not already cancelled (`409`) → event not started (`400`) → status set to `cancelled` and seats returned.

## 🧠 Design Notes

- **Layers:** `route → controller → service → repository`. Business rules live in services; SQL lives in repositories.
- **SQL safety:** every query is parameterized (`$1, $2, …`). The dynamic `UPDATE` uses a fixed column whitelist; all values are bound parameters.
- **Concurrency:** booking, cancelling, updating and deleting events run in transactions and lock the event row with `SELECT … FOR UPDATE`, so seats can never be oversold.
- **Money:** `price` / `total_price` are `NUMERIC(…, 2)`; the total is calculated inside PostgreSQL to avoid floating-point errors. They are returned as strings (e.g. `"1500.00"`).
- **Errors:** one central error middleware maps `AppError`, Zod, malformed JSON, JWT and PostgreSQL errors to clean JSON; stack traces and raw SQL errors are never exposed.

## ☁️ Deployment (Vercel + NeonDB)

- **Database (NeonDB):** create a project, copy the **pooled** connection string (hostname contains `-pooler`) into `DATABASE_URL`, then run `npm run db:init` once.
- **Backend (Vercel):** import the GitHub repository at vercel.com/new. Vercel detects Express automatically
  (entry point `src/app.ts` exports the app as its default export), so no build command or output directory is needed.
  Add the environment variables `DATABASE_URL`, `JWT_SECRET` and `JWT_EXPIRES_IN`, then deploy.
- The `pg` Pool is registered with `attachDatabasePool` from `@vercel/functions`, so idle connections are closed cleanly on Vercel's Fluid compute.


