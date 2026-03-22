const CONFIG = require("./config");

const state = {
  status: "idle",
  currentPWA: "",
  currentURL: "",
  currentScenario: "",
  currentRun: 0,
  currentStep: "Open http://localhost:3000 in your browser",
  currentNetwork: "",
  currentCPU: "",
  currentCache: "",
  currentDevice: "",

  totalRuns: CONFIG.scenarios.length * CONFIG.test.runsPerScenario,
  completedRuns: 0,
  successfulRuns: 0,
  failedRuns: 0,

  startTime: null,
  runsPerScenario: CONFIG.test.runsPerScenario,
  logs: [],
  lastRecord: null,
  scenarioProgress: {},
};

// Logging
function log(message, type = "info") {
  const entry = {
    time: new Date().toISOString(),
    message,
    type,
  };

  state.logs.unshift(entry);

  if (state.logs.length > 300) {
    state.logs.pop();
  }

  console.log(`[${entry.time}] [${type.toUpperCase().padEnd(7)}] ${message}`);
}

function setStep(step) {
  state.currentStep = step;
  log(step, "step");
}

module.exports = {
  state,
  log,
  setStep,
};
