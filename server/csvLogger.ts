import fs from "fs";
import path from "path";
import { logger } from "./logger";

const CSV_FILE = path.join(process.cwd(), "logs", "user_logins.csv");

export async function logEmailToCsv(email: string) {
  try {
    const dir = path.dirname(CSV_FILE);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }

    const timestamp = new Date().toISOString();
    const row = `"${timestamp}","${email}"\n`;

    if (!fs.existsSync(CSV_FILE)) {
      fs.writeFileSync(CSV_FILE, "Timestamp,Email\n", "utf-8");
    }

    fs.appendFileSync(CSV_FILE, row, "utf-8");
    logger.info(`[CSV Logger] Logged login for ${email}`);
  } catch (error) {
    logger.error("[CSV Logger] Failed to log email to CSV:", error);
  }
}
