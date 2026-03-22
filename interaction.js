const { log } = require("./state");

const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// Standardized interaction: scroll down -> safe click -> scroll to top
async function performInteraction(page) {
  try {
    if (!page || page.isClosed()) {
      log("Interaction skipped: page is not available", "warning");
      return;
    }

    // 1. Gradual scroll down with max steps
    await page.evaluate(async () => {
      const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

      let previousY = -1;
      let stableCount = 0;
      const maxSteps = 20;

      for (let i = 0; i < maxSteps; i++) {
        window.scrollBy(0, Math.floor(window.innerHeight * 0.7));
        await wait(250);

        const currentY = window.scrollY;

        // If page stops moving, count stability
        if (currentY === previousY) {
          stableCount++;
        } else {
          stableCount = 0;
        }

        previousY = currentY;

        // Break if likely near bottom or page is no longer moving
        const nearBottom =
          window.innerHeight + window.scrollY >=
          document.documentElement.scrollHeight - 50;

        if (nearBottom || stableCount >= 2) {
          break;
        }
      }
    });

    await delay(800);

    // 2. Find a safe clickable element in page context
    const clickTarget = await page.evaluate(() => {
      const selectors = [
        "button",
        '[role="button"]',
        '[role="tab"]',
        'input[type="button"]',
        'input[type="submit"]',
      ];

      const elements = Array.from(
        document.querySelectorAll(selectors.join(",")),
      );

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

        // Ensure the element is actually in viewport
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

    // 3. Perform real mouse click if safe target found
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

    // 4. Scroll back to top smoothly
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
  } catch (e) {
    log("Interaction warning (non-fatal): " + e.message, "warning");
  }
}

module.exports = { performInteraction };
