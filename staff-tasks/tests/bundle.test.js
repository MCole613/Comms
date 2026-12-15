// The 3 files in dist/ are what gets pasted into Apps Script, so test them directly.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { createContext } = require('./gas-mock');
const { build } = require('../scripts/bundle');

const dist = path.join(__dirname, '..', 'dist');

test('dist/ is up to date with src/ (run `npm run bundle` after editing)', () => {
  const fresh = build();
  for (const name of Object.keys(fresh)) {
    assert.equal(fs.readFileSync(path.join(dist, name), 'utf8'), fresh[name], 'dist/' + name + ' is stale');
  }
  assert.deepEqual(fs.readdirSync(dist).sort(), ['Code.gs', 'Index.html', 'appsscript.json']);
});

test('the bundled page has everything inlined and its script parses', () => {
  const html = fs.readFileSync(path.join(dist, 'Index.html'), 'utf8');
  assert.ok(!/include\(/.test(html));
  assert.match(html, /<style>[\s\S]*\.drawer/);
  assert.match(html, /<\?!= quickAddSource\(\) \?>/);
  const scripts = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m => m[1]).filter(s => !/<\?/.test(s));
  assert.ok(scripts.length >= 1);
  scripts.forEach(s => new vm.Script(s));
  JSON.parse(fs.readFileSync(path.join(dist, 'appsscript.json'), 'utf8'));
});

test('the bundled Code.gs runs on its own', () => {
  const ADMIN = 'admin@church.test', KARA = 'kara@church.test';
  const g = createContext({ userEmail: ADMIN, now: new Date(2026, 11, 15, 9), owner: ADMIN, sources: [path.join(dist, 'Code.gs')] });
  g.setup();
  g.__setUser(KARA);
  g.__api('apiSetMyProfile', 'Kara Smith', 'Kids');
  const t = g.__api('apiQuickAdd', 'Plan the kids Christmas party fri @kara', {});
  assert.equal(t.dueDate, '2026-12-18');
  g.__api('apiSetDone', t.taskId, true);
  assert.equal(g.__table('Tasks')[0].status, 'Done');
  assert.equal(typeof g.doGet, 'function');
  assert.equal(typeof g.sendDailyEmail, 'function');
  assert.match(g.quickAddSource(), /^function parseQuickAdd/);
});
