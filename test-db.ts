import { getAllIncidents } from "./server/db";

async function main() {
  console.log("Fetching incidents...");
  try {
    const res = await getAllIncidents();
    console.log("Incidents:", res.length);
  } catch (err) {
    console.error("Error:", err);
  }
  process.exit(0);
}

main();
