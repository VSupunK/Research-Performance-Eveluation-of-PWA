const express = require("express");
const CONFIG = require("./lighthouse-config");
const { state } = require("./lighthouse-state");

function startDashboard() {
  const app = express();

  app.get("/", (req, res) => {
    res.send(`
      <!doctype html>
      <html>
      <head>
        <meta charset="utf-8" />
        <title>Lighthouse Research Dashboard</title>
        <meta http-equiv="refresh" content="2" />
        <style>
          body { font-family: Arial, sans-serif; padding: 20px; background:#f7f7f7; }
          h1 { margin-top:0; }
          .card { background:#fff; padding:16px; margin-bottom:16px; border-radius:8px; box-shadow:0 1px 4px rgba(0,0,0,0.08); }
          pre { white-space:pre-wrap; word-wrap:break-word; }
          table { border-collapse: collapse; width:100%; }
          td, th { border:1px solid #ddd; padding:8px; font-size:14px; }
          th { background:#f0f0f0; text-align:left; }
        </style>
      </head>
      <body>
        <h1>Lighthouse Research Collector — Live Dashboard</h1>

        <div class="card">
          <table>
            <tr><th>Status</th><td>${state.status}</td></tr>
            <tr><th>Current Step</th><td>${state.currentStep}</td></tr>
            <tr><th>PWA</th><td>${state.currentPWA}</td></tr>
            <tr><th>Scenario</th><td>${state.currentScenario}</td></tr>
            <tr><th>Run</th><td>${state.currentRun}</td></tr>
            <tr><th>Progress</th><td>${state.completedRuns} / ${state.totalRuns}</td></tr>
            <tr><th>Success</th><td>${state.successfulRuns}</td></tr>
            <tr><th>Failed</th><td>${state.failedRuns}</td></tr>
          </table>
        </div>

        <div class="card">
          <h3>Last Record</h3>
          <pre>${JSON.stringify(state.lastRecord, null, 2)}</pre>
        </div>

        <div class="card">
          <h3>Recent Activity</h3>
          <pre>${state.activity
            .slice(0, 30)
            .map((x) => `[${x.time}] [${x.type}] ${x.message}`)
            .join("\n")}</pre>
        </div>
      </body>
      </html>
    `);
  });

  app.listen(CONFIG.output.uiPort, () => {
    console.log("════════════════════════════════════════════════════════");
    console.log("  Lighthouse Research Collector — Live Dashboard");
    console.log("════════════════════════════════════════════════════════");
    console.log(`  Dashboard  →  http://localhost:${CONFIG.output.uiPort}`);
    console.log(`  Output     →  ${CONFIG.output.csvFile}`);
    console.log("════════════════════════════════════════════════════════");
  });
}

module.exports = { startDashboard };
