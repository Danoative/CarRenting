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

The backend placeholder listens on `http://localhost:4000` and exposes `/api/health`. All other routes intentionally return `501 NOT_IMPLEMENTED` until the backend is implemented. See [BACKEND_GUIDE.md](./BACKEND_GUIDE.md).

## Demo accounts

- Admin: `admin@velora.test` / `admin123`
- Customer: any email / any password with 6 or more characters

The mock API stores demo state in browser `localStorage`, creates a short-lived session cookie, and expires sessions after eight hours. This is for demonstrating the UI only; it is not production authentication.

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
