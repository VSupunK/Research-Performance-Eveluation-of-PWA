const puppeteer = require("puppeteer-core");
const CONFIG = require("./config");
const { log } = require("./state");

// Launch Chrome with existing dedicated profile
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
      "--disable-background-timer-throttling",
      "--disable-backgrounding-occluded-windows",
      "--disable-renderer-backgrounding",
      "--start-maximized",
      `--profile-directory=${CONFIG.chrome.profileDir}`,
    ],
  });

  return browser;
}

// Apply device emulation
async function applyDevice(page, device) {
  if (device === "mobile") {
    await page.emulate({
      viewport: {
        width: 360,
        height: 800,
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
    await page.setViewport({
      width: 0,
      height: 0,
      deviceScaleFactor: 1,
    });
    await page.setUserAgent(
      "Mozilla/5.0 (Windows NT 10.0; Win64; x64) " +
        "AppleWebKit/537.36 (KHTML, like Gecko) " +
        "Chrome/120.0.0.0 Safari/537.36",
    );
  }
}

// Apply network throttling
async function applyNetwork(client, profileName) {
  const profile =
    CONFIG.networkProfiles[profileName] || CONFIG.networkProfiles.none;

  await client.send("Network.emulateNetworkConditions", profile);
}

// Apply CPU throttling
async function applyCPU(client, multiplier) {
  await client.send("Emulation.setCPUThrottlingRate", { rate: multiplier });
}

// Clear browser cache only — preserve cookies/session
async function clearCache(client) {
  try {
    await client.send("Network.clearBrowserCache");
    log("Browser cache cleared - cookies preserved", "info");
  } catch (e) {
    log("Cache clear warning: " + e.message, "warning");
  }
}

// Enable required CDP domains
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
