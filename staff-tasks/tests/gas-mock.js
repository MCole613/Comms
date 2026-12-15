// In-memory stand-ins for the Apps Script services the app uses, so the
// server code runs end-to-end in Node.
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

function pad(n) { return String(n).padStart(2, '0'); }

function makeSheet(name) {
  const data = [];
  const sh = {
    name, data,
    getName: () => name,
    getLastRow: () => data.length,
    getLastColumn: () => Math.max(0, ...data.map(r => r.length)),
    getDataRange: () => ({ getValues: () => data.map(r => r.map(v => (v === undefined ? '' : v))) }),
    getRange(row, col, nr = 1, nc = 1) {
      const range = {
        setValues(vals) {
          for (let i = 0; i < nr; i++) {
            while (data.length < row + i) data.push([]);
            for (let j = 0; j < nc; j++) data[row - 1 + i][col - 1 + j] = vals[i][j];
          }
          return range;
        },
        setValue(v) { return range.setValues([[v]]); },
        getValues() { return Array.from({ length: nr }, (_, i) => Array.from({ length: nc }, (_, j) => (data[row - 1 + i] || [])[col - 1 + j] ?? '')); },
        setNumberFormat: () => range, setFontWeight: () => range
      };
      return range;
    },
    appendRow(r) { data.push(r.slice()); },
    deleteRow(n) { data.splice(n - 1, 1); },
    setFrozenRows() {},
    protect: () => ({ setDescription() { return this; }, getEditors: () => [], removeEditor() {}, canDomainEdit: () => false, setDomainEdit() {} })
  };
  return sh;
}

function makeSpreadsheet(id, title) {
  const sheets = {};
  const order = [];
  const ss = {
    id, title, sheets,
    getId: () => id, getUrl: () => 'https://docs.google.com/spreadsheets/d/' + id,
    getSheetByName: (n) => sheets[n] || null,
    insertSheet: (n) => { sheets[n] = makeSheet(n); order.push(n); return sheets[n]; },
    getSheets: () => order.map(n => sheets[n]),
    deleteSheet: (s) => { delete sheets[s.name]; order.splice(order.indexOf(s.name), 1); }
  };
  ss.insertSheet('Sheet1');
  return ss;
}

function makeDrive() {
  const folders = {};
  const files = {};
  let n = 0;
  function file(name, mimeType, bytes) {
    const id = 'file' + String(++n).padStart(20, '0');
    const f = {
      id, name, mimeType, bytes, editors: [], parent: null,
      getId: () => id, getName: () => name, getMimeType: () => mimeType,
      getUrl: () => 'https://drive.google.com/file/d/' + id + '/view',
      addEditor: (e) => { f.editors.push(e); return f; },
      moveTo: (folder) => { f.parent = folder; folder.files.push(f); return f; }
    };
    files[id] = f;
    return f;
  }
  function folder(name) {
    const id = 'fold' + String(++n).padStart(10, '0');
    const f = {
      id, name, files: [], children: [], editors: [],
      getId: () => id, getUrl: () => 'https://drive.google.com/drive/folders/' + id,
      createFolder: (nm) => { const c = folder(nm); f.children.push(c); return c; },
      getFoldersByName: (nm) => { const list = f.children.filter(c => c.name === nm); let i = 0; return { hasNext: () => i < list.length, next: () => list[i++] }; },
      createFile: (blob) => { const x = file(blob.name, blob.mimeType, blob.bytes); x.parent = f; f.files.push(x); return x; },
      getEditors: () => f.editors.map(e => ({ getEmail: () => e })),
      setSharing() {}, addEditor: (e) => { f.editors.push(e); return f; }
    };
    folders[id] = f;
    return f;
  }
  const root = folder('My Drive');
  return {
    folders, files, folder, file, root,
    api: {
      getFolderById: (id) => { if (!folders[id]) throw new Error('No folder ' + id); return folders[id]; },
      getFileById: (id) => { if (!files[id]) throw new Error('No file ' + id); return files[id]; },
      getRootFolder: () => root,
      Access: { DOMAIN_WITH_LINK: 'DOMAIN_WITH_LINK' }, Permission: { VIEW: 'VIEW' }
    }
  };
}

const { makeCalendarApp } = require('../scripts/calendar-fake.js');

