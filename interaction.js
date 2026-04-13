const { log } = require("./state");

const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function clickSelectorIfVisible(page, selectors, label = "target") {
  for (const selector of selectors) {
    try {
      const elements = await page.$$(selector);

      for (const handle of elements) {
        const box = await handle.boundingBox();
        if (!box || box.width <= 20 || box.height <= 20) continue;

        await handle.evaluate((el) => {
          el.scrollIntoView({
            behavior: "instant",
            block: "center",
            inline: "center",
          });
        });

        await delay(250);

        const refreshedBox = await handle.boundingBox();
        if (!refreshedBox) continue;

        const x = refreshedBox.x + refreshedBox.width / 2;
        const y = refreshedBox.y + refreshedBox.height / 2;

        await page.mouse.move(x, y);
        await delay(120);
        await page.mouse.click(x, y, { delay: 100 });

        log(`${label}: clicked selector ${selector}`, "info");
        return selector;
      }
    } catch (_) {
      // Try next selector
    }
  }

  return null;
}

async function performPinterestInteraction(page) {
  await page.evaluate(async () => {
    const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

    for (let i = 0; i < 5; i++) {
      window.scrollBy(0, Math.floor(window.innerHeight * 0.8));
      await wait(250);
    }
  });

  await delay(1000);

  const clickTarget = await page.evaluate(() => {
    const selectors = ['a[href*="/pin/"]', '[data-test-id="pin"]', "img"];

    const isVisible = (el) => {
      const rect = el.getBoundingClientRect();
      const style = window.getComputedStyle(el);
      return (
        rect.width > 40 &&
        rect.height > 40 &&
        style.visibility !== "hidden" &&
        style.display !== "none"
      );
    };

    for (const selector of selectors) {
      const elements = Array.from(document.querySelectorAll(selector));

      for (const el of elements) {
        if (!isVisible(el)) continue;

        const target =
          el.closest('a[href*="/pin/"]') ||
          el.closest('[data-test-id="pin"]') ||
          el;

        if (!target) continue;

        const rect = target.getBoundingClientRect();
        const x = rect.left + rect.width / 2;
        const y = rect.top + rect.height / 2;

        const inViewport =
          x >= 0 && y >= 0 && x <= window.innerWidth && y <= window.innerHeight;

        if (!inViewport) continue;

        return {
          x,
          y,
          text: "Pinterest pin/card",
        };
      }
    }

    return null;
  });

  if (clickTarget && !page.isClosed()) {
    await page.mouse.move(clickTarget.x, clickTarget.y);
    await delay(150);
    await page.mouse.click(clickTarget.x, clickTarget.y, { delay: 100 });
    log(`Pinterest interaction: clicked ${clickTarget.text}`, "info");
    await delay(2500);
  } else {
    log("Pinterest interaction: no visible pin/card found", "warning");
  }

  if (!page.isClosed()) {
    await page.evaluate(() => {
      window.scrollBy(0, Math.floor(window.innerHeight * 0.5));
    });
    await delay(1000);
  }

  if (!page.isClosed()) {
    await page.evaluate(async () => {
      const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

      for (let i = 0; i < 10; i++) {
        if (window.scrollY <= 0) break;
        window.scrollBy(
          0,
          -Math.max(300, Math.floor(window.innerHeight * 0.8)),
        );
        await wait(180);
      }

      window.scrollTo(0, 0);
    });

    await delay(800);
  }
}

