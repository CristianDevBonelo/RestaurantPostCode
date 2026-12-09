import assert from "node:assert/strict";
import { once } from "node:events";
import test from "node:test";
import { createApp } from "./app.js";

async function withServer(database, run) {
  const server = createApp(database).listen(0, "127.0.0.1");
  await once(server, "listening");

  try {
    await run(`http://127.0.0.1:${server.address().port}`);
  } finally {
    await new Promise((resolve, reject) => {
      server.close((error) => (error ? reject(error) : resolve()));
    });
  }
}

test("health endpoint reports liveness without exposing database details", async () => {
  await withServer(
    { query: async () => { throw new Error("private database detail"); } },
    async (baseUrl) => {
      const response = await fetch(`${baseUrl}/api/health`);
      assert.equal(response.status, 200);
      assert.deepEqual(await response.json(), { status: "ok" });
    },
  );
});

test("readiness endpoint confirms MariaDB connectivity", async () => {
  await withServer(
    { query: async (sql) => assert.equal(sql, "SELECT 1") },
    async (baseUrl) => {
      const response = await fetch(`${baseUrl}/api/ready`);
      assert.equal(response.status, 200);
      assert.deepEqual(await response.json(), {
        status: "ready",
        database: "connected",
      });
    },
  );
});

test("readiness endpoint reports not ready before MariaDB is configured", async () => {
  await withServer(null, async (baseUrl) => {
    const response = await fetch(`${baseUrl}/api/ready`);
    assert.equal(response.status, 503);
    assert.deepEqual(await response.json(), { status: "not_ready" });
  });
});

test("readiness endpoint returns a generic unavailable response on database failure", async () => {
  await withServer(
    { query: async () => { throw new Error("private database detail"); } },
    async (baseUrl) => {
      const response = await fetch(`${baseUrl}/api/ready`);
      assert.equal(response.status, 503);
      assert.deepEqual(await response.json(), { status: "not_ready" });
    },
  );
});
