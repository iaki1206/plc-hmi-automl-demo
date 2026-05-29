import { getDb, createExperiment } from './server/db.js';

async function run() {
  try {
    await createExperiment({
      experimentId: 'test-error-1234',
      title: 'test-error-1234',
      createdBy: 346,
    } as any);
  } catch (err: any) {
    console.log("ACTUAL ERROR MESSAGE:");
    console.log(err.message);
    if (err.cause) console.log("CAUSE:", err.cause);
  }
  process.exit(0);
}
run();
