const http = require("http");
const CONFIG = require("./lighthouse-config");
const { state } = require("./lighthouse-state");

// Dashboard HTML
const HTML = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Lighthouse Research Collector</title>
<style>
@import url('https://fonts.googleapis.com/css2?family=JetBrains+Mono:wght@400;600&family=Syne:wght@400;700;800&display=swap');
:root{--bg:#080c14;--surf:#0f1623;--border:#1a2540;--accent:#00d4ff;--green:#00e676;--orange:#ffab40;--red:#ff5252;--purple:#ce93d8;--text:#dde6f0;--muted:#4a5e7a;--mono:'JetBrains Mono',monospace;--sans:'Syne',sans-serif}
*{box-sizing:border-box;margin:0;padding:0}
body{background:var(--bg);color:var(--text);font-family:var(--sans);min-height:100vh;overflow-x:hidden}
body::before{content:'';position:fixed;inset:0;background-image:linear-gradient(rgba(0,212,255,.025) 1px,transparent 1px),linear-gradient(90deg,rgba(0,212,255,.025) 1px,transparent 1px);background-size:48px 48px;pointer-events:none;z-index:0}
.wrap{position:relative;z-index:1;padding:20px;max-width:1440px;margin:0 auto}
header{display:flex;align-items:center;justify-content:space-between;margin-bottom:20px;padding-bottom:16px;border-bottom:1px solid var(--border)}
.brand{display:flex;align-items:center;gap:14px}
.brand-icon{width:40px;height:40px;background:linear-gradient(135deg,var(--accent),#006ef5);border-radius:10px;display:flex;align-items:center;justify-content:center;font-size:20px}
.brand-name{font-size:17px;font-weight:800;letter-spacing:-.5px}
.brand-sub{font-size:10px;color:var(--muted);font-family:var(--mono);margin-top:2px;letter-spacing:.5px}
.badge{display:flex;align-items:center;gap:8px;padding:6px 16px;border-radius:20px;font-family:var(--mono);font-size:11px;font-weight:600;border:1px solid}
.badge.idle{color:var(--muted);border-color:var(--border);background:rgba(74,94,122,.08)}
.badge.running{color:var(--accent);border-color:var(--accent);background:rgba(0,212,255,.07)}
.badge.complete{color:var(--green);border-color:var(--green);background:rgba(0,230,118,.07)}
.badge.error{color:var(--red);border-color:var(--red);background:rgba(255,82,82,.07)}
.dot{width:8px;height:8px;border-radius:50%;background:currentColor;animation:pulse 1.4s ease-in-out infinite}
@keyframes pulse{0%,100%{opacity:1;transform:scale(1)}50%{opacity:.35;transform:scale(.75)}}
@keyframes spin{to{transform:rotate(360deg)}}
@keyframes shimmer{to{left:100%}}
.layout{display:grid;grid-template-columns:320px 1fr;grid-template-rows:auto auto auto;gap:14px}
.card{background:var(--surf);border:1px solid var(--border);border-radius:12px;padding:18px}
.card-label{font-size:9px;font-weight:700;letter-spacing:2px;text-transform:uppercase;color:var(--muted);margin-bottom:14px;display:flex;align-items:center;gap:8px}
.card-label::after{content:'';flex:1;height:1px;background:var(--border)}
.run-card{grid-column:1;grid-row:1/4}
.pwa-big{font-size:30px;font-weight:800;color:var(--accent);letter-spacing:-1px;margin-bottom:2px;min-height:38px}
.pwa-url{font-family:var(--mono);font-size:10px;color:var(--muted);margin-bottom:16px;word-break:break-all}
.sc-pill{display:inline-flex;align-items:center;background:rgba(0,212,255,.08);border:1px solid rgba(0,212,255,.25);color:var(--accent);padding:4px 12px;border-radius:6px;font-family:var(--mono);font-size:12px;font-weight:700;margin-bottom:18px}
.row{display:flex;justify-content:space-between;align-items:center;padding:7px 0;border-bottom:1px solid var(--border)}
.row:last-of-type{border-bottom:none}
.rlabel{color:var(--muted);font-family:var(--mono);font-size:10px}
.tag{padding:2px 8px;border-radius:4px;font-family:var(--mono);font-size:10px;font-weight:700}
.t-blue{background:rgba(0,212,255,.12);color:var(--accent)}
.t-green{background:rgba(0,230,118,.12);color:var(--green)}
.t-orange{background:rgba(255,171,64,.12);color:var(--orange)}
.t-purple{background:rgba(206,147,216,.12);color:var(--purple)}
.run-dots{display:flex;gap:6px;margin:14px 0 6px;flex-wrap:wrap}
.rd{width:30px;height:30px;border-radius:6px;border:1.5px solid var(--border);display:flex;align-items:center;justify-content:center;font-family:var(--mono);font-size:11px;color:var(--muted);transition:all .3s}
.rd.done{background:rgba(0,230,118,.12);border-color:var(--green);color:var(--green)}
.rd.active{background:rgba(0,212,255,.12);border-color:var(--accent);color:var(--accent);animation:pulse 1s infinite}
.rd.fail{background:rgba(255,82,82,.12);border-color:var(--red);color:var(--red)}
.step-box{margin-top:14px;padding:10px 12px;background:rgba(0,212,255,.05);border:1px solid rgba(0,212,255,.12);border-radius:8px;font-family:var(--mono);font-size:10px;color:var(--accent);min-height:36px;display:flex;align-items:center;gap:8px}
.spinner{width:11px;height:11px;border:2px solid rgba(0,212,255,.2);border-top-color:var(--accent);border-radius:50%;animation:spin .8s linear infinite;flex-shrink:0;display:none}
.prog-card{grid-column:2;grid-row:1}
.stats{display:grid;grid-template-columns:repeat(4,1fr);gap:10px;margin-bottom:18px}
.stat{background:rgba(255,255,255,.025);border:1px solid var(--border);border-radius:8px;padding:12px;text-align:center}
.stat-n{font-size:28px;font-weight:800;font-family:var(--mono);letter-spacing:-1px;line-height:1;margin-bottom:3px}
.stat-l{font-size:9px;color:var(--muted);text-transform:uppercase;letter-spacing:1.5px}
.bar-wrap{background:rgba(255,255,255,.04);border-radius:6px;height:7px;overflow:hidden;margin-bottom:7px}
.bar-fill{height:100%;border-radius:6px;background:linear-gradient(90deg,var(--accent),#006ef5);transition:width .6s cubic-bezier(.4,0,.2,1);position:relative;overflow:hidden}
.bar-fill::after{content:'';position:absolute;top:0;left:-100%;right:0;bottom:0;background:linear-gradient(90deg,transparent,rgba(255,255,255,.25),transparent);animation:shimmer 2s infinite}
.bar-info{display:flex;justify-content:space-between;font-family:var(--mono);font-size:10px;color:var(--muted)}
.eta-row{display:flex;justify-content:space-between;align-items:center;margin-top:12px;padding-top:12px;border-top:1px solid var(--border);font-family:var(--mono);font-size:10px;color:var(--muted)}
.eta-v{color:var(--text);font-weight:700}
.sc-map{display:grid;grid-template-columns:repeat(12,1fr);gap:3px;margin-top:14px}
.sc-cell{aspect-ratio:1;border-radius:4px;border:1px solid var(--border);display:flex;align-items:center;justify-content:center;font-family:var(--mono);font-size:7px;color:var(--muted);transition:all .3s;opacity:.4}
.sc-cell.done{background:rgba(0,230,118,.18);border-color:var(--green);color:var(--green);opacity:1}
.sc-cell.active{background:rgba(0,212,255,.18);border-color:var(--accent);color:var(--accent);opacity:1;animation:pulse 1s infinite}
.met-card{grid-column:2;grid-row:2}
.met-grid{display:grid;grid-template-columns:repeat(4,1fr);gap:8px}
.met-box{background:rgba(255,255,255,.025);border:1px solid var(--border);border-radius:8px;padding:11px;transition:border-color .3s}
.met-box:hover{border-color:rgba(0,212,255,.3)}
.met-cat{font-size:8px;font-weight:700;letter-spacing:1.5px;text-transform:uppercase;color:var(--muted);margin-bottom:3px}
.met-name{font-family:var(--mono);font-size:10px;color:var(--muted);margin-bottom:5px}
.met-val{font-size:17px;font-weight:800;font-family:var(--mono);letter-spacing:-.5px;color:var(--text);transition:color .4s}
.met-val.good{color:var(--green)}.met-val.warn{color:var(--orange)}.met-val.bad{color:var(--red)}.met-val.pending{color:var(--muted)}
.met-unit{font-size:9px;color:var(--muted);margin-top:2px;font-family:var(--mono)}
.log-card{grid-column:1/3;grid-row:3}
.log-box{height:220px;overflow-y:auto;font-family:var(--mono);font-size:11px;scrollbar-width:thin;scrollbar-color:var(--border) transparent}
.log-entry{display:grid;grid-template-columns:110px 60px 1fr;gap:10px;padding:3px 0;border-bottom:1px solid rgba(255,255,255,.025);line-height:1.5}
.lt{color:var(--muted)}.ltype{font-weight:700;font-size:9px;letter-spacing:.5px}
.ltype.info{color:var(--muted)}.ltype.success{color:var(--green)}.ltype.error{color:var(--red)}.ltype.warning{color:var(--orange)}.ltype.step{color:var(--accent)}
.lmsg{color:var(--text)}.lmsg.error{color:var(--red)}.lmsg.success{color:var(--green)}.lmsg.step{color:var(--accent)}
::-webkit-scrollbar{width:3px}::-webkit-scrollbar-thumb{background:var(--border);border-radius:2px}
</style>
</head>
<body>
<div class="wrap">
  <header>
    <div class="brand">
      <div class="brand-icon">💡</div>
      <div>
        <div class="brand-name">Lighthouse Research Collector</div>
        <div class="brand-sub">IS8101 — Automated Lighthouse Data Collection — Live Dashboard</div>
      </div>
    </div>
    <div class="badge idle" id="badge"><div class="dot"></div><span id="badgeText">Initialising...</span></div>
  </header>
  <div class="layout">
    <div class="card run-card">
      <div class="card-label">Current Run</div>
      <div class="pwa-big" id="pwaName">—</div>
      <div class="pwa-url" id="pwaUrl">waiting...</div>
      <div class="sc-pill" id="scPill">— / —</div>
      <div class="row"><span class="rlabel">Network</span><span id="rNet"><span class="tag t-blue">—</span></span></div>
      <div class="row"><span class="rlabel">CPU Throttle</span><span id="rCPU"><span class="tag t-orange">—</span></span></div>
      <div class="row"><span class="rlabel">Cache State</span><span id="rCache"><span class="tag t-purple">—</span></span></div>
      <div class="row"><span class="rlabel">Device</span><span id="rDevice"><span class="tag t-green">—</span></span></div>
      <div style="font-size:9px;color:var(--muted);font-family:var(--mono);margin-top:14px;margin-bottom:4px;letter-spacing:1px;text-transform:uppercase">Run Progress</div>
      <div class="run-dots" id="runDots"></div>
      <div class="step-box"><div class="spinner" id="spinner"></div><span id="stepText">Open dashboard — collection starts automatically</span></div>
    </div>

    <div class="card prog-card">
      <div class="card-label">Overall Progress</div>
      <div class="stats">
        <div class="stat"><div class="stat-n" id="sComp" style="color:var(--accent)">0</div><div class="stat-l">Completed</div></div>
        <div class="stat"><div class="stat-n" id="sOk" style="color:var(--green)">0</div><div class="stat-l">Successful</div></div>
        <div class="stat"><div class="stat-n" id="sFail" style="color:var(--red)">0</div><div class="stat-l">Failed</div></div>
        <div class="stat"><div class="stat-n" id="sTotal" style="color:var(--muted)">0</div><div class="stat-l">Total Runs</div></div>
      </div>
      <div class="bar-wrap"><div class="bar-fill" id="bar" style="width:0%"></div></div>
      <div class="bar-info"><span id="barLabel">0 / 0 runs</span><span id="barPct">0%</span></div>
      <div class="eta-row">
        <span>Elapsed</span><span class="eta-v" id="elapsed">00:00:00</span>
        <span>Remaining</span><span class="eta-v" id="eta">—</span>
        <span>Avg/Run</span><span class="eta-v" id="avgT">—</span>
      </div>
      <div style="font-size:9px;color:var(--muted);font-family:var(--mono);margin-top:14px;margin-bottom:6px;letter-spacing:1px;text-transform:uppercase">Scenario Map</div>
      <div class="sc-map" id="scMap"></div>
    </div>

    <div class="card met-card">
      <div class="card-label">Last Collected Metrics</div>
      <div class="met-grid">
        <div class="met-box"><div class="met-cat">Performance</div><div class="met-name">FCP</div><div class="met-val pending" id="mFCP">—</div><div class="met-unit">milliseconds</div></div>
        <div class="met-box"><div class="met-cat">Performance</div><div class="met-name">LCP</div><div class="met-val pending" id="mLCP">—</div><div class="met-unit">milliseconds</div></div>
        <div class="met-box"><div class="met-cat">Performance</div><div class="met-name">TTFB</div><div class="met-val pending" id="mTTFB">—</div><div class="met-unit">milliseconds</div></div>
        <div class="met-box"><div class="met-cat">Performance</div><div class="met-name">TBT</div><div class="met-val pending" id="mTBT">—</div><div class="met-unit">milliseconds</div></div>

        <div class="met-box"><div class="met-cat">Performance</div><div class="met-name">TTI</div><div class="met-val pending" id="mTTI">—</div><div class="met-unit">milliseconds</div></div>
        <div class="met-box"><div class="met-cat">Performance</div><div class="met-name">CLS</div><div class="met-val pending" id="mCLS">—</div><div class="met-unit">layout shift</div></div>
        <div class="met-box"><div class="met-cat">Performance</div><div class="met-name">Speed Index</div><div class="met-val pending" id="mSI">—</div><div class="met-unit">milliseconds</div></div>
        <div class="met-box"><div class="met-cat">Category</div><div class="met-name">Performance</div><div class="met-val pending" id="mPerf">—</div><div class="met-unit">score /100</div></div>

        <div class="met-box"><div class="met-cat">Category</div><div class="met-name">Accessibility</div><div class="met-val pending" id="mAcc">—</div><div class="met-unit">score /100</div></div>
        <div class="met-box"><div class="met-cat">Category</div><div class="met-name">Best Practices</div><div class="met-val pending" id="mBP">—</div><div class="met-unit">score /100</div></div>
        <div class="met-box"><div class="met-cat">Category</div><div class="met-name">SEO</div><div class="met-val pending" id="mSEO">—</div><div class="met-unit">score /100</div></div>
        <div class="met-box"><div class="met-cat">PWA</div><div class="met-name">Manifest</div><div class="met-val pending" id="mManifest" style="font-size:11px">—</div><div class="met-unit">installable manifest</div></div>

        <div class="met-box"><div class="met-cat">PWA</div><div class="met-name">Service Worker</div><div class="met-val pending" id="mSW" style="font-size:11px">—</div><div class="met-unit">service worker</div></div>
        <div class="met-box"><div class="met-cat">PWA</div><div class="met-name">Offline Start URL</div><div class="met-val pending" id="mOffline" style="font-size:11px">—</div><div class="met-unit">offline audit</div></div>
        <div class="met-box"><div class="met-cat">PWA</div><div class="met-name">PWA Score</div><div class="met-val pending" id="mPWA" style="font-size:11px">—</div><div class="met-unit">current lighthouse output</div></div>
        <div class="met-box"><div class="met-cat">Output</div><div class="met-name">Final URL</div><div class="met-val pending" id="mURL" style="font-size:11px">—</div><div class="met-unit">resolved url</div></div>
      </div>
    </div>

    <div class="card log-card">
      <div class="card-label">Activity Log</div>
      <div class="log-box" id="logBox">
        <div class="log-entry"><span class="lt">--:--:--</span><span class="ltype info">INFO</span><span class="lmsg">Dashboard ready — collection starts in 3 seconds...</span></div>
      </div>
    </div>
  </div>
</div>

<script>
const scMap = document.getElementById('scMap');
for (let i = 1; i <= 24; i++) {
  const c = document.createElement('div');
  c.className = 'sc-cell';
  c.id = 'sc' + i;
  c.textContent = 'S' + i;
  scMap.appendChild(c);
}

function ensureRunDots(totalRunsPerScenario) {
  const container = document.getElementById('runDots');
  if (container.children.length === totalRunsPerScenario) return;
  container.innerHTML = '';
  for (let i = 1; i <= totalRunsPerScenario; i++) {
    const d = document.createElement('div');
    d.className = 'rd';
    d.textContent = String(i);
    container.appendChild(d);
  }
}

function fmt(ms) {
  const s = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sc = s % 60;
  return [h, m, sc].map(v => String(v).padStart(2, '0')).join(':');
}

function setText(id, value) {
  const el = document.getElementById(id);
  if (el) el.textContent = value ?? '—';
}

function setHTML(id, value) {
  const el = document.getElementById(id);
  if (el) el.innerHTML = value;
}

function metricNumber(val) {
  if (val === null || val === undefined) return NaN;
  if (typeof val === 'number') return val;
  const cleaned = String(val).replace('%', '').trim();
  return parseFloat(cleaned);
}

function sm(id, val, fn) {
  const el = document.getElementById(id);
  if (!el) return;
  const n = metricNumber(val);
  el.textContent = (val === null || val === undefined || val === '') ? '—' : String(val);
  el.className = 'met-val ' + (isNaN(n) || !fn ? 'pending' : fn(n));
}

function smText(id, val, cls = 'pending') {
  const el = document.getElementById(id);
  if (!el) return;
  el.textContent = (val === null || val === undefined || val === '') ? '—' : String(val);
  el.className = 'met-val ' + cls;
}

const cFCP = v => v < 1800 ? 'good' : v < 3000 ? 'warn' : 'bad';
const cLCP = v => v < 2500 ? 'good' : v < 4000 ? 'warn' : 'bad';
const cTTFB = v => v < 800 ? 'good' : v < 1800 ? 'warn' : 'bad';
const cTBT = v => v < 200 ? 'good' : v < 600 ? 'warn' : 'bad';
const cCLS = v => v < 0.1 ? 'good' : v < 0.25 ? 'warn' : 'bad';
const cTTI = v => v < 3800 ? 'good' : v < 7300 ? 'warn' : 'bad';
const cSI = v => v < 3400 ? 'good' : v < 5800 ? 'warn' : 'bad';
const cScore = v => v >= 90 ? 'good' : v >= 50 ? 'warn' : 'bad';

function escapeHtml(str) {
  return String(str)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

async function poll() {
  try {
    const response = await fetch('/api/state?t=' + Date.now(), { cache: 'no-store' });
    const s = await response.json();

    ensureRunDots(Number(s.runsPerScenario || 0));

    const b = document.getElementById('badge');
    const bt = document.getElementById('badgeText');

    const badgeState =
      s.status === 'running' ? 'running' :
      s.status === 'complete' ? 'complete' :
      s.status === 'error' ? 'error' : 'idle';

    b.className = 'badge ' + badgeState;
    bt.textContent =
      s.status === 'running' ? 'Collecting...' :
      s.status === 'complete' ? 'Complete!' :
      s.status === 'error' ? 'Error' : 'Idle';

    setText('pwaName', s.currentPWA || '—');
    setText('pwaUrl', s.currentURL || '—');
    setText('scPill', s.currentScenario ? (s.currentScenario + ' — Run ' + s.currentRun + ' / ' + s.runsPerScenario) : '— / —');

    setHTML('rNet', '<span class="tag t-blue">' + escapeHtml(s.currentNetwork || '—') + '</span>');
    setHTML('rCPU', '<span class="tag t-orange">' + escapeHtml(s.currentCPU || '—') + '</span>');
    setHTML('rCache', '<span class="tag t-purple">' + escapeHtml(s.currentCache || '—') + '</span>');
    setHTML('rDevice', '<span class="tag t-green">' + escapeHtml(s.currentDevice || '—') + '</span>');

    const dots = document.getElementById('runDots').children;
    for (let i = 0; i < dots.length; i++) {
      dots[i].className = 'rd';
      if (i + 1 < s.currentRun) dots[i].classList.add('done');
      if (i + 1 === s.currentRun && s.status === 'running') dots[i].classList.add('active');
    }

    setText('stepText', s.currentStep || '—');
    document.getElementById('spinner').style.display = s.status === 'running' ? 'block' : 'none';

    setText('sComp', s.completedRuns ?? 0);
    setText('sOk', s.successfulRuns ?? 0);
    setText('sFail', s.failedRuns ?? 0);
    setText('sTotal', s.totalRuns ?? 0);

    const completed = Number(s.completedRuns || 0);
    const total = Number(s.totalRuns || 0);
    const pct = total > 0 ? Math.round((completed / total) * 100) : 0;

    document.getElementById('bar').style.width = pct + '%';
    setText('barLabel', completed + ' / ' + total + ' runs');
    setText('barPct', pct + '%');

    if (s.startTime) {
      const elapsed = Date.now() - new Date(s.startTime).getTime();
      setText('elapsed', fmt(elapsed));

      if (completed > 0) {
        const avg = elapsed / completed;
        const remaining = avg * (total - completed);
        setText('avgT', Math.round(avg / 1000) + 's');
        setText('eta', fmt(remaining));
      } else {
        setText('avgT', '—');
        setText('eta', '—');
      }
    } else {
      setText('elapsed', '00:00:00');
      setText('avgT', '—');
      setText('eta', '—');
    }

    if (s.scenarioProgress) {
      Object.entries(s.scenarioProgress).forEach(([id, p]) => {
        const num = id.replace('S', '');
        const cell = document.getElementById('sc' + num);
        if (!cell) return;
        if (p.done >= p.total) cell.className = 'sc-cell done';
        else if (id === s.currentScenario && s.status === 'running') cell.className = 'sc-cell active';
        else cell.className = 'sc-cell';
      });
    }

    const r = s.lastRecord;
    if (r) {
      sm('mFCP', r.FCP_ms, cFCP);
      sm('mLCP', r.LCP_ms, cLCP);
      sm('mTTFB', r.TTFB_ms, cTTFB);
      sm('mTBT', r.TBT_ms, cTBT);

      sm('mTTI', r.TTI_ms, cTTI);
      sm('mCLS', r.CLS, cCLS);
      sm('mSI', r.SpeedIndex, cSI);
      sm('mPerf', r.performanceScore, cScore);

      sm('mAcc', r.accessibilityScore, cScore);
      sm('mBP', r.bestPracticesScore, cScore);
      sm('mSEO', r.seoScore, cScore);

      smText('mManifest', r.installableManifest || 'N/A');
      smText('mSW', r.serviceWorker || 'N/A');
      smText('mOffline', r.offlineStartUrl || 'N/A');
      smText('mPWA', r.PWAScore || 'N/A');
      smText('mURL', r.finalUrl || 'N/A');
    }

    const logs = Array.isArray(s.logs) ? s.logs : [];
    document.getElementById('logBox').innerHTML = logs.map(e =>
      '<div class="log-entry">' +
        '<span class="lt">' + escapeHtml(e.time || '--') + '</span>' +
        '<span class="ltype ' + escapeHtml(e.type || 'info') + '">' + escapeHtml(String(e.type || 'info').toUpperCase()) + '</span>' +
        '<span class="lmsg ' + escapeHtml(e.type || 'info') + '">' + escapeHtml(e.message || '') + '</span>' +
      '</div>'
    ).join('');
  } catch (error) {
    // keep dashboard alive even if polling fails momentarily
  }
}

setInterval(poll, 800);
poll();
</script>
</body>
</html>`;

// Start dashboard HTTP server
function startDashboard() {
  const server = http.createServer((req, res) => {
    if (req.url.startsWith("/api/state")) {
      res.writeHead(200, {
        "Content-Type": "application/json; charset=utf-8",
        "Cache-Control": "no-cache, no-store, must-revalidate",
        Pragma: "no-cache",
        Expires: "0",
      });
      res.end(JSON.stringify(state));
      return;
    }

    res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
    res.end(HTML);
  });

  server.listen(CONFIG.output.uiPort, () => {
    console.log("\n" + "═".repeat(56));
    console.log("  Lighthouse Research Collector — Live Dashboard");
    console.log("═".repeat(56));
    console.log(`  Dashboard  →  http://localhost:${CONFIG.output.uiPort}`);
    console.log(`  Output     →  ${CONFIG.output.csvFile}`);
    console.log("═".repeat(56));
    console.log(
      `\n  Open http://localhost:${CONFIG.output.uiPort} in your browser.`,
    );
    console.log("  Collection starts in 3 seconds...\n");
  });

  server.on("error", (error) => {
    console.error(`Dashboard server error: ${error.message}`);
  });

  return server;
}

module.exports = { startDashboard };
