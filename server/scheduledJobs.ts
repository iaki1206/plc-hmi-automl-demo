import { updateAllBaselines } from "./baselineLearning";
import { fetchAndSyncThreatIntel, isAutoFetchEnabled } from "./osintService";

/**
 * Scheduled Jobs Service
 * Manages periodic background tasks for the application
 */

let baselineUpdateInterval: NodeJS.Timeout | null = null;
let osintUpdateInterval: NodeJS.Timeout | null = null;

/**
 * Start scheduled job to update baselines daily at midnight
 * In production, this would use a proper cron library like node-cron
 * For now, we'll use setInterval to run daily
 */
export function startBaselineUpdateJob() {
  // Calculate milliseconds until next midnight
  const now = new Date();
  const tomorrow = new Date(now);
  tomorrow.setDate(tomorrow.getDate() + 1);
  tomorrow.setHours(0, 0, 0, 0);
  const msUntilMidnight = tomorrow.getTime() - now.getTime();
  
  console.log("[Scheduled Jobs] Baseline update job scheduled");
  console.log(`[Scheduled Jobs] Next run at midnight (in ${Math.round(msUntilMidnight / 1000 / 60)} minutes)`);
  
  // Run first update at midnight
  setTimeout(() => {
    runBaselineUpdate();
    
    // Then run daily at midnight
    baselineUpdateInterval = setInterval(() => {
      runBaselineUpdate();
    }, 24 * 60 * 60 * 1000); // 24 hours
  }, msUntilMidnight);
  
  // Also run immediately on startup to ensure we have fresh baselines
  console.log("[Scheduled Jobs] Running initial baseline calculation...");
  runBaselineUpdate();
}

/**
 * Stop the baseline update job
 */
export function stopBaselineUpdateJob() {
  if (baselineUpdateInterval) {
    clearInterval(baselineUpdateInterval);
    baselineUpdateInterval = null;
    console.log("[Scheduled Jobs] Baseline update job stopped");
  }
}

/**
 * Start scheduled job to fetch OSINT threat intel daily
 */
export function startOsintUpdateJob() {
  console.log("[Scheduled Jobs] OSINT fetch job scheduled (every 12 hours)");
  
  // Run first update immediately
  runOsintUpdate();
  
  // Then run every 12 hours
  osintUpdateInterval = setInterval(() => {
    runOsintUpdate();
  }, 12 * 60 * 60 * 1000); // 12 hours
}

export function stopOsintUpdateJob() {
  if (osintUpdateInterval) {
    clearInterval(osintUpdateInterval);
    osintUpdateInterval = null;
    console.log("[Scheduled Jobs] OSINT fetch job stopped");
  }
}

/**
 * Execute OSINT update if enabled
 */
async function runOsintUpdate() {
  try {
    const isEnabled = await isAutoFetchEnabled();
    if (!isEnabled) {
      console.log("[Scheduled Jobs] OSINT fetch skipped (disabled in settings)");
      return;
    }
    console.log("[Scheduled Jobs] Starting OSINT Threat Intel sync...");
    await fetchAndSyncThreatIntel();
  } catch (error) {
    console.error("[Scheduled Jobs] OSINT fetch failed:", error);
  }
}

/**
 * Execute baseline update and handle errors
 */
async function runBaselineUpdate() {
  try {
    console.log("[Scheduled Jobs] Starting baseline update...");
    await updateAllBaselines();
    console.log("[Scheduled Jobs] Baseline update completed successfully");
  } catch (error) {
    console.error("[Scheduled Jobs] Baseline update failed:", error);
    // In production, this would trigger an alert/notification
  }
}

/**
 * Initialize all scheduled jobs
 * Call this from server startup
 */
export function initializeScheduledJobs() {
  console.log("[Scheduled Jobs] Initializing scheduled jobs...");
  startBaselineUpdateJob();
  startOsintUpdateJob();
  console.log("[Scheduled Jobs] All scheduled jobs initialized");
}

/**
 * Cleanup all scheduled jobs
 * Call this on server shutdown
 */
export function cleanupScheduledJobs() {
  console.log("[Scheduled Jobs] Cleaning up scheduled jobs...");
  stopBaselineUpdateJob();
  stopOsintUpdateJob();
  console.log("[Scheduled Jobs] All scheduled jobs cleaned up");
}
