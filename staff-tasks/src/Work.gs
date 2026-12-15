/**
 * Work.gs — projects, tasks, subtasks and comments.
 *
 * Who sees what:
 *  - A project set to "Everyone" is visible to all staff; "Members only"
 *    projects are visible to their owner, members and admins.
 *  - A task without a project is a personal to-do: only the person who made
 *    it and the people it's assigned to see it.
 *  - Anyone assigned to a task always sees that task.
 * Anyone who can see a task can work on it (edit, comment, add files).
 */

/* ---------------- loading and visibility ---------------- */

function assigneesOf_(t) { return splitList_(t.assignees).map(lc_); }

function membersOf_(p) {
  var list = [lc_(p.ownerEmail)].concat(splitList_(p.members).map(lc_));
  return list.filter(function (e, i) { return e && list.indexOf(e) === i; });
}

function canSeeProject_(user, p) {
  if (!p) return false;
  return p.visibility !== VISIBILITY.MEMBERS || user.isAdmin || membersOf_(p).indexOf(user.email) >= 0;
}

function isTemplate_(p) { return !!p && /^yes/i.test(p.template || ''); }

function canEditProject_(user, p) {
  return user.isAdmin || membersOf_(p).indexOf(user.email) >= 0;
}

function canSeeTask_(user, t, projById) {
  if (assigneesOf_(t).indexOf(user.email) >= 0) return true;
  if (t.projectId) {
    var p = projById[t.projectId];
    return p ? canSeeProject_(user, p) : lc_(t.createdBy) === user.email;
  }
  return lc_(t.createdBy) === user.email;
}

function load_(opts) {
  opts = opts || {};
  var settings = readSettings_();
  var people = readPeople_();
  var user = currentUser_(people);
  var projects = readTable_(TABLES.PROJECTS);
  var projById = {};
  projects.forEach(function (p) { projById[p.projectId] = p; });
  var tasks = readTable_(TABLES.TASKS).filter(function (t) { return t.deleted !== 'Yes'; });
  var taskById = {};
  tasks.forEach(function (t) { taskById[t.taskId] = t; });
  var counts = { comments: {}, files: {}, subs: {}, subsDone: {} };
  if (!opts.noCounts) {
    readTable_(TABLES.COMMENTS).forEach(function (c) { counts.comments[c.taskId] = (counts.comments[c.taskId] || 0) + 1; });
    readTable_(TABLES.FILES).forEach(function (f) { if (f.removed !== 'Yes' && f.taskId) counts.files[f.taskId] = (counts.files[f.taskId] || 0) + 1; });
  }
  tasks.forEach(function (t) {
    if (!t.parentId) return;
    counts.subs[t.parentId] = (counts.subs[t.parentId] || 0) + 1;
    if (t.status === STATUS.DONE) counts.subsDone[t.parentId] = (counts.subsDone[t.parentId] || 0) + 1;
  });
  var d = {
    settings: settings, people: people, user: user, today: todayIso_(),
    projects: projects, projById: projById, tasks: tasks, taskById: taskById, counts: counts
  };
  d.visibleProjects = projects.filter(function (p) { return canSeeProject_(user, p); });
  d.visibleTasks = tasks.filter(function (t) { return canSeeTask_(user, t, projById); });
  // Real work: everything except the tasks inside templates.
  d.workTasks = d.visibleTasks.filter(function (t) { return !isTemplate_(projById[t.projectId]); });
  d.workProjects = d.visibleProjects.filter(function (p) { return !isTemplate_(p); });
  return d;
}

function findTask_(taskId) {
  var t = readTable_(TABLES.TASKS).filter(function (x) { return x.taskId === taskId && x.deleted !== 'Yes'; })[0];
  if (!t) throw new Error('That task was not found. It may have been deleted.');
  return t;
}

function findProject_(projectId) {
  var p = readTable_(TABLES.PROJECTS).filter(function (x) { return x.projectId === projectId; })[0];
  if (!p) throw new Error('That project was not found.');
  return p;
}

function visibleTaskOrThrow_(d, taskId) {
  var t = d.taskById[taskId];
  if (!t || !canSeeTask_(d.user, t, d.projById)) throw new Error('That task was not found, or it is private.');
  return t;
}

function visibleProjectOrThrow_(d, projectId) {
  var p = d.projById[projectId];
  if (!p || !canSeeProject_(d.user, p)) throw new Error('That project was not found, or it is private.');
  return p;
}

/* ---------------- views sent to the page ---------------- */

function sortTasks_(list) {
  return list.sort(function (a, b) {
    var ad = a.dueDate || '9999', bd = b.dueDate || '9999';
    if (ad !== bd) return ad < bd ? -1 : 1;
    var ap = Number(a.priority) || 3, bp = Number(b.priority) || 3;
    if (ap !== bp) return ap - bp;
    return a.createdAt < b.createdAt ? -1 : a.createdAt > b.createdAt ? 1 : 0;
  });
}

