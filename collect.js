const fs = require("fs");
const path = require("path");
const CONFIG = require("./config");
const { state, log, setStep } = require("./state");
const { startDashboard } = require("./dashboard");
const { runPWA } = require("./runner");

const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// SELECT WHICH PWA TO TEST
// 0 = Pinterest
// 1 = Starbucks
// 2 = Twitter / X
// 3 = Spotify
// 4 = Trivago
const PWA_INDEX = Number(process.env.PWA_INDEX ?? 0);

(async () => {
  try {
    // 1. Verify Chrome exists before starting
    if (!fs.existsSync(CONFIG.chrome.executablePath)) {
      throw new Error(
        `Chrome not found at: ${CONFIG.chrome.executablePath}\nUpdate CONFIG.chrome.executablePath in config.js`,
      );
    }

    // 2. Verify Chrome profile exists
    const profilePath = path.join(
      CONFIG.chrome.userDataDir,
      CONFIG.chrome.profileDir,
    );

    if (!fs.existsSync(profilePath)) {
      throw new Error(
        `Chrome profile not found at: ${profilePath}\nUpdate CONFIG.chrome.profileDir in config.js`,
      );
    }

    // 3. Validate selected PWA
    const selectedPWA = CONFIG.pwas[PWA_INDEX];
    if (!selectedPWA) {
      throw new Error(
        `PWA_INDEX ${PWA_INDEX} is invalid. Must be between 0 and ${CONFIG.pwas.length - 1}`,
      );
    }

    // 4. Precompute total runs
    const totalRuns = CONFIG.scenarios.length * CONFIG.test.runsPerScenario;
    state.totalRuns = totalRuns;

    // 5. Start dashboard
    startDashboard();

    // 6. Wait before starting test
    await delay(CONFIG.test.startupDelayMs);

    // 7. Update state
    state.status = "running";
    state.startTime = new Date().toISOString();
    setStep(`Starting collection for ${selectedPWA.name}`);

    log(`Selected PWA     : ${selectedPWA.name}`, "info");
    log(`Profile          : ${CONFIG.chrome.profileDir}`, "info");
    log(`Scenarios        : ${CONFIG.scenarios.length}`, "info");
    log(`Runs per scenario: ${CONFIG.test.runsPerScenario}`, "info");
    log(`Total runs       : ${totalRuns}`, "info");

    // 8. Run collection
    await runPWA(selectedPWA);

    // 9. Mark complete
    state.status = "complete";
    state.currentStep =
      "Collection complete — open results/pwa_research_data.csv in Excel";
    log("ALL DONE — open results/pwa_research_data.csv in Excel", "success");
    log(
      "Dashboard remains open at http://localhost:3000 to review results",
      "info",
    );
  } catch (err) {
    state.status = "error";
    state.currentStep = "Collection failed";
    console.error(`\n❌ Fatal error: ${err.message}\n`);
    log(`Fatal error: ${err.message}`, "error");
    process.exitCode = 1;
  }
})();
