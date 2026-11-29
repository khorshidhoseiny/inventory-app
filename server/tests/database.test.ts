import assert from "node:assert/strict";
import test from "node:test";

import { loadEnvironment } from "../src/config/environment.js";
import {
  connectDatabase,
  disconnectDatabase,
} from "../src/database/connection.js";

test("database connection failures reject without hanging", async () => {
  await assert.rejects(
    connectDatabase({
      uri: "mongodb://127.0.0.1:1/inventory_app_test",
      serverSelectionTimeoutMs: 100,
    }),
  );
});

test(
  "connects to the isolated MongoDB test database",
  { skip: process.env.RUN_DB_TESTS !== "true" },
  async () => {
    const environment = loadEnvironment();
    const databaseName = new URL(environment.MONGODB_TEST_URI).pathname.slice(1);

    assert.match(databaseName, /_test$/);

    const connection = await connectDatabase({
      uri: environment.MONGODB_TEST_URI,
      serverSelectionTimeoutMs:
        environment.MONGODB_SERVER_SELECTION_TIMEOUT_MS,
    });

    try {
      assert.ok(connection.db);
      const result = await connection.db.admin().ping();
      assert.equal(result.ok, 1);
    } finally {
      await disconnectDatabase(connection);
    }
  },
);
