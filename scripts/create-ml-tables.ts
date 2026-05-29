import { getDb } from '../server/db.js';
import { sql } from 'drizzle-orm';
import * as dotenv from 'dotenv';
dotenv.config();
process.env.DATABASE_URL = "mysql://neoflame:neoflame@localhost:3306/neoflame";

async function run() {
  const db = await getDb();
  if (!db) {
    console.log("Database not available.");
    return;
  }
  
  console.log("Creating ml_experiments table...");
  try {
    await db.execute(sql`
      CREATE TABLE IF NOT EXISTS \`ml_experiments\` (
        \`id\` int AUTO_INCREMENT NOT NULL,
        \`name\` varchar(255) NOT NULL,
        \`description\` text,
        \`datasetTag\` varchar(128),
        \`notes\` text,
        \`configSnapshot\` json,
        \`status\` enum('active','completed','archived') NOT NULL DEFAULT 'active',
        \`runCount\` int NOT NULL DEFAULT 0,
        \`bestF1\` float,
        \`bestAuc\` float,
        \`bestAccuracy\` float,
        \`createdBy\` int,
        \`createdAt\` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
        \`updatedAt\` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        CONSTRAINT \`ml_experiments_id\` PRIMARY KEY(\`id\`)
      )
    `);
    console.log("ml_experiments table created successfully.");
  } catch (e: any) {
    console.error("Error creating ml_experiments:", e.message);
  }

  console.log("Creating ml_experiment_runs table...");
  try {
    await db.execute(sql`
      CREATE TABLE IF NOT EXISTS \`ml_experiment_runs\` (
        \`id\` int AUTO_INCREMENT NOT NULL,
        \`experimentId\` int NOT NULL,
        \`runNumber\` int NOT NULL,
        \`algorithm\` varchar(128) NOT NULL,
        \`hyperparams\` json,
        \`dataSources\` json,
        \`tp\` int,
        \`fp\` int,
        \`tn\` int,
        \`fn\` int,
        \`accuracy\` float,
        \`precision\` float,
        \`recall\` float,
        \`f1Score\` float,
        \`rocAuc\` float,
        \`falsePositiveRate\` float,
        \`durationSeconds\` int,
        \`featureImportance\` json,
        \`notes\` text,
        \`sessionId\` int,
        \`status\` enum('running','completed','failed') NOT NULL DEFAULT 'running',
        \`startedAt\` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
        \`completedAt\` timestamp,
        CONSTRAINT \`ml_experiment_runs_id\` PRIMARY KEY(\`id\`)
      )
    `);
    console.log("ml_experiment_runs table created successfully.");
  } catch (e: any) {
    console.error("Error creating ml_experiment_runs:", e.message);
  }

  console.log("Adding foreign keys...");
  try {
    await db.execute(sql`
      ALTER TABLE \`ml_experiment_runs\` 
      ADD CONSTRAINT \`ml_experiment_runs_experimentId_ml_experiments_id_fk\` 
      FOREIGN KEY (\`experimentId\`) REFERENCES \`ml_experiments\`(\`id\`) ON DELETE cascade ON UPDATE NO ACTION
    `);
    console.log("Foreign key for ml_experiment_runs added.");
  } catch (e: any) {
    console.log("Non-blocking notice (key might exist):", e.message);
  }

  try {
    await db.execute(sql`
      ALTER TABLE \`ml_experiments\` 
      ADD CONSTRAINT \`ml_experiments_createdBy_users_id_fk\` 
      FOREIGN KEY (\`createdBy\`) REFERENCES \`users\`(\`id\`) ON DELETE NO ACTION ON UPDATE NO ACTION
    `);
    console.log("Foreign key for ml_experiments added.");
  } catch (e: any) {
    console.log("Non-blocking notice (key might exist):", e.message);
  }

  console.log("Done!");
  process.exit(0);
}

run();
