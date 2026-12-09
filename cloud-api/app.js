import express from "express";

export function createApp(database) {
  const app = express();

  app.disable("x-powered-by");

  app.get("/api/health", (_request, response) => {
    response.json({ status: "ok" });
  });

  app.get("/api/ready", async (_request, response) => {
    if (!database) {
      return response.status(503).json({ status: "not_ready" });
    }

    try {
      await database.query("SELECT 1");
      response.json({ status: "ready", database: "connected" });
    } catch {
      response.status(503).json({ status: "not_ready" });
    }
  });

  app.use((_request, response) => {
    response.status(404).json({ error: "not_found" });
  });

  return app;
}
