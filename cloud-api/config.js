const REQUIRED_DATABASE_ENV = [
  "DB_HOST",
  "DB_NAME",
  "DB_USER",
  "DB_PASSWORD",
];

export function getConfig(environment = process.env) {
  const isDatabaseConfigured = REQUIRED_DATABASE_ENV.some((key) => environment[key]);
  const missing = isDatabaseConfigured
    ? REQUIRED_DATABASE_ENV.filter((key) => !environment[key])
    : [];

  if (missing.length > 0) {
    throw new Error(`Missing required environment variables: ${missing.join(", ")}`);
  }

  const port = Number.parseInt(environment.PORT || "3000", 10);
  const databasePort = Number.parseInt(environment.DB_PORT || "3306", 10);

  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error("PORT must be an integer between 1 and 65535");
  }

  if (!Number.isInteger(databasePort) || databasePort < 1 || databasePort > 65535) {
    throw new Error("DB_PORT must be an integer between 1 and 65535");
  }

  return {
    port,
    database: isDatabaseConfigured
      ? {
          host: environment.DB_HOST,
          port: databasePort,
          database: environment.DB_NAME,
          user: environment.DB_USER,
          password: environment.DB_PASSWORD,
          charset: "utf8mb4",
          waitForConnections: true,
          connectionLimit: 5,
          queueLimit: 0,
          enableKeepAlive: true,
          ssl: environment.DB_SSL === "true" ? { rejectUnauthorized: true } : undefined,
        }
      : null,
  };
}
