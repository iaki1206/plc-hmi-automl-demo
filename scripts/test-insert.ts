import { getDb, createExperiment } from './server/db.js';
import * as dotenv from 'dotenv';
dotenv.config();

async function test() {
  try {
    console.log('Inserting...');
    await createExperiment({
      experimentId: 'test-error-1234',
      title: 'test-error-1234',
      description: null,
      createdBy: 346,
    });
    console.log('Success!');
  } catch (err) {
    console.error('Error inserting:', err);
  }
  process.exit(0);
}
test();
