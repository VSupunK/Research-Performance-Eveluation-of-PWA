const createCsvWriter = require("csv-writer").createObjectCsvWriter;
const fs = require("fs");
const CONFIG = require("./config");
const { state, log, setStep } = require("./state");
const {
  launchBrowser,
  applyDevice,
  applyNetwork,
  applyCPU,
  clearCache,
  enableCDPDomains,
} = require("./browser");
const {
  collectLoadingMetrics,
  collectCacheStorage,
  collectBackgroundSync,
  collectSWRegistration,
  collectCPUMetrics,
  collectFPS,
  collectPostInteractionUX,
  testOfflineFallback,
} = require("./metrics");
const { performInteraction } = require("./interaction");

const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// Ensure output directory exists
if (!fs.existsSync(CONFIG.output.dir)) {
  fs.mkdirSync(CONFIG.output.dir, { recursive: true });
}

// CSV Writer ---------
const csvWriter = createCsvWriter({
  path: CONFIG.output.csvFile,
  append: true,
  header: CONFIG.csvHeaders,
});

// Build final record from collected data ---------
function buildRecord(pwa, scenario, runNumber, data) {
  const { loading, cpu, sw, fps, ux, cache, bgSync, offline } = data;
  return {
    pwa: pwa.name,
    scenario: scenario.id,
    network: scenario.network,
    cpu: scenario.cpu + "x",
    cacheState: scenario.cache,
    device: scenario.device,
    run: runNumber,
    collectedAt: new Date().toISOString(),

    // Category i — Loading Performance
    FCP_ms: loading.loading?.FCP || "N/A",
    LCP_ms: loading.loading?.LCP || "N/A",
    TTFB_ms: loading.loading?.TTFB || "N/A",
    TTI_ms: loading.loading?.TTI_approx || "N/A",
    TBT_ms: loading.loading?.TBT || "N/A",
    SpeedIndex: "Use Lighthouse CLI",
    pageLoadTime_ms: loading.loading?.pageLoadTime || "N/A",
    domLoaded_ms: loading.loading?.domContentLoaded || "N/A",

    // Category ii — Runtime Performance
    jsHeapUsed_MB: loading.runtime?.jsHeapUsedMB || "N/A",
    jsHeapTotal_MB: loading.runtime?.jsHeapTotalMB || "N/A",
    avgFPS: fps.averageFPS || "N/A",
    minFPS: fps.minFPS || "N/A",
    maxFPS: fps.maxFPS || "N/A",
    jsTaskDuration_ms: cpu.taskDurationMs || "N/A",
    scriptDuration_ms: cpu.scriptDurationMs || "N/A",

    // Category iii — PWA-Specific Behaviors
    swRegistrationMs: sw.swRegistrationTimeMs || "N/A",
    swState: sw.swState || "N/A",
    cacheHitRatio: loading.pwaSpecific?.cacheHitRatio || "N/A",
    cacheHits: loading.pwaSpecific?.cacheHits || 0,
    totalRequests: loading.pwaSpecific?.totalRequests || 0,
    totalCachedEntries: cache.entries || 0,
    cacheStorageMB: cache.storageMB || "N/A",
    offlineFallbackRate: offline.offlineFallbackRate,
    backgroundSync: bgSync.sync || "N/A",
    bgSyncTags: bgSync.tags || "none",

    // Category iv — User Experience Indicators
    CLS: ux.CLS || "N/A",
    INP_ms: ux.INP || "N/A",
    offlineAvailability: offline.offlineAvailability,
    PWAScore: "Use Lighthouse CLI",
    notes: "",
  };
}

