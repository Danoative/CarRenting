# Backend Guide

This guide is the handoff contract for the backend implementation of the Velora car rental frontend. The frontend is currently backed by `frontend/api.js`, which uses browser-local mock data. Replace those functions with HTTP requests while keeping the response shapes below stable.

## Recommended implementation

Use Node.js with Express or the course's preferred servlet stack, MySQL 8+, and a parameterized database driver. Keep the frontend and backend on separate local ports during development:

- Frontend: `http://localhost:5173`
- API: `http://localhost:4000`

`backend/src/server.js` is intentionally small and dependency-free. It only proves the API process can start and documents the missing routes by returning `501`. The real implementation belongs in route, service, validation, and database modules.

## API contract

All JSON errors should use this shape:

```json
{
  "error": "SHORT_ERROR_CODE",
  "message": "Human-readable explanation"
}
```

### Authentication

| Method | Endpoint | Auth | Expected result |
| --- | --- | --- | --- |
| `POST` | `/api/auth/register` | Public | `201` with the new safe user object |
| `POST` | `/api/auth/login` | Public | `200` with safe user object and an `HttpOnly` session cookie |
| `POST` | `/api/auth/logout` | Session | `204`; revoke the current session |
| `GET` | `/api/me` | Session | `200` with the current safe user object |

Register accepts `name`, `email`, `phone`, and `password`. Login accepts `email` and `password`. Never return `password_hash`.

Safe user object:

```json
{
  "id": "USR-1001",
  "name": "Demo Customer",
  "email": "demo@example.com",
  "phone": "+84 901 234 567",
  "role": "USER"
}
```

### Cars

| Method | Endpoint | Auth | Query parameters |
| --- | --- | --- | --- |
| `GET` | `/api/cars` | Public or session | `status`, `search`, `sort` |

Each car should include `id`, `model`, `type`, `plate`, `area`, `rate`, `status`, `seats`, `fuel`, and `transmission`. The values for `status` are exactly `AVAILABLE`, `RENTED`, and `MAINTENANCE` because the frontend maps them to badges.

### Rentals and payments

| Method | Endpoint | Auth | Expected result |
| --- | --- | --- | --- |
| `POST` | `/api/rentals` | `USER` | `201` reservation plus transaction IDs |
| `GET` | `/api/rentals/me` | `USER` | `200` active reservation or `null` |
| `DELETE` | `/api/rentals/:id` | Owner or `ADMIN` | `204` after cancellation |

The create payload is:

```json
{
  "driverLicenseId": "B2-884193",
  "driverClass": "B2",
  "fullName": "Demo Customer",
  "phone": "+84 901 234 567",
  "email": "demo@example.com",
  "nationality": "Vietnamese",
  "address": "District 3, Ho Chi Minh City",
  "birthYear": 1998,
  "carId": "CAR-001",
  "start": "2026-12-01T09:00:00+07:00",
  "end": "2026-12-02T09:00:00+07:00",
  "paymentMethod": "Mobile Banking",
  "paymentTiming": "Pay in advance"
}
```

The backend must calculate `total`; ignore any browser-provided total. Validate that:

- every required field is present and belongs to the authenticated user where appropriate;
- the birth year makes the driver at least 18;
- the driver class is `B1` or `B2`;
- `end` is after `start` and the duration is strictly greater than two hours;
- the car exists and is `AVAILABLE`;
- the selected car has no overlapping active rental; use a transaction or row lock so two requests cannot reserve it at once;
- the payment method and timing are from the allowed values;
- a customer cannot create a second active reservation if that is the chosen business rule.

Return a reservation with `id`, `transactionId`, `userId`, `userName`, `carId`, `carModel`, all driver fields, `start`, `end`, `paymentMethod`, `paymentTiming`, `total`, `status`, and `createdAt`.

The course brief describes payment as a dummy feature. For this version, create an internal transaction record but do not call a real payment provider. Keep the provider integration behind a service interface for later work.

### Admin dashboard

Every route below must require a valid session whose database role is exactly `ADMIN`. Do not rely on the URL or a role value from the request body.

| Method | Endpoint | Auth | Purpose |
| --- | --- | --- | --- |
| `GET` | `/api/admin/summary` | `ADMIN` | Counts for users, online users, cars by status, and admins |
| `GET` | `/api/admin/users` | `ADMIN` | Account management records |
| `GET` | `/api/admin/rentals` | `ADMIN` | All rentals with optional car/status filters |
| `GET` | `/api/admin/transactions` | `ADMIN` | All transactions |
| `PATCH` | `/api/admin/users/:id` | `ADMIN` | Future account edit action |
| `DELETE` | `/api/admin/users/:id` | `ADMIN` | Future account delete action |

The dashboard currently renders the following summary fields: `totalUsers`, `onlineUsers`, `totalCars`, `rentedCars`, `maintenanceCars`, and `totalAdmins`.

## Session and security requirements

1. Hash passwords with Argon2id or bcrypt. Passwords are hashed, not reversibly encrypted.
2. Generate a cryptographically random session token, store only its hash in `sessions`, and send the raw token only in a `Secure`, `HttpOnly`, `SameSite=Lax` cookie.
3. Enforce an eight-hour expiration by default and revoke sessions on logout.
4. Add CSRF protection if the chosen cookie/session setup needs it.
5. Use parameterized queries everywhere. Never interpolate search strings or IDs into SQL.
6. Validate and normalize email, phone, date, enum, and numeric fields on the server.
7. Do not expose password hashes, session token hashes, device fingerprints, or private database fields in API responses.
8. The same-device rule from the brief should be implemented as a clear policy: either reject a new active session with the same device fingerprint or revoke the older session. Hash the fingerprint and document the choice.
9. Add rate limiting and generic login errors so account existence is not leaked.
10. Use an allowlist for CORS containing the configured client origin only.
11. Log security events without logging passwords, raw cookies, or full personal data.
12. Enforce the admin role in middleware before every admin controller.

## Database starter

`backend/schema.sql` creates `users`, `sessions`, `cars`, `rentals`, and `transactions`. The overlap index on `rentals` is a starting point; the booking service still needs a transaction-level overlap check:

```sql
WHERE car_id = ?
  AND status = 'Confirmed'
  AND rental_start < :requested_end
  AND rental_end > :requested_start
```

Use a database transaction to check availability, insert the rental, update the car status, and insert the transaction record as one unit. Roll back all changes if any step fails.

## Connecting the frontend

1. Add an API base URL, for example `window.__VELORA_API_BASE__ = "http://localhost:4000/api"`, before `app.js` or use a build-time environment variable.
2. Replace the mock methods in `frontend/api.js` with `fetch` calls using `credentials: "include"`.
3. Keep `api.getCurrentUser()` synchronous in the UI only if a boot-time `/api/me` request is cached; otherwise add an initial loading state.
4. Replace the local `localStorage` rental draft with a short-lived in-memory draft if personal data should not persist in the browser.
5. Keep the UI validation for fast feedback, but always repeat every rule on the backend.
6. Test `401`, `403`, `404`, `409` (overlap), `422` (validation), and `500` states in the UI.

## Suggested implementation order

1. Create the MySQL database from `schema.sql` and seed cars plus one admin account.
2. Add config loading and a connection pool.
3. Implement password hashing, login, logout, session middleware, and `GET /api/me`.
4. Implement `GET /api/cars` and connect the fleet page.
5. Implement rental validation and transaction-safe reservation creation.
6. Implement current-user rental details and cancellation.
7. Add admin middleware and the dashboard queries.
8. Add automated tests for age, duration, overlap, authorization, and session expiry.
9. Run a security pass before switching the frontend from mock mode.
