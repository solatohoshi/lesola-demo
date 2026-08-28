import "dotenv/config";
import { PrismaClient } from "@prisma/client";

const sourceUrl = process.env.DATABASE_URL;
if (!sourceUrl) throw new Error("DATABASE_URL is required");

const targetName = process.env.TEST_DATABASE_NAME?.trim() || "lesola_test";
if (!/^[a-z0-9_]+$/.test(targetName) || !targetName.endsWith("_test")) {
  throw new Error("TEST_DATABASE_NAME must contain only lowercase letters, numbers, and underscores, and end in _test");
}

const adminUrl = new URL(sourceUrl);
adminUrl.pathname = "/postgres";
adminUrl.search = "";

const admin = new PrismaClient({ datasources: { db: { url: adminUrl.toString() } } });

try {
  const existing = await admin.$queryRawUnsafe<Array<{ exists: number }>>(
    "SELECT 1 AS exists FROM pg_database WHERE datname = $1",
    targetName
  );
  if (existing.length) {
    console.log(`Test database ${targetName} already exists.`);
  } else {
    await admin.$executeRawUnsafe(`CREATE DATABASE "${targetName}"`);
    console.log(`Created isolated test database ${targetName}.`);
  }
} finally {
  await admin.$disconnect();
}
