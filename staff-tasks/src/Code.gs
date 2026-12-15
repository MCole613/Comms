/**
 * Code.gs — web app entry point, start-up data, profile and admin API.
 */

function doGet() {
  var s = {};
  try { s = readSettings_(); } catch (e) { /* not set up yet: the page shows the error */ }
  var t = HtmlService.createTemplateFromFile('Index');
  t.brand = brandOf_(s);
  return t.evaluate().setTitle(t.brand.headerText).addMetaTag('viewport', 'width=device-width, initial-scale=1')
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
}

function include(name) { return HtmlService.createHtmlOutputFromFile(name).getContent(); }

/** The quick-add parser, sent to the page so its preview matches what gets saved. */
function quickAddSource() { return parseQuickAdd.toString(); }

function brandOf_(s) {
  function font(k, d) { var v = String(s[k] || '').trim(); return /^[A-Za-z0-9 ]{2,40}$/.test(v) ? v : d; }
  return {
    headerText: String(s['Brand header text'] || 'Staff Tasks').slice(0, 80),
    accent: color_(s['Brand accent color'], '#00b5e2'),
    sidebar: color_(s['Brand sidebar color'], '#14212e'),
    font: font('Brand font', 'Inter'),
    headerFont: font('Brand header font', 'Montserrat')
  };
}

function apiBootstrap() {
  var d = load_({ noCounts: true });
  var me = d.user.email;
  var open = d.workTasks.filter(function (t) { return t.status !== STATUS.DONE && assigneesOf_(t).indexOf(me) >= 0; });
  return {
    user: d.user,
    today: d.today,
    people: d.people.map(personView_).sort(function (a, b) { return a.name.toLowerCase() < b.name.toLowerCase() ? -1 : 1; }),
    projects: sidebarProjects_(d),
    templates: d.visibleProjects.filter(isTemplate_).map(function (p) {
      return { projectId: p.projectId, name: p.name, color: p.color, dueDate: p.dueDate, team: p.team, template: true };
    }).sort(function (a, b) { return a.name.toLowerCase() < b.name.toLowerCase() ? -1 : 1; }),
    teams: splitList_(d.settings['Teams']),
    statuses: STATUSES, projectStatuses: PROJECT_STATUSES, priorities: PRIORITIES, repeats: REPEATS,
    colors: PROJECT_COLORS, visibility: VISIBILITY, appUrl: appUrl_(),
    counts: {
      open: open.length,
      due: open.filter(function (t) { return t.dueDate && t.dueDate <= d.today; }).length
    }
  };
}

/** First-time visitors tell us their name (and team). */
function apiSetMyProfile(name, team) {
  var user = currentUser_();
  name = text_(name, 100);
  if (name.length < 2) throw new Error('Please enter your name.');
  var first = !user.known;
  var out = withLock_(function () {
    var p = readTable_(TABLES.PEOPLE).filter(function (x) { return lc_(x.email) === user.email; })[0];
    if (p) { p.name = name; p.team = text_(team || p.team, 80); updateRow_(TABLES.PEOPLE, p); }
    else appendRows_(TABLES.PEOPLE, [{ email: user.email, name: name, role: ROLES.MEMBER, team: text_(team, 80), active: 'Yes', notify: 'Yes', digest: 'Yes' }]);
    return currentUser_();
  });
  if (first) shareEveryoneFolders_(user.email);
  return out;
}

/** Gives someone new the Drive folders of every project open to everyone. */
function shareEveryoneFolders_(email) {
  readTable_(TABLES.PROJECTS).forEach(function (proj) {
    if (proj.folderId && (proj.visibility || VISIBILITY.EVERYONE) === VISIBILITY.EVERYONE && proj.status !== PROJECT_STATUS.ARCHIVED) {
      try { shareFolder_(DriveApp.getFolderById(proj.folderId), [email]); } catch (e) { console.warn('Sharing ' + proj.name + ': ' + e.message); }
    }
  });
}

function apiSaveMyPrefs(prefs) {
  var user = currentUser_();
  prefs = prefs || {};
  return withLock_(function () {
    var p = readTable_(TABLES.PEOPLE).filter(function (x) { return lc_(x.email) === user.email; })[0];
    if (!p) throw new Error('Set your name first.');
    if ('name' in prefs) { var n = text_(prefs.name, 100); if (n.length < 2) throw new Error('Please enter your name.'); p.name = n; }
    if ('team' in prefs) p.team = text_(prefs.team, 80);
    if ('notify' in prefs) p.notify = prefs.notify ? 'Yes' : 'No';
    if ('digest' in prefs) p.digest = prefs.digest ? 'Yes' : 'No';
    updateRow_(TABLES.PEOPLE, p);
    return currentUser_();
  });
}

