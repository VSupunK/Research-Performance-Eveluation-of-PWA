// ═══════════════════════════════════════════════════════════════════
// metrics.js — All metric collection functions
// ═══════════════════════════════════════════════════════════════════

const { log } = require("./state");

// ── Loading + Runtime + Cache Hit Ratio (synchronous APIs only) ──────
async function collectLoadingMetrics(page) {
  return page.evaluate(() => {
    const m = { loading: {}, runtime: {}, pwaSpecific: {}, userExperience: {} };

    // Navigation Timing — TTFB, Page Load, DOM Loaded
    const nav = performance.getEntriesByType("navigation")[0];
    if (nav) {
      m.loading.TTFB = nav.responseStart.toFixed(2);
      m.loading.pageLoadTime =
        nav.loadEventEnd > 0
          ? (nav.loadEventEnd - nav.startTime).toFixed(2)
          : "0.00";
      m.loading.domContentLoaded = (
        nav.domContentLoadedEventEnd - nav.startTime
      ).toFixed(2);
    }

    // FCP — First Contentful Paint
    let fcpTime = 0;
    performance.getEntriesByType("paint").forEach((e) => {
      if (e.name === "first-contentful-paint") {
        fcpTime = e.startTime;
        m.loading.FCP = e.startTime.toFixed(2);
      }
    });

    // LCP — Largest Contentful Paint
    const lcp = performance.getEntriesByType("largest-contentful-paint");
    if (lcp.length > 0) {
      m.loading.LCP = lcp[lcp.length - 1].startTime.toFixed(2);
    }

    // TBT and TTI from Long Tasks
    let tbt = 0;
    let lastTaskEnd = fcpTime;
    performance.getEntriesByType("longtask").forEach((task) => {
      if (task.startTime >= fcpTime) {
        const blocking = task.duration - 50;
        if (blocking > 0) tbt += blocking;
        const end = task.startTime + task.duration;
        if (end > lastTaskEnd) lastTaskEnd = end;
      }
    });
    m.loading.TBT = tbt.toFixed(2);
    m.loading.TTI_approx = (lastTaskEnd + 5000).toFixed(2);

    // Memory — RAM
    if (performance.memory) {
      m.runtime.jsHeapUsedMB = (
        performance.memory.usedJSHeapSize / 1048576
      ).toFixed(2);
      m.runtime.jsHeapTotalMB = (
        performance.memory.totalJSHeapSize / 1048576
      ).toFixed(2);
    }

    // Cache Hit Ratio from Resource Timing
    const resources = performance.getEntriesByType("resource");
    let hits = 0;
    resources.forEach((r) => {
      if (r.transferSize === 0 && r.decodedBodySize > 0) hits++;
    });
    m.pwaSpecific.cacheHits = hits;
    m.pwaSpecific.totalRequests = resources.length;
    m.pwaSpecific.cacheHitRatio =
      resources.length > 0
        ? ((hits / resources.length) * 100).toFixed(1) + "%"
        : "0%";

    // SW State (synchronous)
    try {
      m.pwaSpecific.swState =
        navigator.serviceWorker?.controller?.state || "not controlling";
    } catch (e) {
      m.pwaSpecific.swState = "N/A";
    }

    // CLS — Cumulative Layout Shift
    let cls = 0;
    performance.getEntriesByType("layout-shift").forEach((e) => {
      if (!e.hadRecentInput) cls += e.value;
    });
    m.userExperience.CLS = cls.toFixed(4);

    // INP — Interaction to Next Paint
    let inp = 0;
    performance.getEntriesByType("event").forEach((e) => {
      const d = e.processingStart - e.startTime;
      if (d > inp) inp = d;
    });
    m.userExperience.INP = inp.toFixed(2);

    return m;
  });
}

// ── Cache Storage Size (async — runs separately to avoid timeout) ─────
async function collectCacheStorage(page) {
  try {
    return await page.evaluate(() => {
      return new Promise(async (resolve) => {
        try {
          if (!("caches" in window))
            return resolve({ entries: 0, storageMB: "N/A" });
          const names = await caches.keys();
          let total = 0;
          for (const name of names) {
            const cache = await caches.open(name);
            const keys = await cache.keys();
            total += keys.length;
          }
          let storageMB = "N/A";
          if ("storage" in navigator && "estimate" in navigator.storage) {
            const est = await navigator.storage.estimate();
            if (est.usage) storageMB = (est.usage / 1048576).toFixed(2);
          }
          resolve({ entries: total, storageMB });
        } catch (e) {
          resolve({ entries: 0, storageMB: "N/A" });
        }
      });
    });
  } catch (e) {
    log("Cache storage collection warning: " + e.message, "warning");
    return { entries: 0, storageMB: "N/A" };
  }
}

// ── Background Sync (async — runs separately) ─────────────────────────
async function collectBackgroundSync(page) {
  try {
    return await page.evaluate(() => {
      return new Promise(async (resolve) => {
        try {
          if (!("serviceWorker" in navigator) || !("SyncManager" in window)) {
            return resolve({ sync: "not supported", tags: "none" });
          }
          const reg = await navigator.serviceWorker.ready;
          const tags = await reg.sync.getTags();
          resolve({
            sync: tags.length > 0 ? "active" : "idle",
            tags: tags.join(",") || "none",
          });
        } catch (e) {
          resolve({ sync: "N/A", tags: "none" });
        }
      });
    });
  } catch (e) {
    return { sync: "N/A", tags: "none" };
  }
}

