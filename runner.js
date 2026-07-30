const createCsvWriter = require("csv-writer").createObjectCsvWriter;
const fs = require("fs");
const path = require("path");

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

// CSV writer
// const csvWriter = createCsvWriter({
//   path: CONFIG.output.csvFile,
//   append: true,
//   header: CONFIG.csvHeaders,
// });

const fileExists = fs.existsSync(CONFIG.output.csvFile);

const csvWriter = createCsvWriter({
  path: CONFIG.output.csvFile,
  append: fileExists, // append only if file already exists
  header: CONFIG.csvHeaders,
});

// Safe collector wrapper so one failed metric does not kill the whole run
async function safeCollect(label, fn, fallback) {
  try {
    return await fn();
  } catch (error) {
    log(`${label} failed: ${error.message}`, "warning");
    return fallback;
  }
}

// Build final record from collected data
function buildRecord(pwa, scenario, runNumber, data) {
  const { loading, cpu, sw, fps, ux, cache, bgSync, offline } = data;

  return {
    pwa: pwa.name,
    scenario: scenario.id,
    network: scenario.network,
    cpu: `${scenario.cpu}x`,
    cacheState: scenario.cache,
    device: scenario.device,
    run: runNumber,
    collectedAt: new Date().toISOString(),

    // Category i — Loading Performance
    FCP_ms: loading.loading?.FCP ?? "N/A",
    LCP_ms: loading.loading?.LCP ?? "N/A",
    TTFB_ms: loading.loading?.TTFB ?? "N/A",
    TTI_ms: loading.loading?.TTI_approx ?? "N/A",
    TBT_ms: loading.loading?.TBT ?? "N/A",
    SpeedIndex: "Use Lighthouse CLI",
    pageLoadTime_ms: loading.loading?.pageLoadTime ?? "N/A",
    domLoaded_ms: loading.loading?.domContentLoaded ?? "N/A",

    // Category ii — Runtime Performance
    jsHeapUsed_MB: loading.runtime?.jsHeapUsedMB ?? "N/A",
    jsHeapTotal_MB: loading.runtime?.jsHeapTotalMB ?? "N/A",
    avgFPS: fps.averageFPS ?? "N/A",
    minFPS: fps.minFPS ?? "N/A",
    maxFPS: fps.maxFPS ?? "N/A",
    jsTaskDuration_ms: cpu.taskDurationMs ?? "N/A",
    scriptDuration_ms: cpu.scriptDurationMs ?? "N/A",

    // Category iii — PWA-Specific Behaviors
    swRegistrationMs: sw.swRegistrationTimeMs ?? "N/A",
    swState: sw.swState ?? "N/A",
    cacheHitRatio: loading.pwaSpecific?.cacheHitRatio ?? "N/A",
    cacheHits: loading.pwaSpecific?.cacheHits ?? 0,
    totalRequests: loading.pwaSpecific?.totalRequests ?? 0,
    totalCachedEntries: cache.entries ?? 0,
    cacheStorageMB: cache.storageMB ?? "N/A",
    offlineFallbackRate: offline.offlineFallbackRate ?? "N/A",
    backgroundSync: bgSync.sync ?? "N/A",
    bgSyncTags: bgSync.tags ?? "none",

    // Category iv — User Experience Indicators
    CLS: ux.CLS ?? "N/A",
    INP_ms: ux.INP ?? "N/A",
    offlineAvailability: offline.offlineAvailability ?? "N/A",
    PWAScore: "Use Lighthouse CLI",
    notes: "",
  };
}

function buildOfflineFailureRecord(pwa, scenario, runNumber, error) {
  return {
    pwa: pwa.name,
    scenario: scenario.id,
    network: scenario.network,
    cpu: `${scenario.cpu}x`,
    cacheState: scenario.cache,
    device: scenario.device,
    run: runNumber,
    collectedAt: new Date().toISOString(),

    FCP_ms: "N/A",
    LCP_ms: "N/A",
    TTFB_ms: "N/A",
    TTI_ms: "N/A",
    TBT_ms: "N/A",
    SpeedIndex: "N/A",
    pageLoadTime_ms: "N/A",
    domLoaded_ms: "N/A",

    jsHeapUsed_MB: "N/A",
    jsHeapTotal_MB: "N/A",
    avgFPS: "N/A",
    minFPS: "N/A",
    maxFPS: "N/A",
    jsTaskDuration_ms: "N/A",
    scriptDuration_ms: "N/A",

    swRegistrationMs: "N/A",
    swState: "Offline navigation failed",
    cacheHitRatio: "N/A",
    cacheHits: 0,
    totalRequests: 0,
    totalCachedEntries: 0,
    cacheStorageMB: "N/A",
    offlineFallbackRate: "0%",
    backgroundSync: "N/A",
    bgSyncTags: "none",

    CLS: "N/A",
    INP_ms: "N/A",
    offlineAvailability: false,
    PWAScore: "N/A",
    notes: `Offline failure case - ${error.message}`,
  };
}

// Save screenshot on failure for debugging
async function saveFailureScreenshot(page, pwa, scenario, runNumber) {
  if (!page) return;

  try {
    const timestamp = new Date().toISOString().replace(/[:.]/g, "-");
    const fileName =
      `${pwa.name}_${scenario.id}_run${runNumber}_${timestamp}.png`.replace(
        /\s+/g,
        "_",
      );

    const screenshotPath = path.join(CONFIG.output.dir, fileName);

    await page.screenshot({
      path: screenshotPath,
      fullPage: true,
    });

    log(`Failure screenshot saved: ${fileName}`, "warning");
  } catch (error) {
    log(`Could not save failure screenshot: ${error.message}`, "warning");
  }
}

