// Renders the demo (demo/index.html) in a headless browser and saves screenshots.
// Run: npm run preview   →   ./preview/*.png
const path = require('node:path');
const fs = require('node:fs');
const { chromium } = require('playwright');

const out = path.resolve(process.argv[2] || 'preview');
const demo = 'file://' + path.join(__dirname, '..', 'demo', 'index.html');

(async () => {
  fs.mkdirSync(out, { recursive: true });
  const browser = await chromium.launch();
  const errors = [];
  async function session(viewport, scale) {
    const page = await browser.newPage({ viewport, deviceScaleFactor: scale || 1 });
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('console', (m) => { if (m.type() === 'error' && !/fonts\.(googleapis|gstatic)/.test(m.text()) && !/ERR_/.test(m.text())) errors.push(m.text()); });
    await page.goto(demo);
    await page.click('[data-email="admin@church.test"]');
    await page.waitForSelector('#loginCode', { timeout: 10000 });
    await page.click('#demoToast button');
    await page.waitForSelector('body:not(.signed-out) .stat', { timeout: 10000 });
    await page.waitForTimeout(300);
    return page;
  }
  const shot = async (page, name) => { await page.waitForTimeout(450); await page.screenshot({ path: path.join(out, name + '.png'), fullPage: false }); };
  const go = async (page, view) => { await page.click('#nav [data-go="' + view + '"]'); await page.waitForSelector('#content .spinner', { state: 'detached' }); };

  const page = await session({ width: 1440, height: 900 });
  await shot(page, '01-home');
  await go(page, 'tasks'); await shot(page, '02-my-tasks');
  await go(page, 'projects'); await shot(page, '03-projects');
  await page.click('#sideProjects [data-project]');
  await page.waitForSelector('.proj-head'); await shot(page, '04-project-list');
  await page.click('.tabs2 button:nth-child(2)'); await page.waitForSelector('.board'); await shot(page, '05-project-board');
  await page.click('.tabs2 button:nth-child(1)'); await page.waitForSelector('.group-head');
  await page.click('.task[data-task] .t-title');
  await page.waitForSelector('.drawer .title-input'); await shot(page, '06-task-drawer');
  await page.click('.drawer-top .icon-btn[aria-label="Close"]');
  await go(page, 'team'); await shot(page, '07-team');
  await go(page, 'calendar'); await shot(page, '08-calendar');
  await page.click('#addTaskBtn');
  await page.fill('.modal input[type=text]', 'Order lilies fri p1 @kara #easter');
  await page.waitForTimeout(200); await shot(page, '09-new-task');
  await page.keyboard.press('Escape');
  await go(page, 'admin'); await shot(page, '10-admin');
  await go(page, 'overview'); await page.waitForSelector('.weeks'); await shot(page, '14-overview');
  await page.screenshot({ path: path.join(out, '14b-overview-full.png'), fullPage: true });
  await go(page, 'projects'); await page.click('.seg button:has-text("Templates")'); await shot(page, '15-templates');
  await page.click('.proj-card:has-text("Easter (template)")'); await page.waitForSelector('.tpl-banner'); await shot(page, '16-template-page');
  await page.click('.tpl-banner .btn'); await page.fill('.modal input[type=date]', '2027-03-28'); await shot(page, '17-use-template');
  await page.click('.modal button[type=submit]'); await page.waitForSelector('.proj-head:has-text("Easter 2027")'); await page.waitForSelector('.tpl-banner', { state: 'detached' });
  await shot(page, '18-started-from-template');
  await page.click('#newProjectSide'); await page.waitForSelector('.tpl-pick'); await shot(page, '19-new-project-templates');
  await page.keyboard.press('Escape');

  const phone = await session({ width: 390, height: 844 }, 2);
  await shot(phone, '11-phone-home');
  await phone.click('#menuBtn'); await shot(phone, '12-phone-menu');
  await phone.click('#nav [data-go="tasks"]'); await phone.waitForSelector('.group-head');
  await phone.click('.task[data-task] .t-title'); await phone.waitForSelector('.drawer .title-input'); await shot(phone, '13-phone-task');
  await phone.keyboard.press('Escape');
  await phone.click('#menuBtn'); await phone.click('#nav [data-go="overview"]'); await phone.waitForSelector('.weeks'); await shot(phone, '20-phone-overview');

  await browser.close();
  if (errors.length) { console.error('Page errors:\n' + errors.join('\n')); process.exit(1); }
  console.log('Screenshots in ' + out);
})().catch((e) => { console.error(e); process.exit(1); });
