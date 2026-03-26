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
  activity: [],
  lastRecord: null,
};

function log(message, type = "info") {
  const entry = {
    time: new Date().toISOString(),
    type,
    message,
  };

  state.activity.unshift(entry);

  if (state.activity.length > 300) {
    state.activity.pop();
  }

  const tag = type.toUpperCase().padEnd(7, " ");
  console.log(`[${entry.time}] [${tag}] ${message}`);
}

function setStep(step) {
  state.currentStep = step;
  log(step, "step");
}

module.exports = { state, log, setStep };