async function performTrivagoInteraction(page) {
  await page.evaluate(() => {
    const possibleButtons = Array.from(
      document.querySelectorAll('button, [role="button"], a'),
    );

    const dismissTexts = [
      "accept",
      "agree",
      "ok",
      "close",
      "got it",
      "continue",
    ];

    for (const el of possibleButtons) {
      const text = (
        el.innerText ||
        el.textContent ||
        el.getAttribute("aria-label") ||
        ""
      )
        .trim()
        .toLowerCase();

      if (dismissTexts.some((t) => text.includes(t))) {
        try {
          el.click();
          break;
        } catch (_) {}
      }
    }
  });

  await delay(800);

  await page.evaluate(async () => {
    const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

    for (let i = 0; i < 4; i++) {
      window.scrollBy(0, Math.floor(window.innerHeight * 0.7));
      await wait(300);
    }
  });

  await delay(1000);

  const clickTarget = await page.evaluate(() => {
    const selectors = [
      '[data-testid*="destination"]',
      '[data-testid*="result"]',
      '[data-testid*="item"]',
      '[data-testid*="accommodation"]',
      '[data-testid*="search"]',
      '[data-testid*="card"]',
      '[class*="destination"]',
      '[class*="result"]',
      '[class*="card"]',
      "main a[href]",
      "section a[href]",
      "article a[href]",
      'main [role="button"]',
      'section [role="button"]',
      'article [role="button"]',
      "button",
      'a[href*="/hotel"]',
      'a[href*="/en-US/"]',
      'input[type="search"]',
      'input[placeholder*="destination" i]',
      'input[placeholder*="hotel" i]',
    ];

    const isVisible = (el) => {
      const rect = el.getBoundingClientRect();
      const style = window.getComputedStyle(el);
      return (
        rect.width > 20 &&
        rect.height > 20 &&
        style.visibility !== "hidden" &&
        style.display !== "none"
      );
    };

    const riskyText = (text) => {
      const t = (text || "").trim().toLowerCase();
      return [
        "privacy",
        "cookie",
        "consent",
        "accept",
        "allow",
        "sign in",
        "login",
        "log in",
        "register",
        "join",
        "subscribe",
        "open app",
        "install",
        "your privacy choices",
        "see trivago deals instead",
      ].some((word) => t.includes(word));
    };

    for (const selector of selectors) {
      const elements = Array.from(document.querySelectorAll(selector));

      for (const el of elements) {
        if (!isVisible(el)) continue;

        const text =
          el.innerText ||
          el.textContent ||
          el.getAttribute("aria-label") ||
          el.getAttribute("title") ||
          el.getAttribute("placeholder") ||
          el.value ||
          el.querySelector("*")?.textContent ||
          "";

        if (riskyText(text)) continue;

        const rect = el.getBoundingClientRect();
        const x = rect.left + rect.width / 2;
        const y = rect.top + rect.height / 2;

        const inViewport =
          x >= 0 && y >= 0 && x <= window.innerWidth && y <= window.innerHeight;

        if (!inViewport) continue;

        return {
          x,
          y,
          text: text.trim().slice(0, 60) || selector,
        };
      }
    }

    const fallbackLinks = Array.from(
      document.querySelectorAll("main a, section a, article a"),
    );

    for (const el of fallbackLinks) {
      const rect = el.getBoundingClientRect();
      const style = window.getComputedStyle(el);

      if (
        rect.width <= 20 ||
        rect.height <= 20 ||
        style.visibility === "hidden" ||
        style.display === "none"
      ) {
        continue;
      }

      const text = (
        el.innerText ||
        el.textContent ||
        el.getAttribute("aria-label") ||
        el.getAttribute("title") ||
        ""
      ).trim();

      const risky = [
        "privacy",
        "cookie",
        "consent",
        "sign in",
        "login",
        "install",
        "open app",
        "your privacy choices",
        "see trivago deals instead",
      ].some((word) => text.toLowerCase().includes(word));

      if (risky) continue;

      const x = rect.left + rect.width / 2;
      const y = rect.top + rect.height / 2;

      if (x < 0 || y < 0 || x > window.innerWidth || y > window.innerHeight) {
        continue;
      }

      return {
        x,
        y,
        text: text.slice(0, 60) || "Trivago fallback link",
      };
    }

    return null;
  });

  if (clickTarget && !page.isClosed()) {
    await page.mouse.move(clickTarget.x, clickTarget.y);
    await delay(150);
    await page.mouse.click(clickTarget.x, clickTarget.y, { delay: 100 });
    log(`Trivago interaction: clicked ${clickTarget.text}`, "info");
    await delay(2500);
  } else {
    log("Trivago interaction: no safe hotel/search element found", "warning");
  }

  if (!page.isClosed()) {
    await page.evaluate(() => {
      window.scrollBy(0, Math.floor(window.innerHeight * 0.5));
    });
    await delay(1000);
  }

  if (!page.isClosed()) {
    await page.evaluate(async () => {
      const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

      for (let i = 0; i < 10; i++) {
        if (window.scrollY <= 0) break;
        window.scrollBy(
          0,
          -Math.max(300, Math.floor(window.innerHeight * 0.8)),
        );
        await wait(180);
      }

      window.scrollTo(0, 0);
    });

    await delay(800);
  }
}