/* ---------------- admin ---------------- */

function assertAdmin_(user) {
  if (!user.isAdmin) throw new Error('Only admins can do that.');
}

function apiAdminData() {
  var user = currentUser_();
  assertAdmin_(user);
  var values = sheet_(TABLES.SETTINGS).getDataRange().getValues().slice(1).map(function (r) {
    return { key: String(r[0]), value: String(r[1]), help: String(r[2] || '') };
  }).filter(function (x) { return x.key; });
  return {
    settings: values,
    people: readTable_(TABLES.PEOPLE).map(clean_),
    roles: [ROLES.ADMIN, ROLES.MEMBER],
    dataUrl: db_().getUrl()
  };
}

function apiSaveSettings(changes) {
  var user = currentUser_();
  assertAdmin_(user);
  var allowed = {};
  sheet_(TABLES.SETTINGS).getDataRange().getValues().slice(1).forEach(function (r) { allowed[String(r[0])] = true; });
  var c = {};
  Object.keys(changes || {}).forEach(function (k) { if (allowed[k]) c[k] = String(changes[k]).slice(0, 2000); });
  var wasOn = /^yes/i.test(readSettings_()['Google Calendar sync'] || '');
  withLock_(function () { writeSettings_(c); });
  // Turning calendar sync on makes the calendar (if needed) and puts the open tasks on it.
  if (!wasOn && /^yes/i.test(c['Google Calendar sync'] || '')) {
    try { resyncCalendar(); } catch (e) { console.warn('Calendar: ' + e.message); }
  }
  return { ok: true };
}

function apiSavePerson(p) {
  var user = currentUser_();
  assertAdmin_(user);
  p = p || {};
  var email = lc_(p.email);
  if (!validEmail_(email)) throw new Error('Enter a valid email address.');
  if ([ROLES.ADMIN, ROLES.MEMBER].indexOf(p.role) < 0) throw new Error('Choose a role.');
  if (email === user.email && (p.role !== ROLES.ADMIN || p.active === 'No')) throw new Error('You cannot remove your own admin access.');
  var isNew = false;
  withLock_(function () {
    var existing = readTable_(TABLES.PEOPLE).filter(function (x) { return lc_(x.email) === email; })[0];
    isNew = !existing || /^no/i.test(existing.active);
    var rec = existing || { email: email, notify: 'Yes', digest: 'Yes' };
    rec.name = text_(p.name, 100) || email.split('@')[0];
    rec.role = p.role;
    rec.team = text_(p.team, 80);
    rec.active = p.active === 'No' ? 'No' : 'Yes';
    if ('notify' in p) rec.notify = p.notify === 'No' ? 'No' : 'Yes';
    if ('digest' in p) rec.digest = p.digest === 'No' ? 'No' : 'Yes';
    if (existing) updateRow_(TABLES.PEOPLE, rec); else appendRows_(TABLES.PEOPLE, [rec]);
  });
  if (isNew && p.active !== 'No') shareEveryoneFolders_(email);
  return { ok: true };
}

/* ---------------- what the page may call (through call()) ---------------- */

/** Built on demand: files load in order, so a top-level map could miss later files. */
function apiMap_() {
  return {
    apiBootstrap: apiBootstrap, apiSetMyProfile: apiSetMyProfile, apiSaveMyPrefs: apiSaveMyPrefs,
    apiHome: apiHome, apiMyTasks: apiMyTasks, apiProjects: apiProjects, apiProject: apiProject, apiTask: apiTask,
    apiTeam: apiTeam, apiCalendar: apiCalendar, apiSearch: apiSearch,
    apiSaveProject: apiSaveProject, apiCreateTask: apiCreateTask, apiQuickAdd: apiQuickAdd,
    apiUpdateTask: apiUpdateTask, apiSetDone: apiSetDone, apiDeleteTask: apiDeleteTask,
    apiAddComment: apiAddComment, apiDeleteComment: apiDeleteComment,
    apiUploadFiles: apiUploadFiles, apiAddLink: apiAddLink, apiCreateDoc: apiCreateDoc, apiRemoveFile: apiRemoveFile,
    apiProjectFolder: apiProjectFolder, apiCopyProject: apiCopyProject, apiOverview: apiOverview,
    apiAdminData: apiAdminData, apiSaveSettings: apiSaveSettings, apiSavePerson: apiSavePerson,
    apiSignOut: apiSignOut
  };
}
