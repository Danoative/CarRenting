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

By default, the seed script creates the Admin with `admin1234`, the Customer with `user1234`, and Manager, Staff, and Technician accounts with `demo1234`. Set `DEMO_ADMIN_PASSWORD`, `DEMO_USER_PASSWORD`, or `DEMO_PASSWORD` in `backend/.env` to override those defaults. Existing accounts are skipped and their passwords are not changed.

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

## Deploy on Render

Create one **Web Service** for this repository. Leave the root directory blank (the repository root), use `npm install --prefix backend` as the build command, and `npm start` as the start command. Set these environment variables in Render:

- `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER`, and `DB_PASSWORD`: use the connection values from TiDB.
- `DB_SSL=true`
- `DB_SSL_CA`: optionally set this to the database provider's CA certificate file when its certificate chain is not trusted by Node.js. Relative paths are resolved from `backend`; certificate validation stays enabled.
- `NODE_ENV=production`
- `CLIENT_ORIGINS`: the exact public origin Render assigns to this Web Service, such as `https://your-service.onrender.com`.

Do not set `PORT`; Render provides it. The frontend calls `/api` on the same origin, so no separate frontend service or `VELORA_API_BASE_URL` is needed. After deployment, check `https://your-service.onrender.com/api/health`; this confirms the API process responds but does not verify its database connection. See [BACKEND_GUIDE.md](./BACKEND_GUIDE.md) for backend details.
