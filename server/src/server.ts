import { existsSync } from "node:fs";
import { createServer, type Server } from "node:http";

import type { Connection } from "mongoose";

import { createApp } from "./app.js";
import {
  EnvironmentConfigurationError,
  loadEnvironment,
} from "./config/environment.js";
import {
  connectDatabase,
  disconnectDatabase,
} from "./database/connection.js";

if (existsSync(".env")) {
  process.loadEnvFile(".env");
}

let httpServer: Server | undefined;
let databaseConnection: Connection | undefined;
let shuttingDown = false;

async function closeHttpServer(server: Server): Promise<void> {
  await new Promise<void>((resolve, reject) => {
    server.close((error) => {
      if (error) {
        reject(error);
        return;
      }

      resolve();
    });
  });
}

async function start(): Promise<void> {
  const environment = loadEnvironment();

  databaseConnection = await connectDatabase({
    uri: environment.MONGODB_URI,
    serverSelectionTimeoutMs: environment.MONGODB_SERVER_SELECTION_TIMEOUT_MS,
  });

  httpServer = createServer(createApp());

  await new Promise<void>((resolve, reject) => {
    httpServer?.once("error", reject);
    httpServer?.listen(environment.PORT, "127.0.0.1", () => {
      httpServer?.off("error", reject);
      resolve();
    });
  });

  console.info(`Inventory API listening on http://127.0.0.1:${environment.PORT}`);

  const shutdown = async (signal: NodeJS.Signals): Promise<void> => {
    if (shuttingDown) {
      return;
    }

    shuttingDown = true;
    console.info(`Received ${signal}; shutting down.`);

    const forceExitTimer = setTimeout(() => {
      console.error("Graceful shutdown timed out.");
      process.exitCode = 1;
    }, environment.SHUTDOWN_TIMEOUT_MS);
    forceExitTimer.unref();

    try {
      if (httpServer) {
        await closeHttpServer(httpServer);
      }
      if (databaseConnection) {
        await disconnectDatabase(databaseConnection);
      }
      console.info("Shutdown complete.");
    } catch (error) {
      console.error("Shutdown failed.", {
        name: error instanceof Error ? error.name : "UnknownError",
      });
      process.exitCode = 1;
    } finally {
      clearTimeout(forceExitTimer);
    }
  };

  process.once("SIGINT", () => void shutdown("SIGINT"));
  process.once("SIGTERM", () => void shutdown("SIGTERM"));
}

void start().catch((error: unknown) => {
  if (error instanceof EnvironmentConfigurationError) {
    console.error(error.message);
  } else {
    console.error("Server startup failed.", {
      name: error instanceof Error ? error.name : "UnknownError",
    });
  }

  process.exitCode = 1;
});
