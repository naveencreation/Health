#!/usr/bin/env node
/**
 * Automated Headless Chrome CDP visual + interactive verification for the file:// prototype.
 * Tests 390x844 (primary), 360x780, 428x926, and 1280x900 (desktop frame + debug panel),
 * exercises interactive flows, checks 0 console/runtime errors & 0 horizontal overflow,
 * and saves screenshots to docs/training/prototype/screenshots/.
 */
const fs = require('fs');
const path = require('path');
const os = require('os');
const { spawn } = require('child_process');

const PROTO_DIR = path.resolve(__dirname, '..');
const SHOTS_DIR = path.join(PROTO_DIR, 'screenshots');
fs.mkdirSync(SHOTS_DIR, { recursive: true });
for (const oldFile of fs.readdirSync(SHOTS_DIR)) {
  if (oldFile.endsWith('.png')) fs.unlinkSync(path.join(SHOTS_DIR, oldFile));
}

const INDEX_URL = 'file:///' + path.join(PROTO_DIR, 'index.html').replace(/\\/g, '/');
const CHROME_CANDIDATES = [
  'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
];
const BROWSER_BIN = CHROME_CANDIDATES.find(p => fs.existsSync(p));
if (!BROWSER_BIN) {
  console.error('No Chrome or Edge executable found.');
  process.exit(1);
}

const PORT = 9231;
const USER_DATA = fs.mkdtempSync(path.join(os.tmpdir(), 'calorify-cdp-'));

function sleep(ms) { return new Promise(r => setTimeout(r, ms)); }

