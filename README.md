# Inventory app

The root npm workspace contains a React/Vite client in `client/` and an Express API in `server/`. Both use TypeScript. The API connects to MongoDB through Mongoose.

## Local development

Install Node.js 24, npm 11, and Docker with Compose. From the repository root, run:

```sh
npm ci
cp -n server/.env.example server/.env
docker compose up -d --wait
npm run dev
```

Open http://localhost:5173. The page checks `/api/v1/health` through the Vite proxy and displays the API connection status. The API defaults to port 3000. Its settings are in `server/.env`. MongoDB listens on loopback port 27017. Compose initializes the single-node replica set and retains its data in a named volume.

## Verification

With MongoDB running, use `npm test` for configuration, database connection, and HTTP health checks. Tests use the local `inventory_app_test` database. Run `npm run typecheck` and `npm run build` for both workspaces.

Stop the development processes with Ctrl+C. Run `docker compose down` to stop the database while retaining its data.
