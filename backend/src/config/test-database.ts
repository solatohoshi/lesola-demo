export function assertSafeTestDatabase() {
  if (process.env.NODE_ENV !== "test") {
    throw new Error("Refusing to run integration tests unless NODE_ENV=test");
  }

  const rawUrl = process.env.DATABASE_URL;
  if (!rawUrl) throw new Error("DATABASE_URL is required for integration tests");

  let databaseName = "";
  try {
    const parsed = new URL(rawUrl);
    databaseName = decodeURIComponent(parsed.pathname.replace(/^\//, ""));
  } catch {
    throw new Error("DATABASE_URL must be a valid PostgreSQL URL");
  }

  if (!databaseName.endsWith("_test")) {
    throw new Error(`Refusing to run integration tests against database "${databaseName}"; its name must end in _test`);
  }
}
