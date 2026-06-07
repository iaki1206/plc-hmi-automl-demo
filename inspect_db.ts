import { drizzle } from "drizzle-orm/mysql2";
import mysql from "mysql2/promise";
import { ingestedDatasets, ingestedRecords } from "./drizzle/schema";

async function main() {
  const connection = await mysql.createConnection({
    uri:
      process.env.DATABASE_URL || "mysql://hermes:hermes@localhost:3306/hermes",
  });
  const db = drizzle(connection);

  const datasets = await db.select().from(ingestedDatasets).limit(5);
  console.log("Datasets:", datasets);

  const records = await db.select().from(ingestedRecords).limit(5);
  console.log("Records:", records);

  await connection.end();
}

main().catch(console.error);