async function performFlipkartInteraction(page) {
  await page.evaluate(async () => {
    const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

    for (let i = 0; i < 4; i++) {
      window.scrollBy(0, Math.floor(window.innerHeight * 0.75));
      await wait(250);
    }
  });

  await delay(900);

  const clickedSelector = await clickSelectorIfVisible(
    page,
    [
      'a[href*="/p/"]',
      'a[href*="/item/"]',
      "a._1fQZEK",
      "a.CGtC98",
      "div[data-id] a[href]",
      "a[title]",
      'a[href*="/pr?pid="]',
    ],
    "Flipkart interaction",
  );

  if (clickedSelector) {
    await delay(2200);
  } else {
    log(
      "Flipkart interaction: no visible product/card link found, using generic fallback",
      "warning",
    );
    await performGenericInteraction(page);
    return;
  }

  if (!page.isClosed()) {
    await page.evaluate(() => {
      window.scrollBy(0, Math.floor(window.innerHeight * 0.4));
    });
    await delay(900);
  }

  if (!page.isClosed()) {
    await page.evaluate(async () => {
      const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

      for (let i = 0; i < 10; i++) {
        if (window.scrollY <= 0) break;
        window.scrollBy(
          0,
          -Math.max(300, Math.floor(window.innerHeight * 0.8)),
        );
        await wait(180);
      }

      window.scrollTo(0, 0);
    });

    await delay(800);
  }
}

async function performYouTubeInteraction(page) {
  // Dismiss simple consent / popup buttons first
  await page.evaluate(() => {
    const candidates = Array.from(
      document.querySelectorAll('button, [role="button"], a'),
    );

    const dismissTexts = [
      "accept",
      "agree",
      "i agree",
      "ok",
      "close",
      "got it",
      "continue",
      "not now",
    ];

    for (const el of candidates) {
      const text = (
        el.innerText ||
        el.textContent ||
        el.getAttribute("aria-label") ||
        ""
      )
        .trim()
        .toLowerCase();

      if (dismissTexts.some((t) => text.includes(t))) {
        try {
          el.click();
          break;
        } catch (_) {}
      }
    }
  });

  await delay(1000);

  const isMobileLayout = await page.evaluate(() => window.innerWidth <= 768);

  // Mobile: open search UI first
  if (isMobileLayout) {
    const openedSearch = await clickSelectorIfVisible(
      page,
      [
        'button[aria-label*="Search" i]',
        '[aria-label*="Search YouTube" i]',
        "ytm-searchbox button",
        'button[aria-label*="search" i]',
        '[role="button"][aria-label*="search" i]',
      ],
      "YouTube mobile search opener",
    );

    if (openedSearch) {
      await delay(1200);
    } else {
      log(
        "YouTube mobile interaction: search opener not found, falling back to generic interaction",
        "warning",
      );
      await performGenericInteraction(page);
      return;
    }
  }

  // Search input for both desktop and mobile
  const searchSelectors = [
    'input[name="search_query"]',
    "input#search",
    'form input[type="search"]',
    'input[placeholder*="Search" i]',
    'input[aria-label*="Search" i]',
    "yt-searchbox input",
    "ytm-searchbox input",
  ];

  let searchFound = false;

  for (const selector of searchSelectors) {
    try {
      await page.waitForSelector(selector, { timeout: 4000 });
      const input = await page.$(selector);
      if (!input) continue;

      const box = await input.boundingBox();
      if (!box || box.width <= 20 || box.height <= 20) continue;

      await input.click({ clickCount: 3 });
      await delay(200);
      await page.keyboard.press("Backspace");
      await delay(150);
      await input.type("technology review", { delay: 70 });
      await delay(400);
      await page.keyboard.press("Enter");

      log(`YouTube interaction: searched using selector ${selector}`, "info");
      searchFound = true;
      break;
    } catch (_) {
      // try next selector
    }
  }

  if (!searchFound) {
    log(
      "YouTube interaction: search box not found, falling back to generic interaction",
      "warning",
    );
    await performGenericInteraction(page);
    return;
  }

  await delay(3000);

  const clickedResult = await clickSelectorIfVisible(
    page,
    [
      "a#video-title",
      'a[href*="/watch?v="]',
      "ytd-video-renderer a#thumbnail",
      "ytd-video-renderer a#video-title",
      'ytm-video-with-context-renderer a[href*="/watch"]',
      'ytm-rich-item-renderer a[href*="/watch"]',
      'a[href*="watch?v="]',
    ],
    "YouTube interaction",
  );

  if (clickedResult) {
    await delay(2500);
  } else {
    log("YouTube interaction: first result not found after search", "warning");
  }

  if (!page.isClosed()) {
    await page.evaluate(async () => {
      const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

      for (let i = 0; i < 4; i++) {
        window.scrollBy(0, Math.floor(window.innerHeight * 0.7));
        await wait(250);
      }
    });

    await delay(900);
  }

  if (!page.isClosed()) {
    await page.evaluate(async () => {
      const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

      for (let i = 0; i < 10; i++) {
        if (window.scrollY <= 0) break;
        window.scrollBy(
          0,
          -Math.max(300, Math.floor(window.innerHeight * 0.8)),
        );
        await wait(180);
      }

      window.scrollTo(0, 0);
    });

    await delay(800);
  }
}

