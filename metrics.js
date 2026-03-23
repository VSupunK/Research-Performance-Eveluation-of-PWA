const { log } = require("./state");

// Small helper
const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// Loading + Runtime + Cache Hit Ratio
async function collectLoadingMetrics(page) {
  try {
    // Give metrics a short settle window so late entries can appear
    await delay(300);

    return await page.evaluate(() => {
      const m = {
        loading: {},
        runtime: {},
        pwaSpecific: {},
        userExperience: {},
      };

      // Navigation Timing
      const nav = performance.getEntriesByType("navigation")[0];
      if (nav) {
        m.loading.TTFB = Number(nav.responseStart.toFixed(2));
        m.loading.pageLoadTime =
          nav.loadEventEnd > 0
            ? Number((nav.loadEventEnd - nav.startTime).toFixed(2))
            : Number((nav.duration || 0).toFixed(2));
        m.loading.domContentLoaded = Number(
          (nav.domContentLoadedEventEnd - nav.startTime).toFixed(2),
        );
      } else {
        m.loading.TTFB = "N/A";
        m.loading.pageLoadTime = "N/A";
        m.loading.domContentLoaded = "N/A";
      }

      // FCP
      const paints = performance.getEntriesByType("paint");
      const fcpEntry = paints.find((e) => e.name === "first-contentful-paint");
      const fcpTime = fcpEntry ? fcpEntry.startTime : 0;
      m.loading.FCP = fcpEntry ? Number(fcpEntry.startTime.toFixed(2)) : "N/A";

      // LCP
      const lcpEntries = performance.getEntriesByType(
        "largest-contentful-paint",
      );
      if (lcpEntries.length > 0) {
        m.loading.LCP = Number(
          lcpEntries[lcpEntries.length - 1].startTime.toFixed(2),
        );
      } else {
        m.loading.LCP = "N/A";
      }

      // TBT and approximate TTI from long tasks
      let tbt = 0;
      let lastTaskEnd = fcpTime || 0;
      const longTasks = performance.getEntriesByType("longtask") || [];

      longTasks.forEach((task) => {
        if (task.startTime >= fcpTime) {
          const blocking = task.duration - 50;
          if (blocking > 0) tbt += blocking;

          const end = task.startTime + task.duration;
          if (end > lastTaskEnd) lastTaskEnd = end;
        }
      });

      m.loading.TBT = Number(tbt.toFixed(2));
      m.loading.TTI_approx =
        lastTaskEnd > 0 ? Number((lastTaskEnd + 5000).toFixed(2)) : "N/A";

      // Memory
      if (performance.memory) {
        m.runtime.jsHeapUsedMB = Number(
          (performance.memory.usedJSHeapSize / 1048576).toFixed(2),
        );
        m.runtime.jsHeapTotalMB = Number(
          (performance.memory.totalJSHeapSize / 1048576).toFixed(2),
        );
      } else {
        m.runtime.jsHeapUsedMB = "N/A";
        m.runtime.jsHeapTotalMB = "N/A";
      }

      // Resource timing based cache estimation
      const resources = performance.getEntriesByType("resource") || [];
      let hits = 0;

      resources.forEach((r) => {
        // Approximation only:
        // transferSize 0 + decodedBodySize > 0 often indicates cache or SW
        if (
          typeof r.transferSize === "number" &&
          typeof r.decodedBodySize === "number"
        ) {
          if (r.transferSize === 0 && r.decodedBodySize > 0) {
            hits++;
          }
        }
      });

      m.pwaSpecific.cacheHits = resources.length > 0 ? hits : 0;
      m.pwaSpecific.totalRequests = resources.length;
      m.pwaSpecific.cacheHitRatio =
        resources.length > 0
          ? `${((hits / resources.length) * 100).toFixed(1)}%`
          : "0%";

      // Service worker state
      try {
        m.pwaSpecific.swState =
          navigator.serviceWorker?.controller?.state || "not controlling";
      } catch (e) {
        m.pwaSpecific.swState = "N/A";
      }

      // CLS
      try {
        let cls = 0;
        const clsEntries = performance.getEntriesByType("layout-shift") || [];
        clsEntries.forEach((e) => {
          if (!e.hadRecentInput) cls += e.value;
        });
        m.userExperience.CLS = Number(cls.toFixed(4));
      } catch (e) {
        m.userExperience.CLS = "N/A";
      }

      // INP approximation from PerformanceEventTiming
      try {
        let inp = 0;
        const eventEntries = performance.getEntriesByType("event") || [];
        eventEntries.forEach((e) => {
          const delay = (e.processingStart || 0) - (e.startTime || 0);
          if (delay > inp) inp = delay;
        });
        m.userExperience.INP =
          eventEntries.length > 0 ? Number(inp.toFixed(2)) : "N/A";
      } catch (e) {
        m.userExperience.INP = "N/A";
      }

      return m;
    });
  } catch (e) {
    log(`Loading metrics warning: ${e.message}`, "warning");
    return {
      loading: {
        FCP: "N/A",
        LCP: "N/A",
        TTFB: "N/A",
        TTI_approx: "N/A",
        TBT: "N/A",
        pageLoadTime: "N/A",
        domContentLoaded: "N/A",
      },
      runtime: {
        jsHeapUsedMB: "N/A",
        jsHeapTotalMB: "N/A",
      },
      pwaSpecific: {
        cacheHitRatio: "N/A",
        cacheHits: 0,
        totalRequests: 0,
        swState: "N/A",
      },
      userExperience: {
        CLS: "N/A",
        INP: "N/A",
      },
    };
  }
}