// Run a single scenario once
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

  let browser = null;
  let page = null;

  try {
    // 1. Launch browser
    setStep("Launching Chrome with PWA Research profile...");
    browser = await launchBrowser();

    page = await browser.newPage();
    page.setDefaultNavigationTimeout(CONFIG.test.pageLoadTimeout);
    page.setDefaultTimeout(CONFIG.test.pageLoadTimeout);

    const client = await page.target().createCDPSession();

    // 2. Enable CDP
    await enableCDPDomains(client);

    // 3. Apply device, CPU, network
    setStep(`Applying device: ${scenario.device}...`);
    await applyDevice(page, scenario.device);

    setStep(`Applying CPU throttle: ${scenario.cpu}x slowdown...`);
    await applyCPU(client, scenario.cpu);

    setStep(`Applying network profile: ${scenario.network}...`);
    await applyNetwork(client, scenario.network);

    // 4. Cache state
    if (scenario.cache === "cold") {
      setStep("Clearing browser cache (cold cache scenario)...");
      await clearCache(client);
    } else {
      setStep("Preserving cache (warm cache scenario)...");
      log("Cache preserved — warm cache scenario", "info");
    }

    // 5. Navigate
    setStep(`Navigating to ${pwa.url}...`);
    await page.goto(pwa.url, {
      waitUntil: "domcontentloaded",
      timeout: CONFIG.test.pageLoadTimeout,
    });

    await page
      .waitForFunction(
        () =>
          document.readyState === "interactive" ||
          document.readyState === "complete",
        { timeout: 15000 },
      )
      .catch(() => {});

    await delay(CONFIG.test.settleDelayMs);

    const readyState = await page
      .evaluate(() => document.readyState)
      .catch(() => null);

    if (!readyState) {
      throw new Error("Page disconnected after navigation");
    }

    // 6. Collect metrics safely
    setStep("Collecting loading, runtime and cache metrics...");
    const loadingData = await safeCollect(
      "Loading metrics",
      () => collectLoadingMetrics(page),
      { loading: {}, runtime: {}, pwaSpecific: {} },
    );

    setStep("Collecting cache storage size...");
    const cacheData = await safeCollect(
      "Cache storage",
      () => collectCacheStorage(page),
      { entries: 0, storageMB: "N/A" },
    );

    setStep("Checking background sync status...");
    const bgSyncData = await safeCollect(
      "Background sync",
      () => collectBackgroundSync(page),
      { sync: "N/A", tags: "none" },
    );

    setStep("Collecting service worker registration time...");
    const swData = await safeCollect(
      "Service worker registration",
      () => collectSWRegistration(page),
      { swRegistrationTimeMs: "N/A", swState: "N/A" },
    );

    setStep("Collecting CPU metrics via CDP...");
    const cpuData = await safeCollect(
      "CPU metrics",
      () => collectCPUMetrics(client),
      { taskDurationMs: "N/A", scriptDurationMs: "N/A" },
    );

    // 7. Interaction
    setStep("Performing interaction sequence (scroll → click → scroll)...");
    await safeCollect(
      "Interaction sequence",
      () => performInteraction(page, pwa.name),
      null,
    );

    // 8. Post-interaction metrics
    setStep("Measuring FPS...");
    const fpsData = await safeCollect("FPS metrics", () => collectFPS(page), {
      averageFPS: "N/A",
      minFPS: "N/A",
      maxFPS: "N/A",
    });

    setStep("Collecting post-interaction CLS and INP...");
    const uxData = await safeCollect(
      "Post-interaction UX",
      () => collectPostInteractionUX(page),
      { CLS: "N/A", INP: "N/A" },
    );

    // 9. Offline fallback for warm cache only
    let offlineData = {
      offlineFallbackRate: "N/A (cold cache)",
      offlineAvailability: "N/A (cold cache)",
    };

    if (scenario.cache === "warm") {
      setStep("Testing offline fallback routes...");
      offlineData = await safeCollect(
        "Offline fallback",
        () => testOfflineFallback(page, client, pwa.name, pwa.url),
        {
          offlineFallbackRate: "N/A",
          offlineAvailability: "N/A",
        },
      );

      log(
        `Offline fallback result: ${offlineData.offlineFallbackRate}`,
        "info",
      );
    }

    // 10. Build and save record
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

    await saveFailureScreenshot(page, pwa, scenario, runNumber);

    const isOfflineNavigationFailure =
      scenario.network === "offline" &&
      error.message.includes("ERR_INTERNET_DISCONNECTED");

    if (isOfflineNavigationFailure) {
      const failureRecord = buildOfflineFailureRecord(
        pwa,
        scenario,
        runNumber,
        error,
      );

      await csvWriter.writeRecords([failureRecord]);

      state.lastRecord = failureRecord;

      log(
        `OFFLINE FAILURE RECORDED — ${pwa.name} | ${scenario.id} | ${error.message}`,
        "warning",
      );

      setStep("Offline failure case saved to CSV ✓");

      return failureRecord;
    }

    log(`FAILED — ${error.message}`, "error");
    setStep("Run failed — see activity log for details");
    return null;
  } finally {
    if (browser) {
      await browser.close().catch(() => {});
    }
  }
}

// Retry wrapper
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

// Run all scenarios for one PWA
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
