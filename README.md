# Velora Car Rental

Velora is a car rental app with a customer booking flow, fleet browsing, and an admin dashboard.

## Requirements

- Node.js 18 or newer
- MySQL 8 or newer

## Set up the database

From the project root, run the schema and sample-car scripts using the MySQL command-line client:

```sh
mysql -u root -p < backend/schema.sql
mysql -u root -p < backend/seed-cars.sql
```

The scripts create the `velora` database and add 20 demo cars. The existing `backend/.env` is configured for MySQL on `localhost:3306`, using the `velora` database and the `root` account. Keep its database password private; the MySQL commands prompt for it.

To seed demo accounts:

1. Install backend dependencies: `npm install --prefix backend`.
2. Run the account seed: `npm --prefix backend run seed:demo-users`.

The seed script uses `DEMO_PASSWORD` from `backend/.env`, or `123456` if it is unset. The current `DEMO_ADMIN_PASSWORD` and `DEMO_USER_PASSWORD` entries are not read by the seed script. Existing accounts are skipped and their passwords are not changed.

| Role | Email |
| --- | --- |
| Admin | `admin@velora.test` |
| Manager | `manager@velora.test` |
| Staff | `staff@velora.test` |
| Technician | `technician@velora.test` |
| Customer | `demo@velora.test` |

These credentials are for local demos only.

## Run the app

Start the frontend from the project root:

```sh
npm run dev
```

Open `http://localhost:5173`. To start the backend in another terminal, first configure `backend/.env`, then run:

```sh
npm --prefix backend run dev
```

The backend listens on `http://localhost:4000`. The frontend can be run without installing dependencies; see [BACKEND_GUIDE.md](./BACKEND_GUIDE.md) for backend details.