// Cache Storage Size
async function collectCacheStorage(page) {
  try {
    return await page.evaluate(async () => {
      try {
        if (!("caches" in window)) {
          return { entries: 0, storageMB: "N/A" };
        }

        const names = await caches.keys();
        let totalEntries = 0;

        for (const name of names) {
          const cache = await caches.open(name);
          const keys = await cache.keys();
          totalEntries += keys.length;
        }

        let storageMB = "N/A";
        if ("storage" in navigator && "estimate" in navigator.storage) {
          const estimate = await navigator.storage.estimate();
          if (typeof estimate.usage === "number") {
            storageMB = Number((estimate.usage / 1048576).toFixed(2));
          }
        }

        return { entries: totalEntries, storageMB };
      } catch (e) {
        return { entries: 0, storageMB: "N/A" };
      }
    });
  } catch (e) {
    log(`Cache storage collection warning: ${e.message}`, "warning");
    return { entries: 0, storageMB: "N/A" };
  }
}

// Background Sync
async function collectBackgroundSync(page) {
  try {
    return await page.evaluate(async () => {
      try {
        if (!("serviceWorker" in navigator)) {
          return { sync: "not supported", tags: "none" };
        }

        if (!("SyncManager" in window)) {
          return { sync: "not supported", tags: "none" };
        }

        const reg = await Promise.race([
          navigator.serviceWorker.ready,
          new Promise((resolve) => setTimeout(() => resolve(null), 3000)),
        ]);

        if (!reg || !reg.sync || typeof reg.sync.getTags !== "function") {
          return { sync: "not supported", tags: "none" };
        }

        const tags = await Promise.race([
          reg.sync.getTags(),
          new Promise((resolve) => setTimeout(() => resolve([]), 2000)),
        ]);

        return {
          sync: Array.isArray(tags) && tags.length > 0 ? "active" : "idle",
          tags:
            Array.isArray(tags) && tags.length > 0 ? tags.join(",") : "none",
        };
      } catch (e) {
        return { sync: "N/A", tags: "none" };
      }
    });
  } catch (e) {
    log(`Background sync warning: ${e.message}`, "warning");
    return { sync: "N/A", tags: "none" };
  }
}

// Service Worker readiness timing
async function collectSWRegistration(page) {
  try {
    const result = await page.evaluate(async () => {
      try {
        if (!("serviceWorker" in navigator)) {
          return { swRegistrationTimeMs: "N/A", swState: "not supported" };
        }

        const start = performance.now();

        const reg = await Promise.race([
          navigator.serviceWorker.ready,
          new Promise((resolve) => setTimeout(() => resolve(null), 6000)),
        ]);

        if (!reg) {
          return { swRegistrationTimeMs: "N/A", swState: "not found" };
        }

        const end = performance.now();
        return {
          swRegistrationTimeMs: Number((end - start).toFixed(2)),
          swState:
            reg.active?.state ||
            navigator.serviceWorker.controller?.state ||
            "unknown",
        };
      } catch (e) {
        return { swRegistrationTimeMs: "N/A", swState: "error" };
      }
    });

    return result;
  } catch (e) {
    return { swRegistrationTimeMs: "N/A", swState: "error" };
  }
}