function taskView_(t, d) {
  var p = d.projById[t.projectId];
  var parent = t.parentId ? d.taskById[t.parentId] : null;
  var assignees = assigneesOf_(t);
  return {
    taskId: t.taskId, projectId: t.projectId, parentId: t.parentId,
    projectName: p && canSeeProject_(d.user, p) ? p.name : '',
    projectColor: p ? p.color : '',
    parentTitle: parent && canSeeTask_(d.user, parent, d.projById) ? parent.title : '',
    title: t.title, notes: t.notes, assignees: assignees,
    assigneeNames: assignees.map(function (e) { return nameOf_(e, d.people); }),
    status: t.status || STATUS.TODO, priority: t.priority || '', dueDate: t.dueDate, repeat: t.repeat,
    createdBy: lc_(t.createdBy), createdByName: t.createdBy ? nameOf_(t.createdBy, d.people) : '',
    createdAt: t.createdAt, completedAt: t.completedAt,
    completedByName: t.completedBy ? nameOf_(t.completedBy, d.people) : '',
    done: t.status === STATUS.DONE,
    planned: isTemplate_(d.projById[t.projectId]), // a template's dates are a plan, never overdue
    overdue: t.status !== STATUS.DONE && !!t.dueDate && t.dueDate < d.today && !isTemplate_(d.projById[t.projectId]),
    subtasks: d.counts.subs[t.taskId] || 0, subtasksDone: d.counts.subsDone[t.taskId] || 0,
    comments: d.counts.comments[t.taskId] || 0, files: d.counts.files[t.taskId] || 0
  };
}

function projectView_(p, d) {
  var tasks = d.tasks.filter(function (t) { return t.projectId === p.projectId; });
  var open = tasks.filter(function (t) { return t.status !== STATUS.DONE; });
  var overdue = isTemplate_(p) ? [] : open.filter(function (t) { return t.dueDate && t.dueDate < d.today; });
  var next = sortTasks_(open.filter(function (t) { return t.dueDate; }))[0];
  var members = membersOf_(p);
  return {
    projectId: p.projectId, name: p.name, description: p.description, color: p.color || PROJECT_COLORS[0],
    ownerEmail: lc_(p.ownerEmail), ownerName: nameOf_(p.ownerEmail, d.people),
    members: members, memberNames: members.map(function (e) { return nameOf_(e, d.people); }),
    visibility: p.visibility || VISIBILITY.EVERYONE, status: p.status || PROJECT_STATUS.ACTIVE,
    startDate: p.startDate, dueDate: p.dueDate, team: p.team, hasFolder: !!p.folderId, template: isTemplate_(p),
    folderUrl: p.folderId ? 'https://drive.google.com/drive/folders/' + p.folderId : '',
    total: tasks.length, done: tasks.length - open.length, open: open.length, overdue: overdue.length,
    nextDue: next ? next.dueDate : '', nextTitle: next ? next.title : '',
    late: !isTemplate_(p) && p.status === PROJECT_STATUS.ACTIVE && !!p.dueDate && p.dueDate < d.today,
    mine: members.indexOf(d.user.email) >= 0 || open.some(function (t) { return assigneesOf_(t).indexOf(d.user.email) >= 0; }),
    canEdit: canEditProject_(d.user, p)
  };
}

function sidebarProjects_(d) {
  return d.workProjects.filter(function (p) { return p.status !== PROJECT_STATUS.ARCHIVED && p.status !== PROJECT_STATUS.DONE; })
    .map(function (p) { return { projectId: p.projectId, name: p.name, color: p.color || PROJECT_COLORS[0], status: p.status, mine: membersOf_(p).indexOf(d.user.email) >= 0 }; })
    .sort(function (a, b) { return a.name.toLowerCase() < b.name.toLowerCase() ? -1 : 1; });
}

function activityView_(a, d) {
  var t = a.taskId ? d.taskById[a.taskId] : null;
  var p = a.projectId ? d.projById[a.projectId] : null;
  return {
    at: a.at, type: a.type, text: a.text, by: a.by, byName: a.by ? nameOf_(a.by, d.people) : '',
    taskId: t ? a.taskId : '', taskTitle: t ? t.title : '', projectId: p ? a.projectId : '', projectName: p ? p.name : ''
  };
}

