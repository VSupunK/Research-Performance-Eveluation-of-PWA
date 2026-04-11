const CONFIG = require("./lighthouse-config");

const state = {
  status: "idle",
  startTime: null,

  totalRuns: 0,
  completedRuns: 0,
  successfulRuns: 0,
  failedRuns: 0,

  currentPWA: "",
  currentURL: "",
  currentScenario: "",
  currentRun: 0,
  currentNetwork: "",
  currentCPU: "",
  currentCache: "",
  currentDevice: "",

  currentStep: "Waiting to start...",
  scenarioProgress: {},
  lastRecord: null,

  runsPerScenario: CONFIG.test.runsPerScenario,
  logs: [],
};

function log(message, type = "info") {
  const entry = {
    time: new Date().toLocaleTimeString(),
    type,
    message,
  };

  state.logs.unshift(entry);
  if (state.logs.length > 150) {
    state.logs.pop();
  }

  const tag = String(type || "info")
    .toUpperCase()
    .padEnd(7, " ");
  console.log(`[${new Date().toISOString()}] [${tag}] ${message}`);
}

function setStep(step) {
  state.currentStep = step;
  log(step, "step");
}

module.exports = { state, log, setStep };
