/**
 * Comprehensive Integration Test Script
 * Tests critical workflows end-to-end
 */

import { spawn } from "child_process";
import path from "path";
import { fileURLToPath } from "url";
import { dirname } from "path";

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

interface TestResult {
  name: string;
  passed: boolean;
  error?: string;
  duration: number;
}

const results: TestResult[] = [];

async function runTest(
  name: string,
  testFn: () => Promise<void>
): Promise<void> {
  const startTime = Date.now();
  try {
    await testFn();
    results.push({
      name,
      passed: true,
      duration: Date.now() - startTime,
    });
    console.log(`✅ ${name} - PASSED (${Date.now() - startTime}ms)`);
  } catch (error) {
    results.push({
      name,
      passed: false,
      error: error instanceof Error ? error.message : String(error),
      duration: Date.now() - startTime,
    });
    console.log(
      `❌ ${name} - FAILED: ${error instanceof Error ? error.message : String(error)}`
    );
  }
}

// Test 1: Python SHAP script availability
async function testSHAPScript(): Promise<void> {
  const scriptPath = path.join(__dirname, "server", "shap_explainer.py");
  const fs = await import("fs");
  if (!fs.existsSync(scriptPath)) {
    throw new Error(`SHAP script not found at ${scriptPath}`);
  }
}

// Test 2: Python adversarial script availability
async function testAdversarialScript(): Promise<void> {
  const scriptPath = path.join(__dirname, "server", "adversarial_attacks.py");
  const fs = await import("fs");
  if (!fs.existsSync(scriptPath)) {
    throw new Error(`Adversarial script not found at ${scriptPath}`);
  }
}

// Test 3: NSL-KDD dataset availability
async function testNSLKDDDataset(): Promise<void> {
  const datasetPath = "/home/ubuntu/nsl-kdd-dataset/KDDTrain+.csv";
  const fs = await import("fs");
  if (!fs.existsSync(datasetPath)) {
    throw new Error(`NSL-KDD dataset not found at ${datasetPath}`);
  }
}

// Test 4: Database connection
async function testDatabaseConnection(): Promise<void> {
  const { getDb } = await import("./server/db.js");
  const db = await getDb();
  if (!db) {
    throw new Error("Database connection failed");
  }
}

// Test 5: Baseline metrics table
async function testBaselineMetricsTable(): Promise<void> {
  const { getDb } = await import("./server/db.js");
  const db = await getDb();
  if (!db) throw new Error("Database not available");

  const result: any = await db.execute(
    "SELECT COUNT(*) as count FROM baseline_metrics"
  );
  const rows = Array.isArray(result) ? result[0] || result : result.rows || [];
  const count = rows.length > 0 ? rows[0].count : 0;
  console.log(`   Found ${count} baseline metrics in database`);
}

// Test 6: Dataset table
async function testDatasetTable(): Promise<void> {
  const { getDb } = await import("./server/db.js");
  const db = await getDb();
  if (!db) throw new Error("Database not available");

  const result: any = await db.execute(
    "SELECT COUNT(*) as count FROM datasets"
  );
  const rows = Array.isArray(result) ? result[0] || result : result.rows || [];
  const count = rows.length > 0 ? rows[0].count : 0;
  console.log(`   Found ${count} datasets in database`);
}

// Main test runner
async function runAllTests(): Promise<void> {
  console.log("\n🔍 Starting Comprehensive Integration Tests\n");
  console.log("=".repeat(60));

  await runTest("Python SHAP Script Availability", testSHAPScript);
  await runTest(
    "Python Adversarial Script Availability",
    testAdversarialScript
  );
  await runTest("NSL-KDD Dataset Availability", testNSLKDDDataset);
  await runTest("Database Connection", testDatabaseConnection);
  await runTest("Baseline Metrics Table", testBaselineMetricsTable);
  await runTest("Dataset Table", testDatasetTable);

  console.log("\n" + "=".repeat(60));
  console.log("\n📊 Test Results Summary\n");

  const passed = results.filter(r => r.passed).length;
  const failed = results.filter(r => !r.passed).length;
  const totalDuration = results.reduce((sum, r) => sum + r.duration, 0);

  console.log(`Total Tests: ${results.length}`);
  console.log(`✅ Passed: ${passed}`);
  console.log(`❌ Failed: ${failed}`);
  console.log(`⏱️  Total Duration: ${totalDuration}ms`);

  if (failed > 0) {
    console.log("\n❌ Failed Tests:");
    results
      .filter(r => !r.passed)
      .forEach(r => {
        console.log(`   - ${r.name}: ${r.error}`);
      });
    process.exit(1);
  } else {
    console.log("\n✅ All tests passed successfully!");
    process.exit(0);
  }
}

runAllTests().catch(error => {
  console.error("\n❌ Test runner failed:", error);
  process.exit(1);
});