function visibleActivity_(d, filter, limit) {
  var rows = readTable_(TABLES.ACTIVITY).filter(filter);
  // Oldest first (ties keep their order), so we walk back from the newest.
  rows = rows.map(function (a, i) { return { a: a, i: i }; })
    .sort(function (x, y) { return x.a.at < y.a.at ? -1 : x.a.at > y.a.at ? 1 : x.i - y.i; })
    .map(function (x) { return x.a; });
  var out = [];
  for (var i = rows.length - 1; i >= 0 && out.length < limit; i--) {
    var a = rows[i];
    if (a.taskId) {
      var t = d.taskById[a.taskId];
      if (!t || !canSeeTask_(d.user, t, d.projById)) continue;
    } else if (a.projectId && !canSeeProject_(d.user, d.projById[a.projectId])) continue;
    out.push(activityView_(a, d));
  }
  return out;
}

/* ---------------- read API ---------------- */

function apiHome() {
  var d = load_();
  var me = d.user.email;
  var tomorrow = addDaysIso_(d.today, 1);
  var weekEnd = addDaysIso_(d.today, 7);
  var mine = d.workTasks.filter(function (t) { return t.status !== STATUS.DONE && assigneesOf_(t).indexOf(me) >= 0; });
  var focus = sortTasks_(mine.filter(function (t) { return t.dueDate && t.dueDate <= tomorrow; }));
  var waiting = sortTasks_(d.workTasks.filter(function (t) {
    var a = assigneesOf_(t);
    return t.status !== STATUS.DONE && lc_(t.createdBy) === me && a.length && a.indexOf(me) < 0 && t.dueDate && t.dueDate <= weekEnd;
  }));
  var projects = d.workProjects.filter(function (p) { return (p.status || PROJECT_STATUS.ACTIVE) === PROJECT_STATUS.ACTIVE; })
    .map(function (p) { return projectView_(p, d); })
    .sort(function (a, b) { return (b.mine - a.mine) || ((a.dueDate || '9999') < (b.dueDate || '9999') ? -1 : 1); });
  return {
    stats: {
      overdue: mine.filter(function (t) { return t.dueDate && t.dueDate < d.today; }).length,
      today: mine.filter(function (t) { return t.dueDate === d.today; }).length,
      week: mine.filter(function (t) { return t.dueDate && t.dueDate > d.today && t.dueDate <= weekEnd; }).length,
      open: mine.length
    },
    focus: focus.slice(0, 15).map(function (t) { return taskView_(t, d); }),
    waiting: waiting.slice(0, 10).map(function (t) { return taskView_(t, d); }),
    projects: projects.slice(0, 12),
    activity: visibleActivity_(d, function (a) { return !isTemplate_(d.projById[a.projectId]); }, 12)
  };
}

/** view: 'assigned' (to me) or 'created' (by me, for others). */
function apiMyTasks(view, showDone) {
  var d = load_();
  var me = d.user.email;
  var list = d.workTasks.filter(function (t) {
    var a = assigneesOf_(t);
    if (view === 'created') return lc_(t.createdBy) === me && a.length && a.indexOf(me) < 0;
    return a.indexOf(me) >= 0;
  });
  if (!showDone) list = list.filter(function (t) { return t.status !== STATUS.DONE; });
  else list = list.filter(function (t) { return t.status !== STATUS.DONE || (t.completedAt || '') >= addDaysIso_(d.today, -30); });
  return sortTasks_(list).map(function (t) { return taskView_(t, d); });
}

function apiProjects() {
  var d = load_({ noCounts: true });
  return d.visibleProjects.map(function (p) { return projectView_(p, d); })
    .sort(function (a, b) { return a.name.toLowerCase() < b.name.toLowerCase() ? -1 : 1; });
}

function apiProject(projectId) {
  var d = load_();
  var p = visibleProjectOrThrow_(d, projectId);
  var tasks = d.visibleTasks.filter(function (t) { return t.projectId === projectId; });
  var files = readTable_(TABLES.FILES).filter(function (f) { return f.projectId === projectId && f.removed !== 'Yes'; })
    .map(function (f) { return fileView_(f, d); }).reverse();
  return {
    project: projectView_(p, d),
    tasks: sortTasks_(tasks).map(function (t) { return taskView_(t, d); }),
    files: files,
    activity: visibleActivity_(d, function (a) { return a.projectId === projectId; }, 40)
  };
}

function apiTask(taskId) {
  var d = load_();
  var t = visibleTaskOrThrow_(d, taskId);
  var subtasks = sortTasks_(d.visibleTasks.filter(function (x) { return x.parentId === taskId; }));
  var p = d.projById[t.projectId];
  var user = d.user;
  return {
    task: taskView_(t, d),
    subtasks: subtasks.map(function (x) { return taskView_(x, d); }),
    comments: readTable_(TABLES.COMMENTS).filter(function (c) { return c.taskId === taskId; }).map(function (c) {
      return { commentId: c.commentId, by: lc_(c.by), byName: nameOf_(c.by, d.people), at: c.at, text: c.text, mine: lc_(c.by) === user.email };
    }),
    files: readTable_(TABLES.FILES).filter(function (f) { return f.taskId === taskId && f.removed !== 'Yes'; }).map(function (f) { return fileView_(f, d); }),
    activity: visibleActivity_(d, function (a) { return a.taskId === taskId; }, 30),
    can: { delete: canDeleteTask_(user, t, p), moveProject: !t.parentId }
  };
}