// CPU Metrics via CDP
async function collectCPUMetrics(client) {
  try {
    const perf = await client.send("Performance.getMetrics");
    const td = perf.metrics.find((m) => m.name === "TaskDuration");
    const sd = perf.metrics.find((m) => m.name === "ScriptDuration");

    return {
      taskDurationMs: td ? Number((td.value * 1000).toFixed(2)) : 0,
      scriptDurationMs: sd ? Number((sd.value * 1000).toFixed(2)) : 0,
    };
  } catch (e) {
    return { taskDurationMs: "N/A", scriptDurationMs: "N/A" };
  }
}

// FPS via requestAnimationFrame
async function collectFPS(page) {
  try {
    return await page.evaluate(() => {
      return new Promise((resolve) => {
        const samples = [];
        let frameCount = 0;
        let windowStart = performance.now();
        let finished = false;

        function done(payload) {
          if (!finished) {
            finished = true;
            resolve(payload);
          }
        }

        function frame() {
          frameCount++;
          const now = performance.now();

          if (now - windowStart >= 1000) {
            samples.push(frameCount);
            frameCount = 0;
            windowStart = now;
          }

          if (samples.length < 3) {
            requestAnimationFrame(frame);
          } else {
            const avg =
              samples.reduce((sum, value) => sum + value, 0) / samples.length;

            done({
              averageFPS: Number(avg.toFixed(1)),
              minFPS: Math.min(...samples),
              maxFPS: Math.max(...samples),
            });
          }
        }

        requestAnimationFrame(frame);

        setTimeout(() => {
          done({
            averageFPS: "timeout",
            minFPS: "N/A",
            maxFPS: "N/A",
          });
        }, 10000);
      });
    });
  } catch (e) {
    return { averageFPS: "N/A", minFPS: "N/A", maxFPS: "N/A" };
  }
}

// Post-interaction CLS and INP
async function collectPostInteractionUX(page) {
  try {
    return await page.evaluate(() => {
      try {
        let cls = 0;
        const clsEntries = performance.getEntriesByType("layout-shift") || [];
        clsEntries.forEach((e) => {
          if (!e.hadRecentInput) cls += e.value;
        });

        let inp = 0;
        const eventEntries = performance.getEntriesByType("event") || [];
        eventEntries.forEach((e) => {
          const delay = (e.processingStart || 0) - (e.startTime || 0);
          if (delay > inp) inp = delay;
        });

        return {
          CLS: Number(cls.toFixed(4)),
          INP: eventEntries.length > 0 ? Number(inp.toFixed(2)) : "N/A",
        };
      } catch (e) {
        return { CLS: "N/A", INP: "N/A" };
      }
    });
  } catch (e) {
    return { CLS: "N/A", INP: "N/A" };
  }
}

// Offline Fallback Test
async function testOfflineFallback(page, client, pwaName, baseUrl) {
  const CONFIG = require("./config");
  const routes = CONFIG.offlineRoutes[pwaName] || ["/"];
  let successes = 0;

  try {
    await client.send(
      "Network.emulateNetworkConditions",
      CONFIG.networkProfiles.offline,
    );
    await delay(500);

    for (const route of routes) {
      try {
        const fullUrl = new URL(route, baseUrl).toString();

        const response = await page.goto(fullUrl, {
          waitUntil: "domcontentloaded",
          timeout: 10000,
        });

        const pageContent = await page.content().catch(() => "");
        const hasVisibleContent =
          typeof pageContent === "string" && pageContent.length > 100;

        const ok = (response && response.status() < 400) || hasVisibleContent;

        if (ok) successes++;
      } catch (e) {
        // keep counting failures silently
      }
    }
  } catch (e) {
    log(`Offline test warning: ${e.message}`, "warning");
  } finally {
    await client
      .send("Network.emulateNetworkConditions", CONFIG.networkProfiles.none)
      .catch(() => {});
    await delay(500);
  }

  const rate =
    routes.length > 0
      ? Number(((successes / routes.length) * 100).toFixed(1))
      : 0;

  return {
    offlineFallbackRate: `${rate}%`,
    offlineAvailability: `${rate}%`,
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
