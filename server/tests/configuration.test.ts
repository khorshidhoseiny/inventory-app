import assert from "node:assert/strict";
import test from "node:test";

import {
  EnvironmentConfigurationError,
  loadEnvironment,
} from "../src/config/environment.js";

test("invalid configuration identifies fields without exposing values", () => {
  const secretValue = "mongodb://user:super-secret@127.0.0.1/database";

  assert.throws(
    () =>
      loadEnvironment({
        NODE_ENV: "development",
        PORT: "not-a-port",
        MONGODB_URI: secretValue,
      }),
    (error: unknown) => {
      assert.ok(error instanceof EnvironmentConfigurationError);
      assert.deepEqual(error.fields, ["PORT"]);
      assert.equal(error.message.includes(secretValue), false);
      assert.equal(error.message.includes("super-secret"), false);
      return true;
    },
  );
});
