/**
 * Files.gs — Google Drive.
 *
 * Every project gets its own folder inside the app's Drive folder, shared
 * with the people who can see the project. On a task or project you can:
 *  - upload files (they go into the project's folder),
 *  - attach anything already in Drive (or any web link) by pasting its link,
 *  - create a new Google Doc, Sheet or Slides file right in the folder.
 * Tasks without a project keep their files in the owner's "Personal" folder.
 */

function folderIdFromUrl_(s) {
  s = String(s || '').trim();
  var m = /\/folders\/([\w-]{10,})/.exec(s) || /[?&]id=([\w-]{10,})/.exec(s);
  if (m) return m[1];
  return /^[\w-]{10,}$/.test(s) ? s : '';
}

function fileIdFromUrl_(s) {
  var m = /\/d\/([\w-]{20,})/.exec(String(s || '')) || /[?&]id=([\w-]{20,})/.exec(String(s || ''));
  return m ? m[1] : '';
}

function rootFolder_(settings) {
  var id = folderIdFromUrl_(settings['Drive folder']);
  if (id) return DriveApp.getFolderById(id);
  var folder = DriveApp.getRootFolder().createFolder((settings['Brand header text'] || 'Staff Tasks') + ' — Project Files');
  withLock_(function () { writeSettings_({ 'Drive folder': folder.getUrl() }); });
  settings['Drive folder'] = folder.getUrl();
  return folder;
}

/** Editors of a project folder: everyone (for "Everyone" projects) or its members. */
function folderPeople_(p, people) {
  if ((p.visibility || VISIBILITY.EVERYONE) === VISIBILITY.EVERYONE) return people.map(function (x) { return x.email; });
  return membersOf_(p);
}

function shareFolder_(folder, emails) {
  var owner = lc_(Session.getEffectiveUser().getEmail());
  var have = {};
  try { folder.getEditors().forEach(function (u) { have[lc_(u.getEmail())] = true; }); } catch (e) { /* listing editors isn't essential */ }
  emails.forEach(function (e) {
    if (!e || e === owner || have[e] || !isRealEmail_(e)) return;
    try { folder.addEditor(e); } catch (err) { console.warn('Could not share with ' + e + ': ' + err.message); }
  });
}

function shareProjectFolder_(p, people) {
  if (!p.folderId) return;
  shareFolder_(DriveApp.getFolderById(p.folderId), folderPeople_(p, people));
}

function projectFolder_(projectId, settings, people) {
  var p = findProject_(projectId);
  if (p.folderId) {
    try { return DriveApp.getFolderById(p.folderId); } catch (e) { /* deleted in Drive: make a new one */ }
  }
  var folder = rootFolder_(settings).createFolder(String(p.name).slice(0, 100));
  withLock_(function () {
    var fresh = findProject_(projectId);
    fresh.folderId = folder.getId();
    updateRow_(TABLES.PROJECTS, fresh);
    p = fresh;
  });
  shareFolder_(folder, folderPeople_(p, people));
  return folder;
}

function personalFolder_(email, settings, people) {
  var root = rootFolder_(settings);
  var name = 'Personal — ' + nameOf_(email, people);
  var it = root.getFoldersByName(name);
  var folder = it.hasNext() ? it.next() : root.createFolder(name);
  shareFolder_(folder, [email]);
  return folder;
}

/** Where a task's or project's files go, and who else should get access to a single file. */
function fileTarget_(target, d) {
  target = target || {};
  if (target.taskId) {
    var t = visibleTaskOrThrow_(d, target.taskId);
    if (t.projectId) return { taskId: t.taskId, projectId: t.projectId, folder: function () { return projectFolder_(t.projectId, d.settings, d.people); }, extra: [], label: t.title };
    var owner = lc_(t.createdBy) || d.user.email;
    return {
      taskId: t.taskId, projectId: '', label: t.title,
      folder: function () { return personalFolder_(owner, d.settings, d.people); },
      extra: assigneesOf_(t).concat([owner, d.user.email])
    };
  }
  if (target.projectId) {
    var p = visibleProjectOrThrow_(d, target.projectId);
    return { taskId: '', projectId: p.projectId, folder: function () { return projectFolder_(p.projectId, d.settings, d.people); }, extra: [], label: p.name };
  }
  throw new Error('Choose a task or project for the file.');
}

function shareFile_(file, emails) {
  var owner = lc_(Session.getEffectiveUser().getEmail());
  emails.filter(function (e, i) { return e && e !== owner && emails.indexOf(e) === i && isRealEmail_(e); }).forEach(function (e) {
    try { file.addEditor(e); } catch (err) { console.warn('Could not share file with ' + e + ': ' + err.message); }
  });
}

function recordFiles_(tg, user, list) {
  withLock_(function () {
    appendRows_(TABLES.FILES, list.map(function (f) {
      return { fileId: newId_('F'), taskId: tg.taskId, projectId: tg.projectId, name: f.name, url: f.url, driveId: f.driveId || '',
        kind: f.kind, mimeType: f.mimeType || '', by: user.email, at: nowText_(), removed: '' };
    }));
    logActivity_(tg.projectId, tg.taskId, user.email, 'file', (list.length === 1 ? 'added ' + list[0].name : 'added ' + list.length + ' files: ' + list.map(function (f) { return f.name; }).join(', ')));
  });
}

