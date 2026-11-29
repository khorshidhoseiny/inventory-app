# Inventory App

Full-stack inventory management application. This foundation uses an npm
workspace with a React/Vite client and an Express/Mongoose API, both written in
TypeScript.

## Prerequisites

- Node.js 24.x
- npm 11.x
- Docker with Docker Compose

## Local setup

1. Install dependencies from the repository root:

   ```bash
   npm ci
   ```

2. Create the server's local environment file:

   ```bash
   cp server/.env.example server/.env
   ```

3. Start the local single-node MongoDB replica set:

   ```bash
   npm run mongo:up
   ```

4. Start the client and server together:

   ```bash
   npm run dev
   ```

The client is available at `http://127.0.0.1:5173`. Vite proxies relative
`/api/v1` requests to the API at `http://127.0.0.1:3000`; the health endpoint is
`GET /api/v1/health`.

## Environment

Server settings are documented in `server/.env.example`. Local `.env` files are
ignored by Git. Keep credentials and deployment-specific connection strings out
of committed files. The default development URI connects to the `inventory_app`
database, while database verification uses the isolated `inventory_app_test`
database.

## Verification commands

```bash
npm run typecheck
npm test
npm run build
npm run test:db
```

`npm run test:db` expects the local MongoDB replica set to be running. Stop the
development database with `npm run mongo:down` when it is no longer needed.