function apiTeam() {
  var d = load_({ noCounts: true });
  var weekEnd = addDaysIso_(d.today, 7);
  var open = d.workTasks.filter(function (t) { return t.status !== STATUS.DONE; });
  var doneWeek = d.workTasks.filter(function (t) { return t.status === STATUS.DONE && (t.completedAt || '').slice(0, 10) >= addDaysIso_(d.today, -7); });
  var people = d.people.map(function (p) {
    var mine = open.filter(function (t) { return assigneesOf_(t).indexOf(p.email) >= 0; });
    return {
      email: p.email, name: p.name || p.email.split('@')[0], team: p.team,
      open: mine.length,
      overdue: mine.filter(function (t) { return t.dueDate && t.dueDate < d.today; }).length,
      today: mine.filter(function (t) { return t.dueDate === d.today; }).length,
      week: mine.filter(function (t) { return t.dueDate && t.dueDate > d.today && t.dueDate <= weekEnd; }).length,
      noDate: mine.filter(function (t) { return !t.dueDate; }).length,
      doneWeek: doneWeek.filter(function (t) { return lc_(t.completedBy) === p.email; }).length,
      tasks: sortTasks_(mine).slice(0, 40).map(function (t) { return taskView_(t, d); })
    };
  }).sort(function (a, b) { return a.name.toLowerCase() < b.name.toLowerCase() ? -1 : 1; });
  var unassigned = sortTasks_(open.filter(function (t) { return !assigneesOf_(t).length && t.projectId; }));
  return { people: people, unassigned: unassigned.slice(0, 50).map(function (t) { return taskView_(t, d); }) };
}

/** Tasks due between start and end (inclusive), plus project deadlines. who: '' (everyone), or an email. */
function apiCalendar(start, end, who) {
  var d = load_({ noCounts: true });
  if (!isIso_(start) || !isIso_(end)) throw new Error('Pick a month.');
  who = lc_(who);
  var tasks = d.workTasks.filter(function (t) {
    if (!t.dueDate || t.dueDate < start || t.dueDate > end) return false;
    return !who || assigneesOf_(t).indexOf(who) >= 0;
  });
  var deadlines = d.workProjects.filter(function (p) {
    return p.dueDate && p.dueDate >= start && p.dueDate <= end && p.status !== PROJECT_STATUS.ARCHIVED;
  }).map(function (p) { return { projectId: p.projectId, name: p.name, color: p.color, dueDate: p.dueDate }; });
  return { tasks: sortTasks_(tasks).map(function (t) { return taskView_(t, d); }), deadlines: deadlines };
}

function apiSearch(q) {
  q = lc_(q);
  if (q.length < 2) return { tasks: [], projects: [] };
  var d = load_({ noCounts: true });
  var tasks = d.visibleTasks.filter(function (t) { return lc_(t.title + ' ' + t.notes).indexOf(q) >= 0; });
  tasks.sort(function (a, b) { return (a.status === STATUS.DONE) - (b.status === STATUS.DONE); });
  return {
    tasks: tasks.slice(0, 30).map(function (t) { return taskView_(t, d); }),
    projects: d.visibleProjects.filter(function (p) { return lc_(p.name + ' ' + p.description).indexOf(q) >= 0; })
      .slice(0, 10).map(function (p) { return { projectId: p.projectId, name: p.name, color: p.color, status: p.status }; })
  };
}

/* ---------------- projects ---------------- */

function cleanEmails_(list, people) {
  var out = [];
  [].concat(list || []).map(lc_).forEach(function (e) {
    if (e && personByEmail_(e, people) && out.indexOf(e) < 0) out.push(e);
  });
  return out;
}

