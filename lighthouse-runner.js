const fs = require("fs");
const createCsvWriter = require("csv-writer").createObjectCsvWriter;

const CONFIG = require("./lighthouse-config");
const { state, log, setStep } = require("./lighthouse-state");
const { runLighthouseAudit } = require("./lighthouse-browser");

const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

if (!fs.existsSync(CONFIG.output.dir)) {
  fs.mkdirSync(CONFIG.output.dir, { recursive: true });
}

const fileExists = fs.existsSync(CONFIG.output.csvFile);

const csvWriter = createCsvWriter({
  path: CONFIG.output.csvFile,
  append: fileExists,
  header: CONFIG.csvHeaders,
});

async function safeCollect(label, fn, fallback) {
  try {
    return await fn();
  } catch (error) {
    log(`${label} failed: ${error.message}`, "warning");
    return fallback;
  }
}

function buildRecord(pwa, scenario, runNumber, lh) {
  return {
    pwa: pwa.name,
    scenario: scenario.id,
    network: scenario.network,
    cpu: `${scenario.cpu}x`,
    cacheState: scenario.cache,
    device: scenario.device,
    run: runNumber,
    collectedAt: new Date().toISOString(),

    performanceScore: lh.performanceScore ?? "N/A",
    accessibilityScore: lh.accessibilityScore ?? "N/A",
    bestPracticesScore: lh.bestPracticesScore ?? "N/A",
    seoScore: lh.seoScore ?? "N/A",

    FCP_ms: lh.FCP_ms ?? "N/A",
    LCP_ms: lh.LCP_ms ?? "N/A",
    TTI_ms: lh.TTI_ms ?? "N/A",
    TBT_ms: lh.TBT_ms ?? "N/A",
    CLS: lh.CLS ?? "N/A",
    SpeedIndex: lh.SpeedIndex ?? "N/A",
    TTFB_ms: lh.TTFB_ms ?? "N/A",

    finalUrl: lh.finalUrl ?? pwa.url,
    notes: lh.notes ?? "",
  };
}

async function runScenario(pwa, scenario, runNumber) {
  state.currentPWA = pwa.name;
  state.currentURL = pwa.url;
  state.currentScenario = scenario.id;
  state.currentRun = runNumber;
  state.currentNetwork = scenario.network;
  state.currentCPU = `${scenario.cpu}x`;
  state.currentCache = scenario.cache;
  state.currentDevice = scenario.device;

  if (!state.scenarioProgress[scenario.id]) {
    state.scenarioProgress[scenario.id] = {
      done: 0,
      total: CONFIG.test.runsPerScenario,
    };
  }

  log(`${pwa.name} | ${scenario.id} | Run ${runNumber}`, "info");

  try {
    setStep("Running Lighthouse audit...");

    const lhData = await safeCollect(
      "Lighthouse audit",
      () => runLighthouseAudit(pwa, scenario),
      {
        performanceScore: "N/A",
        accessibilityScore: "N/A",
        bestPracticesScore: "N/A",
        seoScore: "N/A",
        FCP_ms: "N/A",
        LCP_ms: "N/A",
        TTI_ms: "N/A",
        TBT_ms: "N/A",
        CLS: "N/A",
        SpeedIndex: "N/A",
        TTFB_ms: "N/A",
        finalUrl: pwa.url,
        notes: "Lighthouse failed",
      },
    );

    setStep("Saving record to CSV...");
    const record = buildRecord(pwa, scenario, runNumber, lhData);

    await csvWriter.writeRecords([record]);

    state.lastRecord = record;
    state.completedRuns++;
    state.successfulRuns++;
    state.scenarioProgress[scenario.id].done++;

    log(
      `DONE — Perf:${record.performanceScore} | SI:${record.SpeedIndex}ms | FCP:${record.FCP_ms}ms | LCP:${record.LCP_ms}ms`,
      "success",
    );

    setStep("Run complete — record saved to CSV ✓");
    return record;
  } catch (error) {
    state.completedRuns++;
    state.failedRuns++;

    if (state.scenarioProgress[scenario.id]) {
      state.scenarioProgress[scenario.id].done++;
    }

    log(`FAILED — ${error.message}`, "error");
    setStep("Run failed — see activity log for details");
    return null;
  }
}

async function runScenarioWithRetry(pwa, scenario, runNumber, maxAttempts = 3) {
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    if (attempt > 1) {
      log(
        `Retrying ${pwa.name} | ${scenario.id} | Run ${runNumber} | Attempt ${attempt}/${maxAttempts}`,
        "warning",
      );
      setStep(
        `Retrying ${scenario.id} Run ${runNumber} — attempt ${attempt}/${maxAttempts}...`,
      );
      await delay(3000);
    }

    const result = await runScenario(pwa, scenario, runNumber);
    if (result) {
      return result;
    }
  }

  return null;
}

async function runPWA(pwa) {
  log(`Starting Lighthouse collection: ${pwa.name} (${pwa.url})`, "info");

  for (const scenario of CONFIG.scenarios) {
    log(
      `Scenario ${scenario.id} — network:${scenario.network} | cpu:${scenario.cpu}x | ${scenario.cache} cache | ${scenario.device}`,
      "info",
    );

    for (let run = 1; run <= CONFIG.test.runsPerScenario; run++) {
      await runScenarioWithRetry(pwa, scenario, run, 3);

      if (run < CONFIG.test.runsPerScenario) {
        setStep(
          `Cooldown ${CONFIG.test.cooldownBetweenRuns / 1000}s before Run ${run + 1}...`,
        );
        await delay(CONFIG.test.cooldownBetweenRuns);
      }
    }

    log(`Scenario ${scenario.id} complete`, "success");
    setStep(
      `Scenario ${scenario.id} done — cooling down ${CONFIG.test.cooldownBetweenScenarios / 1000}s...`,
    );
    await delay(CONFIG.test.cooldownBetweenScenarios);
  }

  log(`All scenarios complete for ${pwa.name}`, "success");
}

module.exports = { runPWA };
