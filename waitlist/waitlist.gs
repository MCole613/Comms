/**
 * Tended waitlist: receives sign-ups from the landing page and saves them to this Google Sheet.
 * Setup steps are in waitlist/README.md.
 */

// Optional: an address to email each time someone joins. Leave '' for no emails.
const NOTIFY_EMAIL = '';
const SHEET_NAME = 'Waitlist';
const FIELDS = ['name', 'email', 'church', 'role', 'size', 'pain', 'source'];

function doPost(e) {
  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    const p = (e && e.parameter) || {};
    if (p.website) return json({ ok: true }); // honeypot: bots fill this, people don't

    const email = clean(p.email).toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return json({ ok: false, error: 'invalid email' });

    const sheet = getSheet();
    const existing = sheet.getLastRow() > 1
      ? sheet.getRange(2, 3, sheet.getLastRow() - 1, 1).getValues().flat().map(String)
      : [];
    if (existing.includes(email)) return json({ ok: true, duplicate: true });

    const row = FIELDS.map(f => (f === 'email' ? email : clean(p[f])));
    sheet.appendRow([new Date()].concat(row));

    if (NOTIFY_EMAIL) {
      MailApp.sendEmail(NOTIFY_EMAIL, 'New Tended waitlist sign-up: ' + row[2],
        FIELDS.map((f, i) => f + ': ' + row[i]).join('\n'));
    }
    return json({ ok: true });
  } finally {
    lock.releaseLock();
  }
}

function doGet() {
  return json({ ok: true, service: 'Tended waitlist' });
}

function getSheet() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sheet = ss.getSheetByName(SHEET_NAME);
  if (!sheet) {
    sheet = ss.insertSheet(SHEET_NAME);
    sheet.appendRow(['Joined', 'Name', 'Email', 'Church', 'Role', 'Attendance', 'Biggest time drain', 'Source']);
    sheet.setFrozenRows(1);
  }
  return sheet;
}

// Strips leading = + - @ so a sign-up can't inject a spreadsheet formula.
function clean(v) {
  return String(v || '').trim().slice(0, 1000).replace(/^[=+\-@]+/, '');
}

function json(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}
