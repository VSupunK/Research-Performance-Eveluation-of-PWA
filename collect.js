// ═══════════════════════════════════════════════════════════════════
// collect.js — Entry point
// Run:  node collect.js
// Then: Open http://localhost:3000 in your browser
// ═══════════════════════════════════════════════════════════════════

const fs = require("fs");
const CONFIG = require("./config");
const { state, log, setStep } = require("./state");
const { startDashboard } = require("./dashboard");
const { runPWA } = require("./runner");

const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// SELECT WHICH PWA TO TEST ────────────────────────────────────────
// Change this number to switch PWA:
//   0 = Pinterest
//   1 = Starbucks
//   2 = Twitter / X
//   3 = Spotify
//   4 = Trivago
const PWA_INDEX = 0;

// ════════════════════════════════════════════════════════════════════
(async () => {
  // 1. Verify Chrome exists before starting
  if (!fs.existsSync(CONFIG.chrome.executablePath)) {
    console.error(
      `\n❌ Chrome not found at:\n   ${CONFIG.chrome.executablePath}`,
    );
    console.error("   Update CONFIG.chrome.executablePath in config.js\n");
    process.exit(1);
  }

  // 2. Verify Chrome profile exists
  const profilePath = `${CONFIG.chrome.userDataDir}\\${CONFIG.chrome.profileDir}`;
  if (!fs.existsSync(profilePath)) {
    console.error(`\n❌ Chrome profile not found at:\n   ${profilePath}`);
    console.error("   Update CONFIG.chrome.profileDir in config.js\n");
    process.exit(1);
  }

  // 3. Start the live dashboard server
  startDashboard();

  // 4. Short delay — gives you time to open the browser dashboard
  await delay(CONFIG.test.startupDelayMs);

  // 5. Get the selected PWA
  const selectedPWA = CONFIG.pwas[PWA_INDEX];
  if (!selectedPWA) {
    console.error(
      `\n❌ PWA_INDEX ${PWA_INDEX} is invalid. Must be 0–${CONFIG.pwas.length - 1}\n`,
    );
    process.exit(1);
  }

  // 6. Update state and start collection
  state.status = "running";
  state.startTime = new Date().toISOString();

  log(`Selected PWA    : ${selectedPWA.name}`, "info");
  log(`Profile         : ${CONFIG.chrome.profileDir}`, "info");
  log(`Scenarios       : ${CONFIG.scenarios.length}`, "info");
  log(`Runs per scenario: ${CONFIG.test.runsPerScenario}`, "info");
  log(`Total runs      : ${state.totalRuns}`, "info");

  // 7. Run collection
  await runPWA(selectedPWA);

  // 8. Mark complete
  state.status = "complete";
  state.currentStep =
    "Collection complete — open results/pwa_research_data.csv in Excel";
  log("ALL DONE — open results/pwa_research_data.csv in Excel", "success");
  log(
    "Dashboard remains open at http://localhost:3000 to review results",
    "info",
  );
})();
