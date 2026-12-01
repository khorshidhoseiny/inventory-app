# Inventory app

The root npm workspace contains a React/Vite client in `client/`, an Express API in `server/`, and shared API contracts in `shared/` (imported as `@inventory/shared`). The API connects to MongoDB through Mongoose.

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

## Application shell and quality checks

The overview shows the live API connection. Switch between English and Persian or light and dark themes from the header. Preferences are saved in the current browser. The stock route requires an active account and redirects to the bilingual email sign-in form. Sessions use rotating HttpOnly access and refresh cookies, in-memory CSRF tokens, and automatic restoration across reloads and coordinated browser tabs.

Set a unique random `SESSION_SECRET` of at least 32 characters in every deployed environment. Changing it invalidates every issued JWT. The local and production cookie names and flags are selected automatically from `NODE_ENV`.

Run `npm run lint` to check both workspaces, `npm run format` to format source files, and `npm test` for the client and server tests. With the local database running and the server environment file configured, install a browser with `npx playwright install chromium`, then run `npm run verify` for the same checks as CI. Set `CHROMIUM_PATH` to use an existing Chromium executable.

## Registration email and initial Admin

Development defaults to the in-memory email transport. To send real verification email, set `EMAIL_TRANSPORT=smtp` and provide the Brevo SMTP host, port, user, password and verified `MAIL_FROM` address documented in `server/.env.example`. Production configuration rejects the memory transport. Verification links use `APP_BASE_URL` and expire after 24 hours.

The API never creates an Admin during startup. With an empty User collection, set `ADMIN_NAME`, `ADMIN_EMAIL` and `ADMIN_PASSWORD` in the protected server environment and run:

```sh
npm run seed:admin --workspace server
```

The seed is idempotent once an Admin exists and refuses to bootstrap over existing non-Admin Users.
