import { PrismaClient } from "@prisma/client";

if (!process.env.DATABASE_URL) {
  throw new Error("DATABASE_URL is not configured.");
}

const db = new PrismaClient();

try {
  const [connection] = await db.$queryRaw`
    SELECT current_database() AS database, current_user AS user
  `;
  console.log(
    `Database connection succeeded (${connection.database}, user ${connection.user}).`,
  );
} catch (error) {
  const message = error instanceof Error ? error.message : "Unknown error";
  const reason =
    message.match(/Can't reach database server at `([^`]+)`/)?.[0] ??
    message.split("\n").find((line) => line.trim()) ??
    "Database connection failed.";
  console.error(`Database connection failed: ${reason}`);
  process.exitCode = 1;
} finally {
  await db.$disconnect();
}
