// Builds demo/index.html: the real app (dist/) running entirely in the browser
// with sample data, for trying it out before deploying.
// Run: npm run demo
const fs = require('node:fs');
const path = require('node:path');
const { createContext } = require('../tests/gas-mock');

const root = path.join(__dirname, '..');
const read = (p) => fs.readFileSync(path.join(root, p), 'utf8');

// Render the page template the way Apps Script would.
const g = createContext({ userEmail: 'admin@church.test', now: new Date(), owner: 'admin@church.test' });
g.setup();
const scope = { brand: g.brandOf_(g.readSettings_()), quickAddSource: () => g.quickAddSource() };
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const page = read('dist/Index.html').replace(/<\?(!?)=\s*([\s\S]*?)\s*;?\s*\?>/g, (_, raw, expr) => {
  const v = Function(...Object.keys(scope), 'return (' + expr + ');')(...Object.values(scope));
  return raw ? String(v) : esc(v);
});
const head = /<head>([\s\S]*?)<\/head>/.exec(page)[1].replace(/<base[^>]*>/, '');
const body = /<body[^>]*>([\s\S]*)<\/body>/.exec(page)[1];

const json = (v) => JSON.stringify(v).replace(/</g, '\\u003c');

const demoBar = `
<div class="demo-bar" id="demoBar">
  <div><b>Demo mode.</b> Sample church data; nothing is saved or emailed, and reloading starts over. See it as:</div>
  <div class="demo-people">
    <button type="button" data-email="admin@church.test">Michael · admin</button>
    <button type="button" data-email="kara@church.test">Kara · Kids</button>
    <button type="button" data-email="dan@church.test">Dan · Operations</button>
    <button type="button" data-email="sarah@church.test">Sarah · Pastoral</button>
  </div>
</div>
<div class="demo-toast" id="demoToast" hidden></div>
<style>
  .demo-bar { background: #0b1219; color: #fff; font: 13px/1.4 -apple-system, "Segoe UI", Helvetica, Arial, sans-serif; display: flex; flex-wrap: wrap; gap: 8px 12px; align-items: center; padding: 8px 16px; position: relative; z-index: 1; }
  .demo-people { display: flex; flex-wrap: wrap; gap: 6px; }
  .demo-people button { background: #243240; color: #fff; border: 1px solid #3d4d5c; border-radius: 14px; padding: 4px 10px; font: 600 12px -apple-system, "Segoe UI", Helvetica, Arial, sans-serif; cursor: pointer; }
  .demo-people button.on { background: #00b5e2; border-color: #00b5e2; }
  .demo-toast { position: fixed; left: 50%; transform: translateX(-50%); top: 52px; z-index: 200; background: #0b1219; color: #fff; padding: 12px 16px; border-radius: 10px; font: 14px -apple-system, "Segoe UI", Helvetica, Arial, sans-serif; box-shadow: 0 6px 24px rgba(0,0,0,.25); max-width: calc(100% - 32px); }
  .demo-toast button { margin-left: 10px; background: #00b5e2; color: #fff; border: 0; border-radius: 6px; padding: 6px 10px; font-weight: 600; cursor: pointer; }
  .side { height: calc(100vh - 41px); }
</style>`;

const demoGlue = `
<script>
  window.DEMO_SERVER_CODE = ${json(read('dist/Code.gs'))};
  window.__seedDemo = function (g) {
    var module = {};
    ${read('tests/fixtures/seed.js')}
    module.exports(g);
  };
  window.__demoShowCode = function (email, code, text) {
    var t = document.getElementById('demoToast');
    // A name chip (or opening the demo) signs straight in: no code to copy.
    if (code && window.__demoAuto === email) {
      window.__demoAuto = '';
      setTimeout(function () { var c = document.getElementById('loginCode'); if (c) { c.value = code; c.form.requestSubmit(); } }, 0);
      return;
    }
    while (t.firstChild) t.removeChild(t.firstChild);
    t.appendChild(document.createTextNode(text || (code ? 'Demo inbox for ' + email + ': code ' + code : 'No code sent: ' + email + ' is not on the People list.')));
    if (code) {
      var b = document.createElement('button'); b.type = 'button'; b.textContent = 'Fill it in';
      b.onclick = function () { var c = document.getElementById('loginCode'); if (c) { c.value = code; c.form.requestSubmit(); } t.hidden = true; };
      t.appendChild(b);
    }
    t.hidden = false;
    clearTimeout(window.__demoT); window.__demoT = setTimeout(function () { t.hidden = true; }, 15000);
  };
  document.addEventListener('click', function (e) {
    var chip = e.target.closest('[data-email]');
    if (chip) {
      window.__demoAuto = chip.dataset.email;
      Array.prototype.forEach.call(document.querySelectorAll('[data-email]'), function (x) { x.classList.toggle('on', x === chip); });
      try { localStorage.removeItem('staffTasksToken'); } catch (err) {}
      var out = document.getElementById('signOut');
      if (!document.body.classList.contains('signed-out') && out) out.click();
      setTimeout(function () {
        var again = Array.prototype.find.call(document.querySelectorAll('#login button.link'), function (x) { return !x.hidden; });
        if (again) again.click();
        var input = document.getElementById('loginEmail');
        if (!input) return;
        input.value = chip.dataset.email;
        input.form.requestSubmit();
      }, 200);
      return;
    }
    var a = e.target.closest('a[href*="drive.google.com"], a[href*="docs.google.com"], a[href*="canva.com"]');
    if (a) { e.preventDefault(); window.__demoShowCode('', '', 'In the real app this opens the file or folder in Google Drive.'); }
  }, true);
  // Open the demo already signed in as the admin.
  window.addEventListener('load', function () {
    var tries = 0;
    (function wait() {
      if (!document.body.classList.contains('signed-out')) return;
      if (document.getElementById('loginEmail')) { document.querySelector('[data-email]').click(); return; }
      if (++tries < 50) setTimeout(wait, 100);
    })();
  });
</script>
<script>${read('scripts/calendar-fake.js')}</script>
<script>${read('scripts/demo-runtime.js').replace(/<\/script/gi, '<\\/script')}</script>`;

const out = `<!DOCTYPE html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Staff Tasks demo</title>
<meta name="claude:search" content="A working demo of a staff task and project manager with sample data. Sign in as different staff members, add tasks with shortcuts like 'fri p1 @kara', open projects as a list or drag-and-drop board, add subtasks, comments and files, and see team workload and a calendar. Similar to Asana, Monday or Todoist.">
${head}
</head><body class="signed-out">
${demoBar}
${demoGlue}
${body}
</body></html>`;

fs.mkdirSync(path.join(root, 'demo'), { recursive: true });
fs.writeFileSync(path.join(root, 'demo', 'index.html'), out);
console.log('Wrote demo/index.html (' + Math.round(out.length / 1024) + ' KB)');
