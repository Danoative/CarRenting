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

All five demo accounts use `DEMO_PASSWORD`, which defaults to `demo1234`. Set a strong value in `backend/.env` before seeding. Running the seed again updates the password for accounts that match the seed's exact demo ID, email, and role, re-enables those demo accounts, and revokes their active sessions; conflicting accounts are left untouched.

| Role | Email |
| --- | --- |
| Admin | `admin@velora.test` |
| Manager | `manager@velora.test` |
| Staff | `staff@velora.test` |
| Technician | `technician@velora.test` |
| Customer | `demo@velora.test` |

These credentials are for local demos only.

## Run the app

Install the backend dependencies, then start the combined frontend and API server from the project root:

```sh
npm install --prefix backend
npm start
```

Open `http://localhost:5173`. The frontend and API are served from the same origin; API routes use `/api`. Configure the local database connection in `backend/.env` before using database-backed features.