function apiSaveProject(input) {
  input = input || {};
  var d = load_({ noCounts: true });
  var user = d.user;
  var name = text_(input.name, 120);
  if (name.length < 2) throw new Error('Give the project a name.');
  if (input.startDate && !isIso_(input.startDate)) throw new Error('Start date is not a date.');
  if (input.dueDate && !isIso_(input.dueDate)) throw new Error('Due date is not a date.');
  var visibility = input.visibility === VISIBILITY.MEMBERS ? VISIBILITY.MEMBERS : VISIBILITY.EVERYONE;
  var status = PROJECT_STATUSES.indexOf(input.status) >= 0 ? input.status : PROJECT_STATUS.ACTIVE;
  var color = /^#[0-9a-f]{6}$/i.test(input.color || '') ? input.color : '';
  var owner = lc_(input.ownerEmail) && personByEmail_(input.ownerEmail, d.people) ? lc_(input.ownerEmail) : '';
  var members = cleanEmails_(input.members, d.people);

  var result = withLock_(function () {
    var now = nowText_();
    if (input.projectId) {
      var p = findProject_(input.projectId);
      if (!canSeeProject_(user, p) || !canEditProject_(user, p)) throw new Error('Only the project\'s owner, its members or an admin can change it.');
      var before = membersOf_(p);
      var changes = [];
      if (p.name !== name) changes.push('renamed it to "' + name + '"');
      if ((p.status || PROJECT_STATUS.ACTIVE) !== status) changes.push('set status to ' + status);
      if ((p.dueDate || '') !== (input.dueDate || '')) changes.push(input.dueDate ? 'set the due date to ' + prettyIso_(input.dueDate) : 'removed the due date');
      if ((owner && owner !== lc_(p.ownerEmail)) || visibility !== (p.visibility || VISIBILITY.EVERYONE)) {
        if (!user.isAdmin && lc_(p.ownerEmail) !== user.email) throw new Error('Only the project owner or an admin can change the owner or who can see it.');
      }
      p.name = name;
      p.description = text_(input.description, MAX_TEXT);
      if (owner) p.ownerEmail = owner;
      p.members = members.filter(function (e) { return e !== lc_(p.ownerEmail); }).join(', ');
      p.visibility = visibility;
      p.status = status;
      if (color) p.color = color;
      p.startDate = input.startDate || '';
      p.dueDate = input.dueDate || '';
      p.team = text_(input.team, 80);
      if ('template' in input) p.template = input.template ? 'Yes' : '';
      p.updatedAt = now;
      updateRow_(TABLES.PROJECTS, p);
      if (changes.length) logActivity_(p.projectId, '', user.email, 'project', changes.join(', '));
      var added = membersOf_(p).filter(function (e) { return before.indexOf(e) < 0; });
      return { project: p, added: added, created: false };
    }
    var used = d.projects.length;
    var fresh = {
      projectId: newId_('P'), name: name, description: text_(input.description, MAX_TEXT),
      ownerEmail: owner || user.email, visibility: visibility, status: status,
      color: color || PROJECT_COLORS[used % PROJECT_COLORS.length],
      startDate: input.startDate || '', dueDate: input.dueDate || '', team: text_(input.team, 80),
      folderId: '', template: input.template ? 'Yes' : '', createdBy: user.email, createdAt: now, updatedAt: now
    };
    fresh.members = members.filter(function (e) { return e !== fresh.ownerEmail; }).join(', ');
    appendRows_(TABLES.PROJECTS, [fresh]);
    logActivity_(fresh.projectId, '', user.email, 'project', 'created the project');
    return { project: fresh, added: membersOf_(fresh).filter(function (e) { return e !== user.email; }), created: true };
  });

  var p = result.project;
  if (p.folderId) {
    try { shareProjectFolder_(p, d.people); } catch (e) { console.warn('Sharing folder: ' + e.message); }
  }
  notifyAddedToProject_(p, result.added, user, d.settings, d.people);
  // Turning a project into a template (or back) adds or removes its tasks' calendar events.
  if (!result.created) syncTasks_(d.tasks.filter(function (t) { return t.projectId === p.projectId; }).map(function (t) { return t.taskId; }));
  return { projectId: p.projectId };
}

/* ---------------- tasks ---------------- */

function canDeleteTask_(user, t, p) {
  return user.isAdmin || lc_(t.createdBy) === user.email || (p && lc_(p.ownerEmail) === user.email);
}

function cleanTaskFields_(input, d) {
  var f = {};
  if ('title' in input) {
    f.title = text_(input.title, 300);
    if (!f.title) throw new Error('A task needs a name.');
  }
  if ('notes' in input) f.notes = text_(input.notes, MAX_TEXT);
  if ('assignees' in input) f.assignees = cleanEmails_(input.assignees, d.people);
  if ('status' in input) {
    if (STATUSES.indexOf(input.status) < 0) throw new Error('Unknown status.');
    f.status = input.status;
  }
  if ('priority' in input) f.priority = /^[1-4]$/.test(String(input.priority)) ? String(input.priority) : '';
  if ('dueDate' in input) {
    if (input.dueDate && !isIso_(input.dueDate)) throw new Error('That due date is not a date.');
    f.dueDate = input.dueDate || '';
  }
  if ('repeat' in input) f.repeat = REPEATS.indexOf(input.repeat) >= 0 ? input.repeat : '';
  if ('projectId' in input) {
    f.projectId = input.projectId || '';
    if (f.projectId) visibleProjectOrThrow_(d, f.projectId);
  }
  return f;
}