function fileView_(f, d) {
  var t = f.taskId ? d.taskById[f.taskId] : null;
  return {
    fileId: f.fileId, name: f.name, url: f.url, kind: f.kind, mimeType: f.mimeType, at: f.at,
    byName: f.by ? nameOf_(f.by, d.people) : '', taskId: f.taskId, taskTitle: t ? t.title : ''
  };
}

function afterFiles_(tg) {
  return tg.taskId ? apiTask(tg.taskId).files : apiProject(tg.projectId).files;
}

/** files: [{ name, mimeType, data (base64) }] */
function apiUploadFiles(target, files) {
  var d = load_({ noCounts: true });
  var tg = fileTarget_(target, d);
  if (!files || !files.length) throw new Error('Choose at least one file.');
  if (files.length > 15) throw new Error('Please upload 15 files or fewer at a time.');
  var folder = tg.folder();
  var saved = files.map(function (f) {
    var bytes = Utilities.base64Decode(String(f.data || ''));
    if (bytes.length > MAX_FILE_BYTES) throw new Error('"' + f.name + '" is larger than 10 MB. Put it in the Drive folder directly, then attach its link.');
    var file = folder.createFile(Utilities.newBlob(bytes, f.mimeType || 'application/octet-stream', String(f.name || 'upload').slice(0, 200)));
    if (tg.extra.length) shareFile_(file, tg.extra);
    return { name: file.getName(), url: file.getUrl(), driveId: file.getId(), kind: 'upload', mimeType: f.mimeType || '' };
  });
  recordFiles_(tg, d.user, saved);
  return afterFiles_(tg);
}

/** Attach a Drive file or any web link. */
function apiAddLink(target, url, name) {
  var d = load_({ noCounts: true });
  var tg = fileTarget_(target, d);
  url = String(url || '').trim();
  if (!/^https:\/\/\S+$/i.test(url)) throw new Error('Paste a full link that starts with https://');
  name = text_(name, 200);
  var driveId = fileIdFromUrl_(url) || (/drive\.google\.com/.test(url) ? folderIdFromUrl_(url) : '');
  var mimeType = '';
  if (driveId) {
    try {
      var file = DriveApp.getFileById(driveId);
      if (!name) name = file.getName();
      mimeType = file.getMimeType();
    } catch (e) { /* the app's account can't open it; the link still works for people who can */ }
  }
  if (!name) {
    var host = /^https:\/\/([^\/?#]+)/i.exec(url);
    name = /docs\.google\.com\/document/.test(url) ? 'Google Doc' : /docs\.google\.com\/spreadsheets/.test(url) ? 'Google Sheet'
      : /docs\.google\.com\/presentation/.test(url) ? 'Google Slides' : /drive\.google\.com/.test(url) ? 'Drive file' : (host ? host[1] : 'Link');
  }
  recordFiles_(tg, d.user, [{ name: name, url: url, driveId: driveId, kind: 'link', mimeType: mimeType }]);
  return afterFiles_(tg);
}

/** kind: 'doc' | 'sheet' | 'slides' */
function apiCreateDoc(target, kind, name) {
  var d = load_({ noCounts: true });
  var tg = fileTarget_(target, d);
  name = text_(name, 200) || tg.label;
  var id, mime;
  if (kind === 'sheet') { id = SpreadsheetApp.create(name).getId(); mime = 'application/vnd.google-apps.spreadsheet'; }
  else if (kind === 'slides') { id = SlidesApp.create(name).getId(); mime = 'application/vnd.google-apps.presentation'; }
  else { id = DocumentApp.create(name).getId(); mime = 'application/vnd.google-apps.document'; }
  var file = DriveApp.getFileById(id);
  file.moveTo(tg.folder());
  if (tg.extra.length) shareFile_(file, tg.extra);
  recordFiles_(tg, d.user, [{ name: name, url: file.getUrl(), driveId: id, kind: 'doc', mimeType: mime }]);
  return { files: afterFiles_(tg), url: file.getUrl() };
}

/** Takes a file off the task or project. The file itself stays in Drive. */
function apiRemoveFile(fileId) {
  var d = load_({ noCounts: true });
  var tg = withLock_(function () {
    var f = readTable_(TABLES.FILES).filter(function (x) { return x.fileId === fileId && x.removed !== 'Yes'; })[0];
    if (!f) throw new Error('That file was not found.');
    var tg = fileTarget_({ taskId: f.taskId, projectId: f.projectId }, d);
    f.removed = 'Yes';
    updateRow_(TABLES.FILES, f);
    logActivity_(f.projectId, f.taskId, d.user.email, 'file', 'removed ' + f.name);
    return tg;
  });
  return afterFiles_(tg);
}

/** The project's Drive folder link (made on first use). */
function apiProjectFolder(projectId) {
  var d = load_({ noCounts: true });
  visibleProjectOrThrow_(d, projectId);
  return { url: projectFolder_(projectId, d.settings, d.people).getUrl() };
}