async function performGenericInteraction(page) {
  await page.evaluate(async () => {
    const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

    let previousY = -1;
    let stableCount = 0;
    const maxSteps = 20;

    for (let i = 0; i < maxSteps; i++) {
      window.scrollBy(0, Math.floor(window.innerHeight * 0.7));
      await wait(250);

      const currentY = window.scrollY;

      if (currentY === previousY) {
        stableCount++;
      } else {
        stableCount = 0;
      }

      previousY = currentY;

      const nearBottom =
        window.innerHeight + window.scrollY >=
        document.documentElement.scrollHeight - 50;

      if (nearBottom || stableCount >= 2) {
        break;
      }
    }
  });

  await delay(800);

  const clickTarget = await page.evaluate(() => {
    const selectors = [
      "button",
      '[role="button"]',
      '[role="tab"]',
      'input[type="button"]',
      'input[type="submit"]',
    ];

    const elements = Array.from(document.querySelectorAll(selectors.join(",")));

    const isVisible = (el) => {
      const rect = el.getBoundingClientRect();
      const style = window.getComputedStyle(el);
      return (
        rect.width > 0 &&
        rect.height > 0 &&
        style.visibility !== "hidden" &&
        style.display !== "none"
      );
    };

    const textLooksRisky = (text) => {
      const t = (text || "").trim().toLowerCase();
      return [
        "sign in",
        "log in",
        "login",
        "sign up",
        "register",
        "join",
        "subscribe",
        "accept",
        "allow",
        "next",
        "buy",
        "checkout",
        "install",
        "open app",
        "voice",
        "microphone",
        "privacy",
        "cookie",
        "consent",
      ].some((word) => t.includes(word));
    };

    for (const el of elements) {
      if (!isVisible(el)) continue;

      const text =
        el.innerText ||
        el.textContent ||
        el.getAttribute("aria-label") ||
        el.value ||
        "";

      if (textLooksRisky(text)) continue;

      const rect = el.getBoundingClientRect();
      const centerX = rect.left + rect.width / 2;
      const centerY = rect.top + rect.height / 2;

      const inViewport =
        centerX >= 0 &&
        centerY >= 0 &&
        centerX <= window.innerWidth &&
        centerY <= window.innerHeight;

      if (!inViewport) continue;

      return {
        x: centerX,
        y: centerY,
        text: text.trim().slice(0, 60) || el.tagName,
      };
    }

    return null;
  });

  if (clickTarget && !page.isClosed()) {
    await page.mouse.move(clickTarget.x, clickTarget.y);
    await delay(150);
    await page.mouse.click(clickTarget.x, clickTarget.y, { delay: 100 });
    log(`Interaction click performed on: ${clickTarget.text}`, "info");
    await delay(1500);
  } else {
    log(
      "Interaction click skipped: no safe clickable element found",
      "warning",
    );
  }

  if (!page.isClosed()) {
    await page.evaluate(async () => {
      const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

      for (let i = 0; i < 10; i++) {
        const currentY = window.scrollY;
        if (currentY <= 0) break;

        window.scrollBy(
          0,
          -Math.max(300, Math.floor(window.innerHeight * 0.8)),
        );
        await wait(180);
      }

      window.scrollTo(0, 0);
    });

    await delay(800);
  }
}

async function performInteraction(page, pwaName = "") {
  try {
    if (!page || page.isClosed()) {
      log("Interaction skipped: page is not available", "warning");
      return;
    }

    const name = String(pwaName || "").toLowerCase();

    if (name.includes("pinterest")) {
      await performPinterestInteraction(page);
      return;
    }

    if (name.includes("trivago")) {
      await performTrivagoInteraction(page);
      return;
    }

    if (name.includes("flipkart")) {
      await performFlipkartInteraction(page);
      return;
    }

    if (name.includes("youtube")) {
      await performYouTubeInteraction(page);
      return;
    }

    await performGenericInteraction(page);
  } catch (e) {
    log("Interaction warning (non-fatal): " + e.message, "warning");
  }
}

module.exports = { performInteraction };