// Run a single scenario run ---------
async function runScenario(pwa, scenario, runNumber) {
  // Update live state for dashboard
  state.currentPWA = pwa.name;
  state.currentURL = pwa.url;
  state.currentScenario = scenario.id;
  state.currentRun = runNumber;
  state.currentNetwork = scenario.network;
  state.currentCPU = scenario.cpu + "x";
  state.currentCache = scenario.cache;
  state.currentDevice = scenario.device;

  if (!state.scenarioProgress[scenario.id]) {
    state.scenarioProgress[scenario.id] = {
      done: 0,
      total: CONFIG.test.runsPerScenario,
    };
  }

  log(`${pwa.name} | ${scenario.id} | Run ${runNumber}`, "info");

  let browser = null;

  try {
    // 1. Launch browser ---------
    setStep("Launching Chrome with PWA Research profile...");
    browser = await launchBrowser();
    const page = await browser.newPage();
    const client = await page.target().createCDPSession();

    // 2. Enable CDP domains ---------
    await enableCDPDomains(client);

    // 3. Apply constraints ---------
    setStep(`Applying device: ${scenario.device}...`);
    await applyDevice(page, scenario.device);

    setStep(`Applying CPU throttle: ${scenario.cpu}x slowdown...`);
    await applyCPU(client, scenario.cpu);

    setStep(`Applying network profile: ${scenario.network}...`);
    await applyNetwork(client, scenario.network);

    // 4. Handle cache state ---------
    if (scenario.cache === "cold") {
      setStep("Clearing browser cache (cold cache scenario)...");
      await clearCache(client);
    } else {
      setStep("Preserving cache (warm cache scenario)...");
      log("Cache preserved — warm cache scenario", "info");
    }

    // 5. Navigate to PWA ---------
    setStep(`Navigating to ${pwa.url}...`);
    await page.goto(pwa.url, {
      waitUntil: "networkidle2",
      timeout: CONFIG.test.pageLoadTimeout,
    });
    await delay(CONFIG.test.settleDelayMs);

    // Verify page is alive after navigation
    const readyState = await page
      .evaluate(() => document.readyState)
      .catch(() => null);
    if (!readyState) throw new Error("Page disconnected after navigation");

    // 6. Collect loading metrics (sync APIs — no timeout risk) ---------
    setStep("Collecting loading, runtime and cache metrics...");
    const loadingData = await collectLoadingMetrics(page);

    // 7. Collect cache storage (async — isolated call) ---------
    setStep("Collecting cache storage size...");
    const cacheData = await collectCacheStorage(page);

    // 8. Collect background sync (async — isolated call) ---------
    setStep("Checking background sync status...");
    const bgSyncData = await collectBackgroundSync(page);

    // 9. Collect SW registration time ---------
    setStep("Collecting service worker registration time...");
    const swData = await collectSWRegistration(page);

    // 10. Collect CPU metrics ---------
    setStep("Collecting CPU metrics via CDP...");
    const cpuData = await collectCPUMetrics(client);

    // 11. Perform interaction sequence ---------
    setStep("Performing interaction sequence (scroll → click → scroll)...");
    await performInteraction(page);

    // 12. Collect FPS during/after interaction ─---------
    setStep("Measuring FPS...");
    const fpsData = await collectFPS(page);

    // 13. Collect post-interaction UX metrics ---------
    setStep("Collecting post-interaction CLS and INP...");
    const uxData = await collectPostInteractionUX(page);

    // 14. Test offline fallback (warm cache scenarios only) ---------
    let offlineData = {
      offlineFallbackRate: "N/A (cold cache)",
      offlineAvailability: "N/A (cold cache)",
    };
    if (scenario.cache === "warm") {
      setStep("Testing offline fallback routes...");
      offlineData = await testOfflineFallback(page, client, pwa.name, pwa.url);
      log(
        `Offline fallback result: ${offlineData.offlineFallbackRate}`,
        "info",
      );
    }

    // 15. Build and save record ---------
    setStep("Saving record to CSV...");
    const record = buildRecord(pwa, scenario, runNumber, {
      loading: loadingData,
      cpu: cpuData,
      sw: swData,
      fps: fpsData,
      ux: uxData,
      cache: cacheData,
      bgSync: bgSyncData,
      offline: offlineData,
    });

    await csvWriter.writeRecords([record]);

    // Update shared state
    state.lastRecord = record;
    state.completedRuns++;
    state.successfulRuns++;
    state.scenarioProgress[scenario.id].done++;

    log(
      `DONE — FCP:${record.FCP_ms}ms | LCP:${record.LCP_ms}ms | ` +
        `TBT:${record.TBT_ms}ms | FPS:${record.avgFPS} | Cache:${record.cacheHitRatio}`,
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
  } finally {
    if (browser) await browser.close().catch(() => {});
  }
}

//  Run all 24 scenarios × 5 runs for one PWA ---------
async function runPWA(pwa) {
  log(`Starting collection: ${pwa.name} (${pwa.url})`, "info");

  for (const scenario of CONFIG.scenarios) {
    log(
      `Scenario ${scenario.id} — ` +
        `network:${scenario.network} | cpu:${scenario.cpu}x | ` +
        `${scenario.cache} cache | ${scenario.device}`,
      "info",
    );

    for (let run = 1; run <= CONFIG.test.runsPerScenario; run++) {
      await runScenario(pwa, scenario, run);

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