function apiCreateTask(input) {
  input = input || {};
  var d = load_({ noCounts: true });
  var f = cleanTaskFields_({
    title: input.title, notes: input.notes || '', assignees: input.assignees || [], status: input.status || STATUS.TODO,
    priority: input.priority || '', dueDate: input.dueDate || '', repeat: input.repeat || '', projectId: input.projectId || ''
  }, d);
  var parent = null;
  if (input.parentId) {
    parent = visibleTaskOrThrow_(d, input.parentId);
    if (parent.parentId) throw new Error('Subtasks can\'t have their own subtasks. Add it to the main task instead.');
    f.projectId = parent.projectId;
  }
  if (!f.assignees.length && !f.projectId && !parent) f.assignees = [d.user.email]; // a personal to-do
  var t = createTask_(f, parent, d);
  if (!isTemplate_(d.projById[t.projectId])) notifyAssigned_(t, t.assignees.split(', ').filter(String), d.user, d.settings, d.people, d.projById[t.projectId]);
  syncTasks_([t.taskId]);
  return apiTask(t.taskId).task;
}

function createTask_(f, parent, d) {
  var now = nowText_();
  var t = {
    taskId: newId_('T'), projectId: f.projectId || '', parentId: parent ? parent.taskId : '', title: f.title,
    notes: f.notes || '', assignees: (f.assignees || []).join(', '), status: f.status || STATUS.TODO,
    priority: f.priority || '', dueDate: f.dueDate || '', repeat: f.repeat || '',
    createdBy: d.user.email, createdAt: now, completedAt: '', completedBy: '', updatedAt: now, deleted: ''
  };
  if (t.status === STATUS.DONE) { t.completedAt = now; t.completedBy = d.user.email; }
  withLock_(function () {
    appendRows_(TABLES.TASKS, [t]);
    logActivity_(t.projectId, t.taskId, d.user.email, 'created',
      parent ? 'added subtask "' + t.title + '" to "' + parent.title + '"' : 'created "' + t.title + '"');
  });
  d.tasks.push(t); d.taskById[t.taskId] = t;
  return t;
}

/** Quick add: "Order lilies fri p1 @kara #easter". context: { projectId, parentId } */
function apiQuickAdd(text, context) {
  context = context || {};
  var d = load_({ noCounts: true });
  var parsed = parseQuickAdd(text, d.today, d.people.map(personView_), d.workProjects.filter(function (p) {
    return p.status !== PROJECT_STATUS.ARCHIVED;
  }));
  if (!parsed.title) throw new Error('Type what needs doing.');
  return apiCreateTask({
    title: parsed.title, dueDate: parsed.dueDate, priority: parsed.priority, repeat: parsed.repeat,
    assignees: parsed.assignees.length ? parsed.assignees : (context.assignToMe ? [d.user.email] : []),
    projectId: parsed.projectId || context.projectId || '', parentId: context.parentId || '',
    status: STATUSES.indexOf(context.status) >= 0 ? context.status : ''
  });
}

/** Next due date for a repeating task, always after today. */
function nextDue_(due, repeat, today) {
  var d = isIso_(due) ? due : today;
  function step(x) {
    switch (repeat) {
      case 'Daily': return addDaysIso_(x, 1);
      case 'Weekdays':
        var n = addDaysIso_(x, 1);
        while ([0, 6].indexOf(parseIso_(n).getDay()) >= 0) n = addDaysIso_(n, 1);
        return n;
      case 'Weekly': return addDaysIso_(x, 7);
      case 'Every 2 weeks': return addDaysIso_(x, 14);
      case 'Monthly': return addMonthsIso_(due && isIso_(due) ? due : x, monthsFrom_(due, x) + 1);
      case 'Yearly': return addMonthsIso_(due && isIso_(due) ? due : x, monthsFrom_(due, x) + 12);
      default: return '';
    }
  }
  var next = step(d);
  for (var guard = 0; next && next <= today && guard < 1000; guard++) next = step(next);
  return next;
}

/** Whole months from `due` to `x`, so monthly repeats keep the original day (Jan 31 → Feb 28 → Mar 31). */
function monthsFrom_(due, x) {
  if (!isIso_(due)) return 0;
  var a = parseIso_(due), b = parseIso_(x);
  return (b.getFullYear() - a.getFullYear()) * 12 + (b.getMonth() - a.getMonth());
}

