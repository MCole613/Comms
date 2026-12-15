/**
 * Notify.gs — emails (sent from the account that owns the app, through Gmail).
 *
 *  - Assigned to you: when someone else assigns you a task.
 *  - Comments: to the task's people and anyone @mentioned.
 *  - Done: to the person who made the task, when someone else finishes it.
 *  - Added to a project.
 *  - The daily email: your overdue tasks and what's due today and tomorrow.
 * People can turn off instant emails or the daily email under "My settings".
 */

function esc_(s) {
  return String(s === undefined || s === null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;')
    .replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}
function escBr_(s) { return esc_(s).replace(/\n/g, '<br>'); }

function color_(v, fallback) { return /^#[0-9a-f]{3,8}$/i.test(String(v || '').trim()) ? String(v).trim() : fallback; }

function isRealEmail_(e) { return /@/.test(e || '') && !/@example\./i.test(e); }

function appUrl_() {
  try { return ScriptApp.getService().getUrl() || ''; } catch (e) { return ''; }
}
function taskLink_(taskId) { var u = appUrl_(); return u ? u + '?task=' + encodeURIComponent(taskId) : ''; }
function projectLink_(projectId) { var u = appUrl_(); return u ? u + '?project=' + encodeURIComponent(projectId) : ''; }

function send_(settings, opts) {
  var to = [].concat(opts.to || []).map(lc_).filter(isRealEmail_);
  to = to.filter(function (e, i) { return to.indexOf(e) === i; });
  if (!to.length) return;
  var msg = {
    to: to.join(','), subject: opts.subject, name: settings['Brand header text'] || 'Staff Tasks',
    htmlBody: wrapEmail_(opts.html, settings)
  };
  if (opts.replyTo && isRealEmail_(opts.replyTo)) msg.replyTo = opts.replyTo;
  try { MailApp.sendEmail(msg); } catch (e) { console.warn('Email to ' + msg.to + ' failed: ' + e.message); }
}

function wrapEmail_(inner, s) {
  var accent = color_(s['Brand accent color'], '#00b5e2');
  var side = color_(s['Brand sidebar color'], '#14212e');
  return '<div style="font-family:Helvetica,Arial,sans-serif;font-size:15px;line-height:1.5;color:#1d2733;max-width:620px">' +
    '<div style="background:' + side + ';color:#fff;padding:14px 20px;border-radius:8px 8px 0 0;font-weight:700;font-size:16px;border-bottom:3px solid ' + accent + '">' +
    esc_(s['Brand header text'] || 'Staff Tasks') + '</div>' +
    '<div style="border:1px solid #dfe4ea;border-top:0;padding:20px;border-radius:0 0 8px 8px">' + inner + '</div>' +
    (s['Brand footer text'] ? '<p style="font-size:12px;color:#66727f;text-align:center">' + esc_(s['Brand footer text']) + '</p>' : '') +
    '<p style="font-size:12px;color:#8a96a3;text-align:center">You can change which emails you get under <b>My settings</b> in the app.</p></div>';
}

function button_(href, label, s) {
  if (!href) return '';
  return '<p style="margin:20px 0 4px"><a href="' + esc_(href) + '" style="background:' + color_(s['Brand accent color'], '#00b5e2') +
    ';color:#fff;padding:10px 18px;border-radius:6px;text-decoration:none;display:inline-block;font-weight:600;font-size:14px">' + esc_(label) + '</a></p>';
}

function taskCard_(t, p, people) {
  var bits = [];
  if (p) bits.push(esc_(p.name));
  if (t.dueDate) bits.push('Due <b>' + esc_(prettyIso_(t.dueDate)) + '</b>');
  if (t.priority && t.priority !== '3') bits.push(esc_(priorityLabel_(t.priority)) + ' priority');
  if (t.repeat) bits.push('Repeats ' + esc_(t.repeat.toLowerCase()));
  var who = assigneesOf_(t).map(function (e) { return nameOf_(e, people); });
  if (who.length) bits.push('Assigned to ' + esc_(who.join(', ')));
  return '<div style="border-left:4px solid ' + color_(p && p.color, '#94a3b8') + ';background:#f6f8fa;padding:10px 14px;border-radius:4px;margin:12px 0">' +
    '<div style="font-weight:700;font-size:16px">' + esc_(t.title) + '</div>' +
    '<div style="color:#66727f;font-size:13px">' + bits.join(' &middot; ') + '</div>' +
    (t.notes ? '<div style="margin-top:8px;font-size:14px">' + escBr_(String(t.notes).slice(0, 600)) + '</div>' : '') + '</div>';
}

/** People who want instant emails, minus the person who caused it. */
function instantTo_(emails, actor, people) {
  return emails.filter(function (e, i) {
    var p = personByEmail_(e, people);
    return e && e !== actor.email && emails.indexOf(e) === i && p && !/^no/i.test(p.notify);
  });
}

function notifyAssigned_(t, emails, actor, settings, people, p) {
  instantTo_(emails, actor, people).forEach(function (e) {
    send_(settings, {
      to: e, replyTo: actor.email,
      subject: 'New task from ' + (actor.name || actor.email) + ': ' + t.title + (t.dueDate ? ' (due ' + prettyIso_(t.dueDate) + ')' : ''),
      html: '<p>Hi ' + esc_(firstName_(e, people)) + ', ' + esc_(actor.name || actor.email) + ' assigned you a task.</p>' +
        taskCard_(t, p, people) + button_(taskLink_(t.taskId), 'Open the task', settings)
    });
  });
}

function notifyComment_(t, text, mentioned, actor, settings, people, p) {
  var to = instantTo_(assigneesOf_(t).concat([lc_(t.createdBy)], mentioned), actor, people);
  to.forEach(function (e) {
    var tagged = mentioned.indexOf(e) >= 0;
    send_(settings, {
      to: e, replyTo: actor.email,
      subject: (tagged ? (actor.name || actor.email) + ' mentioned you on: ' : 'New comment on: ') + t.title,
      html: '<p><b>' + esc_(actor.name || actor.email) + '</b> ' + (tagged ? 'mentioned you' : 'commented') + ' on <b>' + esc_(t.title) + '</b>' + (p ? ' (' + esc_(p.name) + ')' : '') + ':</p>' +
        '<div style="background:#f6f8fa;padding:12px 14px;border-radius:6px">' + escBr_(text) + '</div>' +
        button_(taskLink_(t.taskId), 'Reply in the app', settings)
    });
  });
}

function notifyCompleted_(t, result, actor, settings, people, p) {
  var creator = lc_(t.createdBy);
  if (result.repeated || !creator) return;
  instantTo_([creator], actor, people).forEach(function (e) {
    send_(settings, {
      to: e,
      subject: 'Done: ' + t.title,
      html: '<p>' + esc_(actor.name || actor.email) + ' finished a task you created.</p>' + taskCard_(t, p, people) +
        button_(taskLink_(t.taskId), 'See the task', settings)
    });
  });
}

function notifyAddedToProject_(p, emails, actor, settings, people) {
  instantTo_(emails, actor, people).forEach(function (e) {
    send_(settings, {
      to: e,
      subject: 'You were added to the project: ' + p.name,
      html: '<p>' + esc_(actor.name || actor.email) + ' added you to <b>' + esc_(p.name) + '</b>.</p>' +
        (p.description ? '<p style="color:#475569">' + escBr_(String(p.description).slice(0, 800)) + '</p>' : '') +
        (p.dueDate ? '<p>Due <b>' + esc_(prettyIso_(p.dueDate)) + '</b></p>' : '') +
        button_(projectLink_(p.projectId), 'Open the project', settings)
    });
  });
}

/* ---------------- the daily email ---------------- */

/** Runs every morning (set up by setup()). */
function sendDailyEmail() {
  var settings = readSettings_();
  try { cleanupSessions_(); } catch (e) { console.warn('Session cleanup: ' + e.message); }
  if (/^no/i.test(settings['Send daily email'] || 'Yes')) return 0;
  var today = todayIso_();
  var dow = parseIso_(today).getDay();
  var skipWeekends = !/^no/i.test(settings['Skip weekends'] || 'Yes');
  if (skipWeekends && (dow === 0 || dow === 6)) return 0;
  // On Friday, "coming up" runs through Monday.
  var horizon = addDaysIso_(today, skipWeekends && dow === 5 ? 3 : 1);

  var people = readPeople_();
  var projects = {};
  readTable_(TABLES.PROJECTS).forEach(function (p) { projects[p.projectId] = p; });
  var open = readTable_(TABLES.TASKS).filter(function (t) {
    var p = projects[t.projectId];
    return t.deleted !== 'Yes' && t.status !== STATUS.DONE && t.dueDate && t.dueDate <= horizon &&
      (!p || ([PROJECT_STATUS.ARCHIVED, PROJECT_STATUS.HOLD].indexOf(p.status) < 0 && !isTemplate_(p)));
  });
  var sent = 0;
  people.forEach(function (person) {
    if (/^no/i.test(person.digest)) return;
    var mine = sortTasks_(open.filter(function (t) { return assigneesOf_(t).indexOf(person.email) >= 0; }));
    if (!mine.length) return;
    var overdue = mine.filter(function (t) { return t.dueDate < today; });
    var dueToday = mine.filter(function (t) { return t.dueDate === today; });
    var soon = mine.filter(function (t) { return t.dueDate > today; });
    function list(title, tasks, colour) {
      if (!tasks.length) return '';
      return '<h3 style="font-size:15px;margin:18px 0 6px;color:' + colour + '">' + title + ' (' + tasks.length + ')</h3>' +
        '<table style="border-collapse:collapse;width:100%;font-size:14px">' + tasks.map(function (t) {
          var p = projects[t.projectId];
          return '<tr><td style="padding:7px 0;border-bottom:1px solid #eef1f4">' +
            '<a href="' + esc_(taskLink_(t.taskId)) + '" style="color:#1d2733;text-decoration:none;font-weight:600">' + esc_(t.title) + '</a>' +
            (t.priority === '1' ? ' <span style="color:#c0392b;font-size:12px;font-weight:700">URGENT</span>' : '') +
            '<br><span style="color:#66727f;font-size:12px">' + (p ? esc_(p.name) + ' &middot; ' : '') + esc_(prettyIso_(t.dueDate)) + '</span></td></tr>';
        }).join('') + '</table>';
    }
    var subject = [];
    if (overdue.length) subject.push(overdue.length + ' overdue');
    if (dueToday.length) subject.push(dueToday.length + ' due today');
    if (soon.length) subject.push(soon.length + ' coming up');
    send_(settings, {
      to: person.email,
      subject: 'Your tasks: ' + subject.join(', '),
      html: '<p>Good morning, ' + esc_(firstName_(person.email, people)) + '. Here\'s what needs your attention.</p>' +
        list('Overdue', overdue, '#c0392b') + list('Due today', dueToday, '#1d2733') +
        list(dow === 5 && skipWeekends ? 'Due by Monday' : 'Due tomorrow', soon, '#475569') +
        button_(appUrl_(), 'Open my tasks', settings)
    });
    sent++;
  });
  return sent;
}
