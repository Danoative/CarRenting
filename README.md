# Velora Car Rental

Velora is a frontend-first car rental project based on the supplied project brief. It includes the customer booking flow, a payment placeholder, a reservation detail page, fleet availability, persistent light/dark theme, and a role-protected admin dashboard.

The project lives in this `car-rental-app` folder. The original documentation `.docx` remains outside it in the parent `project` folder.

## Run it

Requirements: Node.js 18 or newer. No npm install is required for the frontend prototype.

```bash
npm run dev
```

Open `http://localhost:5173`.

To run the backend skeleton in another terminal:

```bash
cd backend
npm run dev
```

The backend listens on `http://localhost:4000`. Configure the MySQL connection in `backend/.env` before using account, reservation, and report features. See [BACKEND_GUIDE.md](./BACKEND_GUIDE.md).

### Reservation and transaction IDs

New bookings use readable paired references such as `RES-00000001` and `TXN-00000001`. The database sequence starts from `1` when newly created or reset; rolled-back bookings may leave gaps. For existing databases, apply `backend/migrations/003_rental_id_sequence.sql`. To inspect the latest references, run `SELECT id AS reservation_id, transaction_id FROM rentals ORDER BY created_at DESC;` in the `velora` database.

Each reservation records the selected car's parking area for both pickup and return, so its roadmap stays consistent if the fleet location is edited later. For existing databases, apply `backend/migrations/005_rental_pickup_return_areas.sql`; existing reservations are backfilled from their car's current parking area.

### Customer feedback reports

Customers can share a review or categorized report from `/feedback`, then read staff replies in their account. Staff, Managers, and Admins can reply to customer feedback from their Staff or Manager page. Staff can also send private internal reports to Managers; Managers and Admins can reply, and only the report author can see those replies. For an existing database, apply `backend/migrations/001_customer_feedback.sql` and then `backend/migrations/002_feedback_conversations_and_staff_reports.sql` after selecting the `velora` database. Apply `backend/migrations/004_maintenance_report_workflow.sql` to existing databases to support manager-approval statuses and technician reports without a rental. New databases created from `backend/schema.sql` or `backend/reset-database.sql` include all feedback, internal-report, and maintenance workflow tables.

### Use from devices on the same network

Both servers listen on all network interfaces. To open Velora from another device, use the host computer's private IPv4 address (find it with `ipconfig` on Windows), for example `http://192.168.0.106:5173`. The frontend automatically targets the API at the same host on port `4000`.

The API only accepts browser origins listed in `CLIENT_ORIGINS`. Copy `backend/.env.example` to `backend/.env`, replace `YOUR_LAN_IP` with the host computer's private IPv4 address, and restart the backend. Keep the exact frontend origins, including the port; do not use `*` because the API uses credentialed requests. Ensure the host firewall allows inbound TCP ports `5173` and `4000` on the Private network profile, and keep the devices on the same non-guest network.

Verify from another device by opening `http://<HOST_LAN_IP>:4000/api/health`; it should return JSON with `"status":"ok"`. Then open `http://<HOST_LAN_IP>:5173` to use the app.

Staff, technician, and manager page requests are checked by the frontend server against the backend session before their HTML is returned. The frontend server expects the API at `http://127.0.0.1:4000/api` by default; set `VELORA_API_BASE_URL` on the frontend server if the backend address differs, and keep the browser-facing API base configured to match. The frontend and API must use the same browser-visible hostname so the `HttpOnly` session cookie reaches both servers. The API also enforces role permissions independently for protected data and actions.

## MySQL demo data

Run `backend/schema.sql` in MySQL to create the database, then run `backend/seed-cars.sql` to add 20 cars. To seed demo accounts after configuring `backend/.env` and installing the backend dependencies, run `npm --prefix backend run seed:demo-users`. The account passwords are bcrypt-hashed in MySQL; set `DEMO_PASSWORD` in `backend/.env` to override the local default.

Demo account emails (all use `123456` by default):

- Admin: `admin@velora.test`
- Manager: `manager@velora.test`
- Staff: `staff@velora.test`
- Technician: `technician@velora.test`
- Customer: `demo@velora.test`

The account seeder skips a demo account when its email or ID already exists; it does not reset existing passwords. The shared default password is for local/demo databases only—use a unique strong password for any deployed environment.

## Product routes

| Route | Purpose |
| --- | --- |
| `/homepage` | Service introduction, featured fleet, and quick search |
| `/login` | Customer/admin login |
| `/registration` | Customer registration |
| `/rentalform` | Driver details, car selection, and rental window |
| `/cardetails` | Fleet table with availability and filters |
| `/payment` | Dummy payment selection and confirmation |
| `/rentaldetails` | Logged-in customer's reservation and cancellation |
| `/feedback` | Customer reviews, reports, staff responses, and report history |
| `/admindashboard` | Admin-only stats, accounts, rentals, and transactions |

## Project structure

```text
car-rental-app/
├── frontend/
│   ├── index.html       # HTML shell
│   ├── styles.css       # Responsive visual system
│   ├── app.js           # Routes, screens, forms, and UI interactions
│   └── api.js           # Mock API boundary to replace with fetch calls
├── backend/
│   ├── src/server.js    # Runnable backend route skeleton
│   ├── schema.sql       # MySQL starter schema
│   ├── .env.example
│   └── package.json
├── server.js            # Dependency-free frontend static server
├── package.json
├── BACKEND_GUIDE.md
└── README.md
```

## Frontend handoff notes

`frontend/api.js` is the integration seam. The UI calls `api.login`, `api.register`, `api.getCars`, `api.createRental`, `api.getMyRental`, `api.cancelRental`, and `api.getAdminData`. Replace the mock implementations with `fetch` requests that follow the contract in [BACKEND_GUIDE.md](./BACKEND_GUIDE.md), while keeping the returned object shapes stable.

The browser mock is deliberately complete enough to demo the user journey:

1. Log in or register.
2. Fill the driver details and choose an available car.
3. Select a rental window longer than two hours.
4. Confirm the dummy payment.
5. Review or cancel the reservation from `/rentaldetails`.
6. Log in as the demo admin to inspect `/admindashboard`.

## Important production changes

The current browser mock is not a security boundary. The backend must own password hashing, session validation, role checks, rental conflict checks, pricing, transaction state, and admin authorization. Do not trust totals, role values, availability, or user IDs sent from the browser.
