import "dotenv/config";
import * as db from "./server/db";

async function main() {
  const users = await db.getAllUsers();
  console.log(JSON.stringify(users, null, 2));
}

main().catch(console.error);
