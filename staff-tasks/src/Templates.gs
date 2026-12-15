/**
 * Templates.gs — copy a project (or a saved template) with every task and subtask,
 * shifting the dates so the plan lands on a new deadline. "Easter" each year, "VBS",
 * "New staff onboarding" and so on.
 */

function daysBetween_(a, b) {
  return Math.round((parseIso_(b) - parseIso_(a)) / 86400000);
}

/** The date the plan is measured from: the project's due date, else its last task's. */
function anchorDate_(p, tasks) {
  if (isIso_(p.dueDate)) return p.dueDate;
  var last = '';
  tasks.forEach(function (t) { if (isIso_(t.dueDate) && t.dueDate > last) last = t.dueDate; });
  return last;
}

/**
 * opts: { name, dueDate, keepAssignees, template }
 *   template: true saves the copy as a template (dates stay where they are unless a due date is given).
 */
function apiCopyProject(sourceId, opts) {
  opts = opts || {};
  var d = load_({ noCounts: true });
  var user = d.user;
  var src = visibleProjectOrThrow_(d, sourceId);
  var name = text_(opts.name, 120);
  if (name.length < 2) throw new Error('Give the new project a name.');
  if (opts.dueDate && !isIso_(opts.dueDate)) throw new Error('Due date is not a date.');
  var asTemplate = !!opts.template;

  var tasks = d.tasks.filter(function (t) { return t.projectId === src.projectId; });
  var anchor = anchorDate_(src, tasks);
  var shift = opts.dueDate && anchor ? daysBetween_(anchor, opts.dueDate) : 0;
  var move = function (iso) { return isIso_(iso) ? addDaysIso_(iso, shift) : ''; };
  var active = function (e) { var p = personByEmail_(e, d.people); return p && !/^no/i.test(p.active); };

  var result = withLock_(function () {
    var now = nowText_();
    var p = {
      projectId: newId_('P'), name: name, description: src.description, ownerEmail: user.email,
      visibility: src.visibility || VISIBILITY.EVERYONE, status: PROJECT_STATUS.ACTIVE, color: src.color,
      startDate: move(src.startDate), dueDate: opts.dueDate || move(src.dueDate), team: src.team,
      folderId: '', template: asTemplate ? 'Yes' : '', createdBy: user.email, createdAt: now, updatedAt: now
    };
    var members = membersOf_(src).filter(active);
    p.members = members.filter(function (e) { return e !== user.email; }).join(', ');

    var idMap = {};
    tasks.forEach(function (t) { idMap[t.taskId] = newId_('T'); });
    var rows = [];
    // Parents first, so a subtask never points at a row that isn't there yet.
    tasks.filter(function (t) { return !t.parentId; }).concat(tasks.filter(function (t) { return t.parentId; }))
      .forEach(function (t) {
        if (t.parentId && !idMap[t.parentId]) return; // its parent was deleted
        var who = opts.keepAssignees ? assigneesOf_(t).filter(active) : [];
        rows.push({
          taskId: idMap[t.taskId], projectId: p.projectId, parentId: t.parentId ? idMap[t.parentId] : '',
          title: t.title, notes: t.notes, assignees: who.join(', '), status: STATUS.TODO,
          priority: t.priority, dueDate: move(t.dueDate), repeat: t.repeat,
          createdBy: user.email, createdAt: now, completedAt: '', completedBy: '', updatedAt: now, deleted: '', calendarEventId: ''
        });
      });
    appendRows_(TABLES.PROJECTS, [p]);
    appendRows_(TABLES.TASKS, rows);
    logActivity_(p.projectId, '', user.email, 'project',
      (asTemplate ? 'saved a template from "' : (isTemplate_(src) ? 'started this from the template "' : 'copied this from "')) + src.name + '"' +
      (shift ? ' (dates moved ' + Math.abs(shift) + ' days ' + (shift > 0 ? 'later' : 'earlier') + ')' : ''));
    return { project: p, tasks: rows };
  });

  var p = result.project;
  if (!asTemplate) {
    notifyProjectStarted_(p, src, result.tasks, user, d.settings, d.people);
    syncTasks_(result.tasks.map(function (t) { return t.taskId; }));
  }
  return { projectId: p.projectId, tasks: result.tasks.length, shift: shift };
}

/** One email per person: you're on this project, and here are your tasks in it. */
function notifyProjectStarted_(p, src, tasks, actor, settings, people) {
  var byPerson = {};
  membersOf_(p).forEach(function (e) { byPerson[e] = []; });
  tasks.forEach(function (t) {
    assigneesOf_(t).forEach(function (e) { (byPerson[e] = byPerson[e] || []).push(t); });
  });
  instantTo_(Object.keys(byPerson), actor, people).forEach(function (e) {
    var mine = sortTasks_(byPerson[e].slice());
    var list = mine.slice(0, 40).map(function (t) {
      return '<li style="margin:4px 0">' + esc_(t.title) +
        (t.dueDate ? ' <span style="color:#64748b">— due ' + esc_(prettyIso_(t.dueDate)) + '</span>' : '') + '</li>';
    }).join('');
    send_(settings, {
      to: e, replyTo: actor.email,
      subject: (actor.name || actor.email) + ' started ' + p.name + (mine.length ? ' — you have ' + mine.length + ' task' + (mine.length === 1 ? '' : 's') : ''),
      html: '<p>Hi ' + esc_(firstName_(e, people)) + ', ' + esc_(actor.name || actor.email) + ' started <b>' + esc_(p.name) + '</b>' +
        (isTemplate_(src) ? ' from the ' + esc_(src.name) + ' template' : '') + '.' +
        (p.dueDate ? ' It\'s due <b>' + esc_(prettyIso_(p.dueDate)) + '</b>.' : '') + '</p>' +
        (mine.length ? '<p>Your tasks:</p><ul style="padding-left:20px">' + list + '</ul>' +
          (mine.length > 40 ? '<p>…and ' + (mine.length - 40) + ' more.</p>' : '') : '') +
        button_(projectLink_(p.projectId), 'Open the project', settings)
    });
  });
}
