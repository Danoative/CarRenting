# Velora Car Rental

Velora is a car rental app with customer booking, payment selection, reservation tracking, and operations workspaces for admins, managers, staff, and technicians. The frontend and API run from the same Node.js server, with MySQL storing accounts, cars, reservations, transactions, and workflow reports.
Public Web: https://carrenting-jubo.onrender.com/homepage
## Requirements

- Node.js 18 or newer
- MySQL 8 or newer

## Configure the database connection

The backend reads database settings from `backend/.env`. Set the following values for your local MySQL instance:

```dotenv
DB_HOST=localhost
DB_PORT=3306
DB_NAME=velora
DB_USER=your_mysql_user
DB_PASSWORD=your_mysql_password
```

Keep `backend/.env` private. Do not commit database credentials or production passwords.

## Create a fresh database

From the project root, create the current schema and load the demo fleet:

```sh
mysql -u root -p < backend/schema.sql
mysql -u root -p < backend/seed-cars.sql
```

Enter your MySQL password when prompted. `schema.sql` creates the `velora` database and its tables; `seed-cars.sql` adds or refreshes 20 demo cars. These scripts do not create demo user accounts; use the account seed below.

`backend/reset-database.sql` is an alternative full reset script. It drops the existing `velora` database and recreates it, so running it permanently removes existing users, reservations, transactions, and reports.

### Existing databases and migrations

The current `schema.sql` already includes the latest schema, including date-only rental columns. For a database created from an older schema, apply any migrations that have not already been applied, in filename/date order. Migrations are manual and should only be run once. For example, apply the date-only reservation migration with:

```sh
mysql -u root -p velora < backend/migrations/20261214_reservation_date_only.sql
```

That migration converts `rentals.rental_start` and `rentals.rental_end` from date-time columns to `DATE`. Check the migration files and your current schema before applying upgrades to a database that has already been migrated.

Reservations are stored as MySQL `DATE` values (`YYYY-MM-DD`). The interface displays pickup and return dates as `DD/MM/YYYY`; the return date must be after the pickup date.

## Seed demo accounts

Install the backend dependencies, then seed the accounts:

```sh
npm install --prefix backend
npm --prefix backend run seed:demo-users
```

The seed hashes passwords before storing them. Default local demo credentials are:

| Role | Email | Password |
| --- | --- | --- |
| Admin | `admin@velora.test` | `demo_admin` |
| Manager | `manager@velora.test` | `demo_password` |
| Staff | `staff@velora.test` | `demo_password` |
| Technician | `technician@velora.test` | `demo_password` |
| Customer | `demo@velora.test` | `demo_customer` |

You can override the passwords in `backend/.env` with `DEMO_ADMIN_PASSWORD`, `DEMO_PASSWORD` (manager, staff, and technician), and `DEMO_CUSTOMER_PASSWORD`. Every password must be at least 8 characters and no more than 72 bytes. Seeding again resets passwords and re-enables accounts only when the account's seeded ID, email, and role all match; it also revokes that account's active sessions. Conflicting accounts are left unchanged.

These credentials are for local demos only. Change them before exposing the app to other users.

## Run the app

From the project root:

```sh
npm start
```

Open <http://localhost:5173>. The root server serves the frontend and the API from the same origin; API routes use `/api`. The MySQL service must be running and `backend/.env` must contain valid database settings.

The admin dashboard entry path is generated each time the server starts. Sign in with an admin account and use the **Admin dashboard** link in the navigation. The dashboard also checks the signed-in account's role.

The payment flow is a project demo and does not charge a real card.
