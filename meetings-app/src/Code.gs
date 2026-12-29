/**
 * Code.gs — web app entry point and the read/admin API used by the page.
 */

function doGet() {
  var s = {};
  try { s = readSettings_(); } catch (e) { /* not set up yet: the page shows the error */ }
  var t = HtmlService.createTemplateFromFile('Index');
  t.brand = brandOf_(s);
  t.installOrigin = installOrigin_(s);
  return t.evaluate().setTitle(t.brand.headerText).addMetaTag('viewport', 'width=device-width, initial-scale=1')
    // Allows embedding on the church website.
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
}

function include(name) { return HtmlService.createHtmlOutputFromFile(name).getContent(); }

/** The installable page's origin: the only site the app will hand a sign-in to. */
function installOrigin_(s) {
  var m = /^(https:\/\/[a-z0-9.-]+(?::\d+)?)(\/|$)/i.exec(String(s['Install page address'] || '').trim());
  return m ? m[1].toLowerCase() : '';
}

/** Links people get: the install page if there is one, otherwise the app itself. */
function baseUrl_() {
  var s = readSettings_();
  return installOrigin_(s) ? s['Install page address'].trim().replace(/[?#].*$/, '') : ScriptApp.getService().getUrl() || '';
}

function brandOf_(s) {
  return {
    headerText: String(s['Brand header text'] || 'Calvary Meetings').slice(0, 80),
    headerColor: color_(s['Brand header color'], '#00b5e2'),
    headerTextColor: color_(s['Brand header text color'], '#ffffff'),
    accent: color_(s['Brand accent color'], '#00b5e2')
  };
}

function clean_(o) { var c = {}; Object.keys(o).forEach(function (k) { if (k !== '_row') c[k] = o[k]; }); return c; }

function apiBootstrap() { return { user: currentUser_(), today: todayIso_() }; }

/** First-time visitors tell us their name; guests see it on invites. */
function apiSetMyProfile(name) {
  var user = currentUser_();
  name = String(name || '').trim().slice(0, 100);
  if (name.length < 2) throw new Error('Please enter your name.');
  return withLock_(function () {
    var p = readTable_(TABLES.PEOPLE).filter(function (x) { return lc_(x.email) === user.email; })[0];
    if (p) { p.name = name; updateRow_(TABLES.PEOPLE, p); }
    else appendRows_(TABLES.PEOPLE, [{ email: user.email, name: name, role: ROLES.STAFF, active: 'Yes' }]);
    return currentUser_();
  });
}

/* ---------------- admin ---------------- */

function apiAdminData() {
  var user = currentUser_();
  assertAdmin_(user);
  var values = sheet_(TABLES.SETTINGS).getDataRange().getValues().slice(1).map(function (r) {
    return { key: String(r[0]), value: String(r[1]), help: String(r[2] || '') };
  }).filter(function (x) { return x.key; });
  return {
    settings: values,
    people: readTable_(TABLES.PEOPLE).map(clean_),
    roles: [ROLES.ADMIN, ROLES.STAFF],
    smsReady: !!smsConfig_(),
    dataUrl: db_().getUrl()
  };
}

function assertAdmin_(user) {
  if (!user.isAdmin) throw new Error('Only an admin can do that.');
}

function apiSaveSettings(changes) {
  var user = currentUser_();
  assertAdmin_(user);
  var allowed = {};
  sheet_(TABLES.SETTINGS).getDataRange().getValues().slice(1).forEach(function (r) { allowed[String(r[0])] = true; });
  var c = {};
  Object.keys(changes || {}).forEach(function (k) { if (allowed[k]) c[k] = String(changes[k]).slice(0, 2000); });
  withLock_(function () { writeSettings_(c); });
  return { ok: true };
}

function apiSavePerson(p) {
  var user = currentUser_();
  assertAdmin_(user);
  var email = lc_(p && p.email);
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) throw new Error('Enter a valid email address.');
  if ([ROLES.ADMIN, ROLES.STAFF].indexOf(p.role) < 0) throw new Error('Choose a role.');
  if (email === user.email && p.role !== ROLES.ADMIN) throw new Error('You cannot remove your own admin role.');
  return withLock_(function () {
    var existing = readTable_(TABLES.PEOPLE).filter(function (x) { return lc_(x.email) === email; })[0];
    var rec = existing || { email: email };
    rec.name = String(p.name || '').trim().slice(0, 100) || email.split('@')[0];
    rec.role = p.role;
    rec.active = p.active === 'No' ? 'No' : 'Yes';
    if (existing) updateRow_(TABLES.PEOPLE, rec); else appendRows_(TABLES.PEOPLE, [rec]);
    return { ok: true };
  });
}

/* ---------------- what the page may call (through call()) ---------------- */

/** Built on demand: files load in order, so a top-level map could miss later files. */
function apiMap_() {
  return {
    apiBootstrap: apiBootstrap, apiSetMyProfile: apiSetMyProfile, apiSignOut: apiSignOut,
    apiAdminData: apiAdminData, apiSaveSettings: apiSaveSettings, apiSavePerson: apiSavePerson, apiTestText: apiTestText,
    apiMyCalendar: apiMyCalendar, apiStaffCalendars: apiStaffCalendars,
    apiMeetings: apiMeetings, apiMeeting: apiMeeting, apiOpenTimes: apiOpenTimes, apiCreateMeeting: apiCreateMeeting,
    apiAddGuests: apiAddGuests, apiNudgeGuests: apiNudgeGuests, apiBookMeeting: apiBookMeeting, apiAnswerRequest: apiAnswerRequest,
    apiCancelMeeting: apiCancelMeeting, apiSaveBooking: apiSaveBooking
  };
}
