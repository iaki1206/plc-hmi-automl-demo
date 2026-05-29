import { getDb } from '../server/db.js';
import { mlExperiments } from '../drizzle/schema.js';
import { eq } from 'drizzle-orm';
import * as dotenv from 'dotenv';
dotenv.config();
process.env.DATABASE_URL = "mysql://neoflame:neoflame@localhost:3306/neoflame";

async function run() {
  const db = await getDb();
  if (!db) {
    console.log("DB NOT AVAIL");
    return;
  }
  try {
    const result = await db.select({ id: mlExperiments.id })
      .from(mlExperiments)
      .where(eq(mlExperiments.datasetTag, 'HAI-21.03'))
      .limit(1);
    console.log("SUCCESS!", result);
  } catch (err: any) {
    console.log("ACTUAL ERROR MESSAGE:");
    console.log(err.message);
    if (err.cause) console.log("CAUSE:", err.cause);
  }
  process.exit(0);
}
run();
