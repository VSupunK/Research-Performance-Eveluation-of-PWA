const { log } = require("./state");
const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// Standardised interaction: scroll → click → scroll back -------
async function performInteraction(page) {
  try {
    // Gradual scroll to bottom (simulates real user scrolling)
    await page.evaluate(() => {
      return new Promise((resolve) => {
        let scrolled = 0;
        const interval = setInterval(() => {
          window.scrollBy(0, 300);
          scrolled += 300;
          if (scrolled >= document.body.scrollHeight) {
            clearInterval(interval);
            resolve();
          }
        }, 200);
        // Safety stop after 8 seconds regardless
        setTimeout(() => {
          clearInterval(interval);
          resolve();
        }, 8000);
      });
    });

    await delay(1000);

    // Safe click — only buttons and roles, never anchor links
    // This prevents "Navigating frame was detached" errors
    await page.evaluate(() => {
      const candidates = Array.from(
        document.querySelectorAll('button, [role="button"], [role="tab"]'),
      ).filter((el) => {
        const rect = el.getBoundingClientRect();
        return rect.width > 0 && rect.height > 0;
      });
      if (candidates.length > 0) candidates[0].click();
    });

    await delay(2000);

    // Scroll back to top
    await page.evaluate(() => window.scrollTo(0, 0));
    await delay(1000);
  } catch (e) {
    // Non-fatal — log and continue, data collection still proceeds
    log("Interaction warning (non-fatal): " + e.message, "warning");
  }
}

module.exports = { performInteraction };