function apiUpdateTask(taskId, input) {
  input = input || {};
  var d = load_({ noCounts: true });
  var user = d.user;
  visibleTaskOrThrow_(d, taskId);
  var f = cleanTaskFields_(input, d);
  var effects = { newlyAssigned: [], completed: null };

  withLock_(function () {
    var t = findTask_(taskId);
    var all = readTable_(TABLES.TASKS);
    var subs = all.filter(function (x) { return x.parentId === taskId && x.deleted !== 'Yes'; });
    var now = nowText_();
    var notes = [];

    if ('projectId' in f && f.projectId !== t.projectId) {
      if (t.parentId) throw new Error('Move the main task, and its subtasks will move with it.');
      var dest = f.projectId ? d.projById[f.projectId].name : 'no project';
      notes.push(['moved', 'moved it to ' + dest]);
      t.projectId = f.projectId;
      subs.forEach(function (s) { s.projectId = f.projectId; s.updatedAt = now; updateRow_(TABLES.TASKS, s); });
    }
    if ('title' in f && f.title !== t.title) { notes.push(['edited', 'renamed it to "' + f.title + '"']); t.title = f.title; }
    if ('notes' in f && f.notes !== t.notes) { notes.push(['edited', 'updated the notes']); t.notes = f.notes; }
    if ('priority' in f && f.priority !== (t.priority || '')) {
      notes.push(['edited', f.priority ? 'set priority to ' + priorityLabel_(f.priority) : 'cleared the priority']);
      t.priority = f.priority;
    }
    if ('repeat' in f && f.repeat !== (t.repeat || '')) {
      notes.push(['edited', f.repeat ? 'set it to repeat ' + f.repeat.toLowerCase() : 'stopped it repeating']);
      t.repeat = f.repeat;
    }
    if ('dueDate' in f && f.dueDate !== (t.dueDate || '')) {
      notes.push(['due', f.dueDate ? 'set the due date to ' + prettyIso_(f.dueDate) : 'removed the due date']);
      t.dueDate = f.dueDate;
    }
    if ('assignees' in f) {
      var before = assigneesOf_(t);
      var added = f.assignees.filter(function (e) { return before.indexOf(e) < 0; });
      var removed = before.filter(function (e) { return f.assignees.indexOf(e) < 0; });
      if (added.length || removed.length) {
        notes.push(['assigned', (added.length ? 'assigned ' + added.map(function (e) { return nameOf_(e, d.people); }).join(', ') : '') +
          (added.length && removed.length ? ' and ' : '') +
          (removed.length ? 'unassigned ' + removed.map(function (e) { return nameOf_(e, d.people); }).join(', ') : '')]);
        effects.newlyAssigned = added;
      }
      t.assignees = f.assignees.join(', ');
    }
    if ('status' in f && f.status !== (t.status || STATUS.TODO)) {
      if (f.status === STATUS.DONE) {
        effects.completed = completeTask_(t, subs, user, now, d.today);
        notes.push(['completed', effects.completed.text]);
      } else {
        notes.push([t.status === STATUS.DONE ? 'reopened' : 'status', t.status === STATUS.DONE ? 'reopened it' : 'moved it to ' + f.status]);
        t.status = f.status;
        t.completedAt = ''; t.completedBy = '';
      }
    }
    if (!notes.length) return;
    t.updatedAt = now;
    updateRow_(TABLES.TASKS, t);
    notes.forEach(function (n) { logActivity_(t.projectId, t.taskId, user.email, n[0], n[1]); });
    effects.task = t;
  });

  if (effects.task) {
    var t = effects.task;
    var p = d.projById[t.projectId];
    if (!isTemplate_(p)) {
      if (effects.newlyAssigned.length) notifyAssigned_(t, effects.newlyAssigned, user, d.settings, d.people, p);
      if (effects.completed) notifyCompleted_(t, effects.completed, user, d.settings, d.people, p);
    }
    syncTasks_([taskId].concat(d.tasks.filter(function (x) { return x.parentId === taskId; }).map(function (x) { return x.taskId; })));
  }
  return apiTask(taskId);
}

/**
 * Marks a task done. A repeating task stays open and moves to its next date
 * instead (its subtasks reopen); a normal task's open subtasks are completed with it.
 */
