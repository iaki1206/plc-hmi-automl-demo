import { test, expect } from "@playwright/test";

test("Cyber-Physical Protection Centre navigation flow E2E test", async ({ page }) => {
  // 1. Visit the Homepage
  await page.goto("/");
  await page.waitForSelector("text=Initializing Module...", { state: "detached", timeout: 30000 });
  
  // Verify dashboard header is present
  const header = page.locator("h1");
  await expect(header).toContainText("Cyber-Physical Protection Centre");

  // 2. Click the Digital Twin Card to Navigate to /digital-twin
  // Find Card 1: Digital Twin
  const digitalTwinCard = page.locator("text=Digital Twin").first();
  await expect(digitalTwinCard).toBeVisible();
  await digitalTwinCard.click();

  // Verify we reached the digital-twin page
  await page.waitForURL("**/digital-twin");
  const digitalTwinHeader = page.locator("h1");
  await expect(digitalTwinHeader).toContainText("Digital Twin Security");

  // 3. Click the sidebar or layout link or navigate to Model Evaluation
  // Let's use the sidebar navigation or go to /evaluation directly to ensure reliable E2E check
  await page.goto("/evaluation");

  // Verify we reached the Model Evaluation page
  await page.waitForURL("**/evaluation");
  const evaluationHeader = page.locator("h1");
  await expect(evaluationHeader).toContainText("Model Evaluation");
});
