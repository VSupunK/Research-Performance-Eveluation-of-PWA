const fs = require("fs");
const CONFIG = require("./lighthouse-config");
const { state, log, setStep } = require("./lighthouse-state");
const { startDashboard } = require("./lighthouse-dashboard");
const { runPWA } = require("./lighthouse-runner");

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
    if (!fs.existsSync(CONFIG.chrome.executablePath)) {
      throw new Error(
        `Chrome not found at: ${CONFIG.chrome.executablePath}\nUpdate CONFIG.chrome.executablePath in lighthouse-config.js`,
      );
    }

    const selectedPWA = CONFIG.pwas[PWA_INDEX];
    if (!selectedPWA) {
      throw new Error(
        `PWA_INDEX ${PWA_INDEX} is invalid. Must be between 0 and ${CONFIG.pwas.length - 1}`,
      );
    }

    const totalRuns = CONFIG.scenarios.length * CONFIG.test.runsPerScenario;
    state.totalRuns = totalRuns;

    startDashboard();

    await delay(CONFIG.test.startupDelayMs);

    state.status = "running";
    state.startTime = new Date().toISOString();
    setStep(`Starting Lighthouse collection for ${selectedPWA.name}`);

    log(`Selected PWA     : ${selectedPWA.name}`, "info");
    log(`Scenarios        : ${CONFIG.scenarios.length}`, "info");
    log(`Runs per scenario: ${CONFIG.test.runsPerScenario}`, "info");
    log(`Total runs       : ${totalRuns}`, "info");

    await runPWA(selectedPWA);

    state.status = "complete";
    state.currentStep =
      "Collection complete — open results/lighthouse_research_data.csv in Excel";

    log(
      "ALL DONE — open results/lighthouse_research_data.csv in Excel",
      "success",
    );
    log(
      `Dashboard remains open at http://localhost:${CONFIG.output.uiPort} to review results`,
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
