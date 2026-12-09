import mysql from "mysql2/promise";
import { createApp } from "./app.js";
import { getConfig } from "./config.js";

const config = getConfig();
const database = config.database ? mysql.createPool(config.database) : null;
const app = createApp(database);
const server = app.listen(config.port, "0.0.0.0", () => {
  console.log(`Cloud API listening on port ${config.port}`);
});

let isShuttingDown = false;

async function shutdown(signal) {
  if (isShuttingDown) {
    return;
  }

  isShuttingDown = true;
  console.log(`Received ${signal}; shutting down cloud API`);

  server.close(async (error) => {
    if (database) {
      try {
        await database.end();
      } catch {
        console.error("Failed to close the database pool cleanly");
        process.exitCode = 1;
      }
    }

    if (error) {
      console.error("Failed to close the HTTP server cleanly");
      process.exitCode = 1;
    }
  });
}

process.on("SIGTERM", () => void shutdown("SIGTERM"));
process.on("SIGINT", () => void shutdown("SIGINT"));