// ── Service Worker Registration Time ──────────────────────────────────
async function collectSWRegistration(page) {
  try {
    const swStart = Date.now();
    const result = await page.evaluate(() => {
      return new Promise((resolve) => {
        if (!("serviceWorker" in navigator)) return resolve(null);
        navigator.serviceWorker.ready.then((reg) => {
          resolve({
            state: reg.active?.state || "unknown",
            scriptURL: reg.active?.scriptURL || "unknown",
          });
        });
        setTimeout(() => resolve(null), 6000);
      });
    });
    if (result) {
      return {
        swRegistrationTimeMs: (Date.now() - swStart).toString(),
        swState: result.state,
      };
    }
    return { swRegistrationTimeMs: "N/A", swState: "not found" };
  } catch (e) {
    return { swRegistrationTimeMs: "N/A", swState: "error" };
  }
}

// ── CPU Metrics via CDP Performance domain ────────────────────────────
async function collectCPUMetrics(client) {
  try {
    const perf = await client.send("Performance.getMetrics");
    const td = perf.metrics.find((m) => m.name === "TaskDuration");
    const sd = perf.metrics.find((m) => m.name === "ScriptDuration");
    return {
      taskDurationMs: td ? (td.value * 1000).toFixed(2) : "0",
      scriptDurationMs: sd ? (sd.value * 1000).toFixed(2) : "0",
    };
  } catch (e) {
    return { taskDurationMs: "N/A", scriptDurationMs: "N/A" };
  }
}

// ── FPS via requestAnimationFrame ─────────────────────────────────────
async function collectFPS(page) {
  try {
    return await page.evaluate(() => {
      return new Promise((resolve) => {
        const samples = [];
        let count = 0;
        let last = performance.now();

        function frame() {
          count++;
          const now = performance.now();
          if (now - last >= 1000) {
            samples.push(count);
            count = 0;
            last = now;
          }
          if (samples.length < 3) {
            requestAnimationFrame(frame);
          } else {
            const avg = samples.reduce((a, b) => a + b, 0) / samples.length;
            resolve({
              averageFPS: avg.toFixed(1),
              minFPS: Math.min(...samples).toString(),
              maxFPS: Math.max(...samples).toString(),
            });
          }
        }

        requestAnimationFrame(frame);
        // Safety timeout
        setTimeout(
          () =>
            resolve({
              averageFPS: "timeout",
              minFPS: "N/A",
              maxFPS: "N/A",
            }),
          10000,
        );
      });
    });
  } catch (e) {
    return { averageFPS: "N/A", minFPS: "N/A", maxFPS: "N/A" };
  }
}

// ── Post-interaction CLS and INP (more accurate after user events) ────
async function collectPostInteractionUX(page) {
  try {
    return await page.evaluate(() => {
      let cls = 0;
      performance.getEntriesByType("layout-shift").forEach((e) => {
        if (!e.hadRecentInput) cls += e.value;
      });
      let inp = 0;
      performance.getEntriesByType("event").forEach((e) => {
        const d = e.processingStart - e.startTime;
        if (d > inp) inp = d;
      });
      return { CLS: cls.toFixed(4), INP: inp.toFixed(2) };
    });
  } catch (e) {
    return { CLS: "N/A", INP: "N/A" };
  }
}

// ── Offline Fallback Test ─────────────────────────────────────────────
async function testOfflineFallback(page, client, pwaName, baseUrl) {
  const CONFIG = require("./config");
  const routes = CONFIG.offlineRoutes[pwaName] || ["/"];
  let successes = 0;
  const results = {};

  try {
    // Switch to offline
    await client.send(
      "Network.emulateNetworkConditions",
      CONFIG.networkProfiles.offline,
    );
    await new Promise((r) => setTimeout(r, 500));

    for (const route of routes) {
      try {
        const fullUrl = baseUrl.replace(/\/$/, "") + route;
        const res = await page.goto(fullUrl, {
          waitUntil: "domcontentloaded",
          timeout: 8000,
        });
        const ok = res && res.status() < 400;
        results[route] = ok ? "success" : "fail";
        if (ok) successes++;
      } catch {
        results[route] = "fail";
      }
    }
  } catch (e) {
    log("Offline test warning: " + e.message, "warning");
  } finally {
    // Always restore network
    await client
      .send("Network.emulateNetworkConditions", CONFIG.networkProfiles.none)
      .catch(() => {});
    await new Promise((r) => setTimeout(r, 500));
  }

  const rate = ((successes / routes.length) * 100).toFixed(1);
  return {
    offlineFallbackRate: rate + "%",
    offlineAvailability: rate + "%",
  };
}

module.exports = {
  collectLoadingMetrics,
  collectCacheStorage,
  collectBackgroundSync,
  collectSWRegistration,
  collectCPUMetrics,
  collectFPS,
  collectPostInteractionUX,
  testOfflineFallback,
};
