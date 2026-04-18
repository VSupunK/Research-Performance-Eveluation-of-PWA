const path = require("path");

const CONFIG = {
  chrome: {
    executablePath:
      "C:\\Users\\ASUS\\AppData\\Local\\Google\\Chrome\\Application\\chrome.exe",
    userDataDir:
      "D:\\BSc(Hons) Computing & Information Systems\\Research Project\\new-app\\chrome-user-data",
    profileDir: "Profile 13",
    protocolTimeout: 120000,
    headless: false,
  },

  output: {
    dir: path.join(__dirname, "results"),
    csvFile: path.join(__dirname, "results", "lighthouse_research_data.csv"),
    uiPort: 3100,
  },

  test: {
    runsPerScenario: 3,
    cooldownBetweenRuns: 4000,
    cooldownBetweenScenarios: 6000,
    startupDelayMs: 3000,
  },

  lighthouse: {
    logLevel: "error",
    output: "json",
    onlyCategories: ["performance", "accessibility", "best-practices", "seo"],
  },

  // PWAs
  pwas: [
    { name: "Pinterest", url: "https://www.pinterest.com/" },
    { name: "Flipkarts", url: "https://flipkart.com" },
    { name: "Youtube", url: "https://youtube.com/" },
    { name: "Spotify", url: "https://open.spotify.com/" },
    { name: "Trivago", url: "https://www.trivago.com/" },
  ],
  // Same style as your previous scenario design
  scenarios: [
    { id: "S1", network: "none", cpu: 1, cache: "cold", device: "desktop" },
    { id: "S2", network: "none", cpu: 1, cache: "cold", device: "mobile" },
    { id: "S3", network: "none", cpu: 4, cache: "cold", device: "mobile" },
    { id: "S4", network: "none", cpu: 6, cache: "cold", device: "mobile" },
    { id: "S5", network: "slow3g", cpu: 1, cache: "cold", device: "desktop" },
    { id: "S6", network: "slow3g", cpu: 1, cache: "cold", device: "mobile" },
    { id: "S7", network: "slow3g", cpu: 4, cache: "cold", device: "mobile" },
    { id: "S8", network: "slow3g", cpu: 6, cache: "cold", device: "mobile" },
    { id: "S9", network: "4g", cpu: 1, cache: "cold", device: "desktop" },
    { id: "S10", network: "4g", cpu: 1, cache: "cold", device: "mobile" },
    { id: "S11", network: "4g", cpu: 4, cache: "cold", device: "mobile" },
    { id: "S12", network: "4g", cpu: 6, cache: "cold", device: "mobile" },

    { id: "S13", network: "none", cpu: 1, cache: "warm", device: "desktop" },
    { id: "S14", network: "none", cpu: 1, cache: "warm", device: "mobile" },
    { id: "S15", network: "none", cpu: 4, cache: "warm", device: "mobile" },
    { id: "S16", network: "none", cpu: 6, cache: "warm", device: "mobile" },
    { id: "S17", network: "slow3g", cpu: 1, cache: "warm", device: "desktop" },
    { id: "S18", network: "slow3g", cpu: 1, cache: "warm", device: "mobile" },
    { id: "S19", network: "slow3g", cpu: 4, cache: "warm", device: "mobile" },
    { id: "S20", network: "slow3g", cpu: 6, cache: "warm", device: "mobile" },
    { id: "S21", network: "4g", cpu: 1, cache: "warm", device: "desktop" },
    { id: "S22", network: "4g", cpu: 1, cache: "warm", device: "mobile" },
    { id: "S23", network: "4g", cpu: 4, cache: "warm", device: "mobile" },
    { id: "S24", network: "4g", cpu: 6, cache: "warm", device: "mobile" },
  ],

  networkProfiles: {
    none: {
      latency: 0,
      downloadKbps: 0,
      uploadKbps: 0,
    },
    slow3g: {
      latency: 400,
      downloadKbps: 400,
      uploadKbps: 400,
    },
    "4g": {
      latency: 85,
      downloadKbps: 4000,
      uploadKbps: 3000,
    },
  },

  csvHeaders: [
    { id: "pwa", title: "PWA" },
    { id: "scenario", title: "Scenario" },
    { id: "network", title: "Network" },
    { id: "cpu", title: "CPU_Throttle" },
    { id: "cacheState", title: "Cache_State" },
    { id: "device", title: "Device" },
    { id: "run", title: "Run" },
    { id: "collectedAt", title: "Collected_At" },

    { id: "performanceScore", title: "Performance_Score" },
    { id: "accessibilityScore", title: "Accessibility_Score" },
    { id: "bestPracticesScore", title: "Best_Practices_Score" },
    { id: "seoScore", title: "SEO_Score" },

    { id: "FCP_ms", title: "FCP_ms" },
    { id: "LCP_ms", title: "LCP_ms" },
    { id: "TTI_ms", title: "TTI_ms" },
    { id: "TBT_ms", title: "TBT_ms" },
    { id: "CLS", title: "CLS" },
    { id: "SpeedIndex", title: "Speed_Index" },

    { id: "TTFB_ms", title: "TTFB_ms" },

    // { id: "installableManifest", title: "Installable_Manifest" },
    // { id: "serviceWorker", title: "Service_Worker" },
    // { id: "offlineStartUrl", title: "Offline_Start_URL" },

    // { id: "PWAScore", title: "PWA_Score" },
    { id: "finalUrl", title: "Final_URL" },
    { id: "notes", title: "Notes" },
  ],
};

module.exports = CONFIG;
