const lighthouse = require("lighthouse/core/index.cjs");
const chromeLauncher = require("chrome-launcher");
const CONFIG = require("./lighthouse-config");

function normalizeScore(value) {
  return typeof value === "number" ? Math.round(value * 100) : "N/A";
}

function normalizeNumber(value, digits = 0) {
  if (typeof value !== "number") return "N/A";
  return digits > 0 ? Number(value.toFixed(digits)) : Math.round(value);
}

function getNetworkThrottling(networkKey, cpu) {
  const profile =
    CONFIG.networkProfiles[networkKey] || CONFIG.networkProfiles.none;

  if (networkKey === "none") {
    return {
      throttlingMethod: "simulate",
      throttling: {
        rttMs: 40,
        throughputKbps: 10240,
        cpuSlowdownMultiplier: cpu,
      },
    };
  }

  return {
    throttlingMethod: "simulate",
    throttling: {
      rttMs: profile.latency,
      throughputKbps: profile.downloadKbps,
      cpuSlowdownMultiplier: cpu,
    },
  };
}

function getScreenConfig(device) {
  if (device === "desktop") {
    return {
      formFactor: "desktop",
      screenEmulation: {
        disabled: true,
      },
      emulatedUserAgent:
        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) " +
        "AppleWebKit/537.36 (KHTML, like Gecko) " +
        "Chrome/120.0.0.0 Safari/537.36",
    };
  }

  return {
    formFactor: "mobile",
    screenEmulation: {
      mobile: true,
      width: 360,
      height: 800,
      deviceScaleFactor: 3,
      disabled: false,
    },
    emulatedUserAgent:
      "Mozilla/5.0 (Linux; Android 13; Pixel 7) " +
      "AppleWebKit/537.36 (KHTML, like Gecko) " +
      "Chrome/120.0.0.0 Mobile Safari/537.36",
  };
}

function extractTTFB(lhr) {
  return normalizeNumber(
    lhr.audits?.metrics?.details?.items?.[0]?.observedTimeToFirstByte ??
      lhr.audits?.["server-response-time"]?.numericValue ??
      lhr.audits?.["network-requests"]?.details?.items?.find(
        (item) => item.resourceType === "Document",
      )?.ttfb,
  );
}

async function runLighthouseAudit(pwa, scenario) {
  let chrome;

  try {
    const screen = getScreenConfig(scenario.device);
    const throttlingConfig = getNetworkThrottling(
      scenario.network,
      scenario.cpu,
    );

    const chromeFlags = [
      `--user-data-dir=${CONFIG.chrome.userDataDir}`,
      `--profile-directory=${CONFIG.chrome.profileDir}`,
      "--no-sandbox",
      "--disable-gpu",
      "--disable-dev-shm-usage",
      "--start-maximized",
      "--window-size=1920,1080",
    ];

    if (CONFIG.chrome.headless) {
      chromeFlags.unshift("--headless=new");
    }

    chrome = await chromeLauncher.launch({
      chromePath: CONFIG.chrome.executablePath,
      chromeFlags,
    });

    const options = {
      port: chrome.port,
      logLevel: CONFIG.lighthouse.logLevel,
      output: CONFIG.lighthouse.output,
      onlyCategories: CONFIG.lighthouse.onlyCategories,
      formFactor: screen.formFactor,
      screenEmulation: screen.screenEmulation,
      emulatedUserAgent: screen.emulatedUserAgent,
      disableStorageReset: scenario.cache === "warm",
      ...throttlingConfig,
    };

    const runnerResult = await lighthouse(pwa.url, options);
    const lhr = runnerResult.lhr;

    return {
      performanceScore: normalizeScore(lhr.categories?.performance?.score),
      accessibilityScore: normalizeScore(lhr.categories?.accessibility?.score),
      bestPracticesScore: normalizeScore(
        lhr.categories?.["best-practices"]?.score,
      ),
      seoScore: normalizeScore(lhr.categories?.seo?.score),

      FCP_ms: normalizeNumber(
        lhr.audits?.["first-contentful-paint"]?.numericValue,
      ),
      LCP_ms: normalizeNumber(
        lhr.audits?.["largest-contentful-paint"]?.numericValue,
      ),
      TTI_ms: normalizeNumber(lhr.audits?.interactive?.numericValue),
      TBT_ms: normalizeNumber(
        lhr.audits?.["total-blocking-time"]?.numericValue,
      ),
      CLS: normalizeNumber(
        lhr.audits?.["cumulative-layout-shift"]?.numericValue,
        3,
      ),
      SpeedIndex: normalizeNumber(lhr.audits?.["speed-index"]?.numericValue),
      TTFB_ms: extractTTFB(lhr),

      finalUrl: lhr.finalDisplayedUrl || pwa.url,
      notes: "",
    };
  } finally {
    if (chrome) {
      try {
        await chrome.kill();
      } catch (_) {}
    }
  }
}

module.exports = {
  runLighthouseAudit,
};
