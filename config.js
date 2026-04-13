const path = require("path");

const CONFIG = {
  // Chrome settings
  chrome: {
    executablePath:
      "C:\\Users\\ASUS\\AppData\\Local\\Google\\Chrome\\Application\\chrome.exe",
    userDataDir:
      "D:\\BSc(Hons) Computing & Information Systems\\Research Project\\new-app\\chrome-user-data",
    profileDir: "Profile 13",
    protocolTimeout: 120000,
    headless: false,
  },

  // Output settings
  output: {
    dir: path.join(__dirname, "results"),
    csvFile: path.join(__dirname, "results", "pwa_research_data.csv"),
    uiPort: 3000,
  },

  // Test settings
  test: {
    runsPerScenario: 1, // Need to change this to 5 for actual research runs
    cooldownBetweenRuns: 4000,
    cooldownBetweenScenarios: 6000,
    pageLoadTimeout: 60000,
    startupDelayMs: 3000,
    settleDelayMs: 1500,
    metricsSettleMs: 600,
  },

  // PWAs
  pwas: [
    { name: "Pinterest", url: "https://www.pinterest.com/" },
    // { name: "Starbucks", url: "https://app.starbucks.com/" },
    // { name: "Twitter", url: "https://x.com/" },
    { name: "Flipkarts", url: "https://flipkart.com" },
    { name: "Youtube", url: "https://youtube.com/" },
    { name: "Spotify", url: "https://open.spotify.com/" },
    { name: "Trivago", url: "https://www.trivago.com/" },
  ],

  // Test scenarios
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

  // Network throttling profiles
  networkProfiles: {
    none: {
      offline: false,
      latency: 0,
      downloadThroughput: -1,
      uploadThroughput: -1,
    },
    slow3g: {
      offline: false,
      latency: 400,
      downloadThroughput: 51200,
      uploadThroughput: 51200,
    },
    "4g": {
      offline: false,
      latency: 85,
      downloadThroughput: 512000,
      uploadThroughput: 384000,
    },
    offline: {
      offline: true,
      latency: 0,
      downloadThroughput: 0,
      uploadThroughput: 0,
    },
  },

  // Offline routes
  offlineRoutes: {
    Pinterest: ["/", "/ideas/", "/search/pins/?q=food"],
    // Starbucks: ["/", "/menu/", "/store-locator/"],
    // Twitter: ["/", "/notifications/"],
    Flipkart: ["/", "/mobiles/", "/electronics/"],
    Spotify: ["/", "/browse/"],
    Trivago: ["/"],
  },

  // CSV columns
  csvHeaders: [
    { id: "pwa", title: "PWA" },
    { id: "scenario", title: "Scenario" },
    { id: "network", title: "Network" },
    { id: "cpu", title: "CPU_Throttle" },
    { id: "cacheState", title: "Cache_State" },
    { id: "device", title: "Device" },
    { id: "run", title: "Run" },
    { id: "collectedAt", title: "Collected_At" },
    { id: "FCP_ms", title: "FCP_ms" },
    { id: "LCP_ms", title: "LCP_ms" },
    { id: "TTFB_ms", title: "TTFB_ms" },
    { id: "TTI_ms", title: "TTI_ms" },
    { id: "TBT_ms", title: "TBT_ms" },
    { id: "SpeedIndex", title: "Speed_Index" },
    { id: "pageLoadTime_ms", title: "Page_Load_Time_ms" },
    { id: "domLoaded_ms", title: "DOM_Loaded_ms" },
    { id: "jsHeapUsed_MB", title: "RAM_Used_MB" },
    { id: "jsHeapTotal_MB", title: "RAM_Total_MB" },
    { id: "avgFPS", title: "Avg_FPS" },
    { id: "minFPS", title: "Min_FPS" },
    { id: "maxFPS", title: "Max_FPS" },
    { id: "jsTaskDuration_ms", title: "JS_Task_Duration_ms" },
    { id: "scriptDuration_ms", title: "Script_Duration_ms" },
    { id: "swRegistrationMs", title: "SW_Reg_Time_ms" },
    { id: "swState", title: "SW_State" },
    { id: "cacheHitRatio", title: "Cache_Hit_Ratio" },
    { id: "cacheHits", title: "Cache_Hits" },
    { id: "totalRequests", title: "Total_Requests" },
    { id: "totalCachedEntries", title: "Cached_Entries" },
    { id: "cacheStorageMB", title: "Cache_Storage_MB" },
    { id: "offlineFallbackRate", title: "Offline_Fallback_Rate" },
    { id: "backgroundSync", title: "BG_Sync" },
    { id: "bgSyncTags", title: "BG_Sync_Tags" },
    { id: "CLS", title: "CLS" },
    { id: "INP_ms", title: "INP_ms" },
    { id: "offlineAvailability", title: "Offline_Availability" },
    { id: "PWAScore", title: "PWA_Score" },
    { id: "notes", title: "Notes" },
  ],
};

module.exports = CONFIG;