function completeTask_(t, subs, user, now, today) {
  if (t.repeat && !t.parentId) {
    var next = nextDue_(t.dueDate, t.repeat, today);
    var was = t.dueDate;
    t.dueDate = next;
    t.status = STATUS.TODO;
    t.completedAt = ''; t.completedBy = '';
    subs.forEach(function (s) {
      if (s.status !== STATUS.DONE && !s.dueDate) return;
      if (s.dueDate && was) s.dueDate = addDaysIso_(s.dueDate, Math.round((parseIso_(next) - parseIso_(was)) / 86400000));
      s.status = STATUS.TODO; s.completedAt = ''; s.completedBy = ''; s.updatedAt = now;
      updateRow_(TABLES.TASKS, s);
    });
    return { repeated: true, next: next, text: 'completed it' + (was ? ' (due ' + prettyIso_(was) + ')' : '') + '; it repeats ' + t.repeat.toLowerCase() + ', next due ' + prettyIso_(next) };
  }
  t.status = STATUS.DONE;
  t.completedAt = now;
  t.completedBy = user.email;
  var closed = 0;
  subs.forEach(function (s) {
    if (s.status === STATUS.DONE) return;
    s.status = STATUS.DONE; s.completedAt = now; s.completedBy = user.email; s.updatedAt = now;
    updateRow_(TABLES.TASKS, s);
    closed++;
  });
  return { repeated: false, text: 'completed it' + (closed ? ' and ' + closed + ' open subtask' + (closed > 1 ? 's' : '') : '') };
}

function priorityLabel_(v) {
  for (var i = 0; i < PRIORITIES.length; i++) if (PRIORITIES[i].value === String(v)) return PRIORITIES[i].label;
  return 'Normal';
}

function apiSetDone(taskId, done) {
  return apiUpdateTask(taskId, { status: done ? STATUS.DONE : STATUS.TODO });
}

function apiDeleteTask(taskId) {
  var d = load_({ noCounts: true });
  var t = visibleTaskOrThrow_(d, taskId);
  if (!canDeleteTask_(d.user, t, d.projById[t.projectId])) {
    throw new Error('Only the person who created this task, the project owner or an admin can delete it. You can mark it done instead.');
  }
  withLock_(function () {
    var now = nowText_();
    readTable_(TABLES.TASKS).forEach(function (x) {
      if ((x.taskId === taskId || x.parentId === taskId) && x.deleted !== 'Yes') {
        x.deleted = 'Yes'; x.updatedAt = now;
        updateRow_(TABLES.TASKS, x);
      }
    });
    logActivity_(t.projectId, '', d.user.email, 'deleted', 'deleted "' + t.title + '"');
  });
  syncTasks_([taskId].concat(d.tasks.filter(function (x) { return x.parentId === taskId; }).map(function (x) { return x.taskId; })));
  return { ok: true, projectId: t.projectId, parentId: t.parentId };
}

/* ---------------- comments ---------------- */

/** People @mentioned in a comment, by first name, full name or email name. */
function mentionedIn_(text, people) {
  var found = [];
  String(text || '').replace(/@([\w.\-']+(?:\s[A-Z][\w'\-]+)?)/g, function (m, handle) {
    var h = handle.toLowerCase().replace(/[^a-z0-9 ]/g, '');
    people.forEach(function (p) {
      var name = String(p.name || '').toLowerCase().replace(/[^a-z0-9 ]/g, '');
      var first = name.split(' ')[0];
      var local = p.email.split('@')[0].replace(/[^a-z0-9]/g, '');
      var hit = name && (h === name || h.split(' ')[0] === first || h === first) || h.replace(/ /g, '') === local;
      if (hit && found.indexOf(p.email) < 0) found.push(p.email);
    });
    return m;
  });
  return found;
}

function apiAddComment(taskId, text) {
  var d = load_({ noCounts: true });
  var t = visibleTaskOrThrow_(d, taskId);
  text = text_(text, MAX_TEXT);
  if (!text) throw new Error('Write a comment first.');
  withLock_(function () {
    appendRows_(TABLES.COMMENTS, [{ commentId: newId_('C'), taskId: taskId, projectId: t.projectId, by: d.user.email, at: nowText_(), text: text }]);
    logActivity_(t.projectId, taskId, d.user.email, 'comment', 'commented: ' + text.slice(0, 140));
  });
  // Only people who can open the task hear about it.
  var mentioned = mentionedIn_(text, d.people).filter(function (e) {
    var p = personByEmail_(e, d.people);
    return canSeeTask_({ email: e, isAdmin: lc_(p.role) === lc_(ROLES.ADMIN) }, t, d.projById);
  });
  notifyComment_(t, text, mentioned, d.user, d.settings, d.people, d.projById[t.projectId]);
  return apiTask(taskId);
}

function apiDeleteComment(commentId) {
  var user = currentUser_();
  var taskId = withLock_(function () {
    var c = readTable_(TABLES.COMMENTS).filter(function (x) { return x.commentId === commentId; })[0];
    if (!c) throw new Error('That comment was not found.');
    if (lc_(c.by) !== user.email && !user.isAdmin) throw new Error('You can only delete your own comments.');
    sheet_(TABLES.COMMENTS).deleteRow(c._row);
    return c.taskId;
  });
  return apiTask(taskId);
}