class CDPClient {
  constructor(wsUrl) {
    this.ws = new WebSocket(wsUrl);
    this.id = 0;
    this.pending = new Map();
    this.events = [];
    this.ws.addEventListener('message', ev => {
      const msg = JSON.parse(ev.data);
      if (msg.id && this.pending.has(msg.id)) {
        const { resolve, reject } = this.pending.get(msg.id);
        this.pending.delete(msg.id);
        if (msg.error) reject(new Error(msg.error.message));
        else resolve(msg.result);
      } else if (msg.method) {
        this.events.push(msg);
      }
    });
  }
  async open() {
    if (this.ws.readyState === 1) return;
    await new Promise((resolve, reject) => {
      this.ws.addEventListener('open', resolve, { once: true });
      this.ws.addEventListener('error', reject, { once: true });
    });
  }
  send(method, params = {}) {
    const id = ++this.id;
    return new Promise((resolve, reject) => {
      this.pending.set(id, { resolve, reject });
      this.ws.send(JSON.stringify({ id, method, params }));
    });
  }
  async evalExpr(expr) {
    const res = await this.send('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true });
    if (res.exceptionDetails) {
      throw new Error('Eval exception: ' + JSON.stringify(res.exceptionDetails));
    }
    return res.result ? res.result.value : undefined;
  }
  close() { try { this.ws.close(); } catch {} }
}

async function run() {
  const proc = spawn(BROWSER_BIN, [
    '--headless=new',
    `--remote-debugging-port=${PORT}`,
    `--user-data-dir=${USER_DATA}`,
    '--no-first-run',
    '--no-default-browser-check',
    '--disable-gpu',
    '--allow-file-access-from-files',
    'about:blank',
  ], { stdio: 'ignore' });

  let client = null;
  try {
    let target = null;
    for (let i = 0; i < 40; i++) {
      try {
        const res = await fetch(`http://127.0.0.1:${PORT}/json/list`);
        const list = await res.json();
        target = list.find(t => t.type === 'page');
        if (target) break;
      } catch {}
      await sleep(150);
    }
    if (!target) throw new Error('Timed out waiting for CDP target');

    client = new CDPClient(target.webSocketDebuggerUrl);
    await client.open();
    await client.send('Page.enable');
    await client.send('Runtime.enable');

    async function setViewport(width, height) {
      await client.send('Emulation.setDeviceMetricsOverride', {
        width, height, deviceScaleFactor: 2, mobile: width < 600,
      });
      await sleep(120);
    }

    async function shot(name) {
      await sleep(180);
      const { data } = await client.send('Page.captureScreenshot', { format: 'png' });
      const outPath = path.join(SHOTS_DIR, `${name}.png`);
      fs.writeFileSync(outPath, Buffer.from(data, 'base64'));
      const overflow = await client.evalExpr(`document.documentElement.scrollWidth > window.innerWidth`);
      if (overflow) console.warn(`WARN horizontal overflow on ${name}`);
      return outPath;
    }

    // 1. Desktop 1280x900 showing 390x844 phone frame + debug panel
    await setViewport(1280, 900);
    await client.send('Page.navigate', { url: INDEX_URL });
    await sleep(600);
    await client.evalExpr(`localStorage.removeItem('nomzoTrainingProto'); P.store.reset();`);
    await sleep(250);
    const fontsReady = await client.evalExpr(`document.fonts.ready.then(() => document.fonts.check('16px Urbanist'))`);
    console.log('Urbanist font loaded:', fontsReady);
    await shot('00-desktop-frame-and-debug');

    // Switch to primary mobile viewport 390x844
    await setViewport(390, 844);

    // 2. Today Dashboard (Option B: preserved 4 tabs + central Scan FAB + Gym & Training card)
    await shot('01-today-option-b');
    const navLabels = await client.evalExpr(`Array.from(document.querySelectorAll('.bottom-nav .nav-tab span')).map(el => el.textContent).join(',')`);
    console.log('BottomNav tabs (Option B):', navLabels);
    if (navLabels !== 'Today,Nomzo,Insights,Profile') throw new Error('Unexpected BottomNav tabs: ' + navLabels);

    // 3. Open Training Hub from Today card -> Slide-in with internal nav
    await client.evalExpr(`document.querySelector('[data-action="nav:openTrainHub"]').click()`);
    await shot('02-train-dashboard');

    // 4. Switch internal Training section -> check Back returns to Dashboard -> Today
    await client.evalExpr(`document.querySelector('.train-nav-pill[data-screen="train.library"]').click()`);
    await shot('03-train-internal-library');
    await client.evalExpr(`if(!P.router.back() || P.router.current().id !== 'train') throw new Error('Back from pillar did not return to train');`);
    await client.evalExpr(`if(!P.router.back() || P.router.current().id !== 'today') throw new Error('Back from train did not return to today');`);

    // 5. Start Sheet
    await client.evalExpr(`P.router.jumpTo('train'); P.router.sheet('train.start');`);
    await shot('04-start-sheet');
    await client.evalExpr(`P.router.closeSheet()`);

    // 6. Exercise Library & search
    await client.evalExpr(`P.router.jumpTo('train.library')`);
    await shot('05-exercise-library');
    await client.evalExpr(`(function(){ const inp = document.getElementById('lib-search-input'); inp.value = 'inc db'; inp.dispatchEvent(new Event('input')); })()`);
    await sleep(100);
    const searchFound = await client.evalExpr(`document.body.innerText.includes('Incline Dumbbell Press')`);
    console.log('Search "inc db" found Incline Dumbbell Press:', searchFound);
    await client.evalExpr(`P.screens['train.library']._state.query = ''; P.router.render();`);

    // 7. Exercise Detail (Overview & Records)
    await client.evalExpr(`P.router.jumpTo('train.exercise', { id: 'bench-press' })`);
    await shot('06-exercise-detail');
    await client.evalExpr(`P.screens['train.exercise'].setTab('records'); P.router.render();`);
    await shot('07-exercise-detail-records');
    await client.evalExpr(`P.screens['train.exercise'].setTab('overview');`);

    // 8. Body Map (Front + Back/Female check)
    await client.evalExpr(`P.router.jumpTo('train.bodymap', { mode: 'pick' })`);
    await shot('08-bodymap-male-front');
    await client.evalExpr(`P.screens['train.bodymap']._state.side = 'back'; P.store.set(s => s.settings.bodySex = 'female');`);
    await shot('09-bodymap-female-back');
    await client.evalExpr(`P.screens['train.bodymap']._state.side = 'front'; P.store.set(s => s.settings.bodySex = 'male');`);

    // 9. Live Workout -> Keypad -> Complete Set -> Rest Dock -> Minimise Pill across tabs -> Scan FAB -> Resume -> Finish (C2)
    await client.evalExpr(`P.domain.startWorkoutFromRoutine('rout_push'); P.router.openLive();`);
    await shot('10-live-workout');

    await client.evalExpr(`document.querySelector('[data-action="live:keypad"][data-field="weightKg"]').click()`);
    await shot('11-numeric-keypad');
    await client.evalExpr(`document.querySelector('[data-action="kp:step"][data-delta="2.5"]').click()`);
    await client.evalExpr(`document.querySelector('[data-action="kp:done"]').click()`);
    const sheetClosed = await client.evalExpr(`!document.querySelector('.sheet-backdrop')`);
    console.log('Keypad Done closed sheet:', sheetClosed);

    await client.evalExpr(`document.querySelector('[data-action="live:toggleSet"]').click()`);
    await shot('12-live-rest-dock');

    // Back button minimises Live Workout -> Pill survives tab switches (Today -> Nomzo -> Profile)
    await client.evalExpr(`if(!P.router.back()) throw new Error('Back did not minimise live session');`);
    await shot('13-today-active-pill');
    await client.evalExpr(`P.router.tab('nomzo');`);
    const pillOnNomzo = await client.evalExpr(`!!document.querySelector('.active-pill')`);
    console.log('Active pill persisted on Nomzo tab:', pillOnNomzo);
    await client.evalExpr(`P.router.tab('today'); document.querySelector('[data-action="nav:scan"]').click();`);
    await shot('14-scan-meal-sheet');
    await client.evalExpr(`P.router.closeSheet()`);

    // Resume & Finish workout -> Completion screen + C2 Kcal Explainer sheet
    await client.evalExpr(`P.router.openLive();`);
    await sleep(100);
    await client.evalExpr(`document.querySelector('[data-action="live:finish"]').click()`);
    await sleep(100);
    await client.evalExpr(`document.querySelector('[data-action="dialog:btn"][data-idx="0"]').click()`);
    await shot('15-workout-complete-c2');
    await client.evalExpr(`document.querySelector('[data-action="complete:kcalInfo"]').click()`);
    await shot('16-kcal-explainer-c2');
    await client.evalExpr(`P.router.closeSheet()`);

    // 10. Routines, Routine Edit, Programs
    await client.evalExpr(`P.router.jumpTo('train.routines')`);
    await shot('17-routines');
    await client.evalExpr(`P.screens['train.routines'].setTab('programs'); P.router.render();`);
    await shot('18-programs');
    await client.evalExpr(`P.router.jumpTo('train.routineEdit', { id: 'rout_push', initId: 'rout_push' })`);
    await shot('19-routine-editor');

    // 11. History & Session Detail
    await client.evalExpr(`P.router.jumpTo('train.history')`);
    await shot('20-history');
    await client.evalExpr(`P.router.jumpTo('train.session')`);
    await shot('21-session-detail');

    // 12. Progress & Muscle Heatmap
    await client.evalExpr(`P.router.jumpTo('train.progress')`);
    await shot('22-strength-progress');
    await client.evalExpr(`P.router.jumpTo('train.muscles')`);
    await shot('23-muscle-heatmap');

    // 13. Tools, Settings (C2 toggle), Licences
    await client.evalExpr(`P.router.jumpTo('train.tools', { tool: 'plates' })`);
    await shot('24-tools-plates');
    await client.evalExpr(`P.router.jumpTo('train.settings')`);
    await shot('25-training-settings-c2');
    await client.evalExpr(`P.router.jumpTo('train.licences')`);
    await shot('26-art-licences');

    // 14. Existing integrations: Nomzo, Insights, Today post-workout C2 state
    await client.evalExpr(`P.router.jumpTo('nomzo')`);
    await shot('27-nomzo-workout-card');
    await client.evalExpr(`P.router.jumpTo('insights')`);
    await shot('28-insights-training-c2');
    await client.evalExpr(`P.router.jumpTo('today')`);
    await shot('29-today-post-workout-c2');

    // 15. Responsive checks at 360x780 and 428x926
    await setViewport(360, 780);
    await client.evalExpr(`P.store.reset(); P.domain.startWorkoutFromRoutine('rout_push'); P.router.openLive();`);
    await shot('30-small-360x780-live');
    await setViewport(428, 926);
    await client.evalExpr(`P.router.minimiseLive(); P.router.jumpTo('train');`);
    await shot('31-large-428x926-train');

    // 15. Check console errors & exceptions
    const errors = client.events.filter(e =>
      e.method === 'Runtime.exceptionThrown' ||
      (e.method === 'Runtime.consoleAPICalled' && e.params && e.params.type === 'error')
    );
    console.log('Browser console/runtime errors:', errors.length);
    if (errors.length) {
      console.error(JSON.stringify(errors, null, 2));
      process.exitCode = 1;
    }
  } finally {
    if (client) client.close();
    try { proc.kill(); } catch {}
    try { fs.rmSync(USER_DATA, { recursive: true, force: true }); } catch {}
  }
}

run().catch(err => {
  console.error(err);
  process.exit(1);
});
