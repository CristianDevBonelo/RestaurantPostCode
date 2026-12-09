import assert from "node:assert/strict";
import test from "node:test";
import { getConfig } from "./config.js";

test("allows deployment before a MariaDB database exists", () => {
  const config = getConfig({});

  assert.equal(config.port, 3000);
  assert.equal(config.database, null);
});

test("rejects partially configured MariaDB credentials without exposing values", () => {
  assert.throws(
    () => getConfig({ DB_HOST: "db.example", DB_PASSWORD: "do-not-leak" }),
    (error) => {
      assert.match(error.message, /DB_NAME/);
      assert.match(error.message, /DB_USER/);
      assert.doesNotMatch(error.message, /do-not-leak/);
      return true;
    },
  );
});
