import { getDb } from "../server/db";
import { mlExperimentRuns } from "../drizzle/schema";

async function main() {
  const db = await getDb();
  if (!db) {
    console.error("No DB connection");
    process.exit(1);
  }
  const runs = await db.select().from(mlExperimentRuns);
  console.log(runs);
  process.exit(0);
}
main();
