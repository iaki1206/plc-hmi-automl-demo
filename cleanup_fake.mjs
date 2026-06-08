import { drizzle } from "drizzle-orm/mysql2";
import mysql from "mysql2/promise";
import { config } from "dotenv";

config();

const DATABASE_URL = process.env.DATABASE_URL;
const connection = await mysql.createConnection(DATABASE_URL);

async function clean() {
  console.log("Removing fake data...");
  await connection.execute(`DELETE FROM ingested_records WHERE id > 0`);
  await connection.execute(`DELETE FROM ingested_datasets WHERE id > 0`);
  console.log("Cleaned.");
}

clean().then(() => process.exit(0)).catch(e => { console.error(e); process.exit(1); });
