// The 3 files in dist/ are what gets pasted into Apps Script, so test them directly.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { build } = require('../scripts/bundle');

const dist = path.join(__dirname, '..', 'dist');

test('dist/ is up to date with src/ (run `npm run bundle` after editing)', () => {
  const fresh = build();
  for (const name of Object.keys(fresh)) {
    assert.equal(fs.readFileSync(path.join(dist, name), 'utf8'), fresh[name], 'dist/' + name + ' is stale');
  }
  assert.deepEqual(fs.readdirSync(dist).sort(), ['Code.gs', 'Index.html', 'appsscript.json']);
});

test('the bundled page has everything inlined', () => {
  const html = fs.readFileSync(path.join(dist, 'Index.html'), 'utf8');
  assert.ok(!/include\(/.test(html));
  for (const [, code] of html.matchAll(/<script>([\s\S]*?)<\/script>/g)) new vm.Script(code.replace(/<\?.*?\?>/g, '0')); // parses
  JSON.parse(fs.readFileSync(path.join(dist, 'appsscript.json'), 'utf8'));
});