function createContext({ userEmail, now, owner = 'admin@example.org', sources }) {
  const drive = makeDrive();
  const calendar = makeCalendarApp();
  const mail = [];
  const props = {};
  const spreadsheets = {};
  const cache = {};
  const tokens = {};
  const triggers = [];
  let ssN = 0;
  let currentUser = userEmail;
  let clock = now;

  const RealDate = Date;
  class FakeDate extends RealDate {
    constructor(...a) { if (a.length === 0) super(clock.getTime()); else super(...a); }
    static now() { return clock.getTime(); }
  }

  const ctx = {
    console: { log() {}, warn() {}, error: console.error },
    Date: FakeDate,
    SpreadsheetApp: {
      create: (title) => {
        ssN++;
        const id = drive.file(title, 'application/vnd.google-apps.spreadsheet').id;
        spreadsheets[id] = makeSpreadsheet(id, title);
        return spreadsheets[id];
      },
      openById: (id) => { if (!spreadsheets[id]) throw new Error('No spreadsheet ' + id); return spreadsheets[id]; }
    },
    PropertiesService: { getScriptProperties: () => ({ getProperty: (k) => props[k] || null, setProperty: (k, v) => { props[k] = v; } }) },
    Session: {
      getActiveUser: () => ({ getEmail: () => currentUser }),
      getEffectiveUser: () => ({ getEmail: () => owner }),
      getScriptTimeZone: () => 'America/New_York'
    },
    Utilities: {
      formatDate(d, tz, fmt) {
        const m = { yyyy: d.getFullYear(), MM: pad(d.getMonth() + 1), dd: pad(d.getDate()), HH: pad(d.getHours()), mm: pad(d.getMinutes()) };
        return fmt.replace(/yyyy|MM|dd|HH|mm/g, k => m[k]);
      },
      base64Decode: (s) => Buffer.from(s, 'base64'),
      newBlob: (bytes, mimeType, name) => ({ bytes, mimeType, name }),
      getUuid: () => require('node:crypto').randomUUID(),
      DigestAlgorithm: { SHA_256: 'sha256' },
      computeDigest: (alg, s) => [...require('node:crypto').createHash(alg).update(String(s)).digest()].map(b => (b > 127 ? b - 256 : b))
    },
    CacheService: { getScriptCache: () => ({
      get: (k) => (k in cache ? cache[k] : null), put: (k, v) => { cache[k] = String(v); }, remove: (k) => { delete cache[k]; }
    }) },
    LockService: { getScriptLock: () => ({ waitLock() {}, releaseLock() {} }) },
    MailApp: { sendEmail: (m) => mail.push(m) },
    DriveApp: drive.api,
    CalendarApp: calendar.api,
    DocumentApp: { create: (name) => { const f = drive.file(name, 'application/vnd.google-apps.document'); return { getId: () => f.id }; } },
    SlidesApp: { create: (name) => { const f = drive.file(name, 'application/vnd.google-apps.presentation'); return { getId: () => f.id }; } },
    ScriptApp: {
      getService: () => ({ getUrl: () => 'https://script.google.com/a/macros/example.org/s/APP/exec' }),
      getProjectTriggers: () => [], deleteTrigger() {},
      newTrigger: (fn) => ({ timeBased: () => ({ everyDays: () => ({ atHour: (h) => ({ create() { triggers.push({ fn, h }); } }) }) }) }),
      WeekDay: { MONDAY: 'MONDAY' }
    },
    Logger: { log() {} },
    HtmlService: {}
  };
  vm.createContext(ctx);
  const src = path.join(__dirname, '..', 'src');
  const files = sources || fs.readdirSync(src).filter(f => f.endsWith('.gs')).map(f => path.join(src, f));
  for (const f of files) {
    vm.runInContext(fs.readFileSync(f, 'utf8'), ctx, { filename: path.basename(f) });
  }
  Object.assign(ctx, {
    __drive: drive, __calendar: calendar, __triggers: triggers, __mail: mail, __spreadsheets: spreadsheets,
    // Signs this person in (as the email-code flow would) and makes them the caller.
    __setUser: (e) => { currentUser = e; },
    __token: () => tokens[currentUser] || (tokens[currentUser] = ctx.createSession_(currentUser)),
    __api: (name, ...args) => ctx.call(ctx.__token(), name, args),
    __cache: cache,
    __today: () => new FakeDate(),
    __setNow: (d) => { clock = d; },
    __call: (name, ...args) => JSON.parse(JSON.stringify(name.indexOf('api') === 0 && name !== 'apiRequestCode' && name !== 'apiVerifyCode' ? ctx.__api(name, ...args) : ctx[name](...args))),
    __table: (name) => ctx.readTable_(name)
  });
  return ctx;
}

module.exports = { createContext, makeSpreadsheet, makeCalendarApp };
