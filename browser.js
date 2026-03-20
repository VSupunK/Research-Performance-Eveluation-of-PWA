const puppeteer = require("puppeteer-core");
const CONFIG = require("./config");
const { log } = require("./state");

// Launch chrome with existing profile (Guest profile) --------
async function launchBrowser() {
  const browser = await puppeteer.launch({
    headless: CONFIG.chrome.headless,
    executablePath: CONFIG.chrome.executablePath,
    userDataDir: CONFIG.chrome.userDataDir,
    protocolTimeout: CONFIG.chrome.protocolTimeout,
    defaultViewport: null,
    args: [
      "--no-sandbox",
      "--disable-setuid-sandbox",
      "--disable-web-security",
      "--disable-features=VizDisplayCompositor",
      "--disable-background-timer-throttling",
      "--disable-backgrounding-occluded-windows",
      "--disable-renderer-backgrounding",
      "--disable-directory=${CONFIG.chrome.profileDir}",
    ],
  });
  return browser;
}

// Apply device emulation --------
async function applyDevice(page, device) {
  if (device === "mobile") {
    await page.emulate({
      viewport: {
        width: 360,
        height: 640,
        deviceScaleFactor: 3,
        isMobile: true,
        hasTouch: true,
      },
      userAgent:
        "Mozilla/5.0 (Linux; Android 13; Pixel 7) " +
        "AppleWebKit/537.36 (KHTML, like Gecko) " +
        "Chrome/120.0.0.0 Mobile Safari/537.36",
    });
  } else {
    await page.setViewport({ width: 1920, height: 1080, deviceScaleFactor: 1 });
  }
}

// Apply network conditions/throttling (via CDP) --------
async function applyNetwork(client, profileName) {
  const profile =
    CONFIG.networkProfiles[profileName] || CONFIG.networkProfiles["none"];
  await client.send("Network.emulateNetworkConditions", profile);
}

// Apply CPU throttling (via CDP)
async function applyCPU(client, multiplier) {
  await client.send("Emulation.setCPUThrottlingRate", { rate: multiplier });
}

// ── Clear browser cache only — cookies are preserved --------
async function clearCache(client) {
  try {
    await client.send("Network.clearBrowserCache"); // Never clear cookies — login sessions must be preserved
    log("Browser cache cleared - cookies preserved", "info");
  } catch (e) {
    log("Cache clear warning: " + e.message, "warning");
  }
}

// Enable required CDP domains --------
async function enableCDPDomains(client) {
  await client.send("Network.enable");
  await client.send("Performance.enable");
  await client.send("Runtime.enable");
}

module.exports = {
  launchBrowser,
  applyDevice,
  applyNetwork,
  applyCPU,
  clearCache,
  enableCDPDomains,
};
