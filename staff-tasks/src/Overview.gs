/**
 * Overview.gs — the leadership page: every team's active projects, what's overdue and
 * what's at risk, on one screen. It shows only what the person looking can see.
 */

var RISK_DAYS = 14;      // a project due within this many days...
var RISK_PERCENT = 75;   // ...and less than this much done is at risk

function weekStartIso_(iso) {
  var day = parseIso_(iso).getDay(); // 0 Sunday
  return addDaysIso_(iso, -((day + 6) % 7)); // back to Monday
}

function apiOverview() {
  var d = load_({ noCounts: true });
  var today = d.today;
  var soon = addDaysIso_(today, RISK_DAYS);
  var weekAgo = addDaysIso_(today, -7);
  var weekAhead = addDaysIso_(today, 7);
  var doneDay = function (t) { return (t.completedAt || '').slice(0, 10); };
  var open = d.workTasks.filter(function (t) { return t.status !== STATUS.DONE; });
  var overdue = open.filter(function (t) { return t.dueDate && t.dueDate < today; });
  var doneWeek = d.workTasks.filter(function (t) { return t.status === STATUS.DONE && doneDay(t) >= weekAgo; });
  var active = d.workProjects.filter(function (p) { return (p.status || PROJECT_STATUS.ACTIVE) === PROJECT_STATUS.ACTIVE; });

  var personTeam = {};
  d.people.forEach(function (p) { personTeam[p.email] = p.team; });
  var teamOf = function (t) {
    var p = d.projById[t.projectId];
    if (p) return p.team || '';
    var a = assigneesOf_(t)[0];
    return (a && personTeam[a]) || '';
  };

  var projects = active.map(function (p) {
    var tasks = d.workTasks.filter(function (t) { return t.projectId === p.projectId; });
    var done = tasks.filter(function (t) { return t.status === STATUS.DONE; }).length;
    var late = tasks.filter(function (t) { return t.status !== STATUS.DONE && t.dueDate && t.dueDate < today; });
    var pct = tasks.length ? Math.round(done * 100 / tasks.length) : 0;
    var reasons = [];
    if (p.dueDate && p.dueDate < today) reasons.push('Past its due date');
    if (late.length) reasons.push(late.length + ' overdue task' + (late.length === 1 ? '' : 's'));
    if (p.dueDate && p.dueDate >= today && p.dueDate <= soon && pct < RISK_PERCENT) {
      reasons.push('Due ' + (p.dueDate === today ? 'today' : 'in ' + daysBetween_(today, p.dueDate) + ' days') + ', ' + pct + '% done');
    }
    var v = projectView_(p, d);
    v.total = tasks.length; v.done = done; v.pct = pct; v.overdue = late.length;
    v.open = tasks.length - done;
    v.reasons = reasons;
    v.owner = nameOf_(p.ownerEmail, d.people);
    v.oldestLate = late.map(function (t) { return t.dueDate; }).sort()[0] || '';
    return v;
  });

  var atRisk = projects.filter(function (p) { return p.reasons.length; }).sort(function (a, b) {
    return (b.reasons.length - a.reasons.length) || (b.overdue - a.overdue) || ((a.dueDate || '9999') < (b.dueDate || '9999') ? -1 : 1);
  });

  // By team. Teams from settings come first, in their order, then any others in use.
  var names = splitList_(d.settings['Teams']);
  var rows = {};
  var row = function (name) {
    if (!rows[name]) rows[name] = { team: name, projects: 0, open: 0, overdue: 0, dueWeek: 0, doneWeek: 0, atRisk: 0 };
    return rows[name];
  };
  names.forEach(row);
  projects.forEach(function (p) { var r = row(p.team || ''); r.projects++; if (p.reasons.length) r.atRisk++; });
  open.forEach(function (t) {
    var r = row(teamOf(t));
    r.open++;
    if (t.dueDate && t.dueDate < today) r.overdue++;
    else if (t.dueDate && t.dueDate <= weekAhead) r.dueWeek++;
  });
  doneWeek.forEach(function (t) { row(teamOf(t)).doneWeek++; });
  var teams = Object.keys(rows).map(function (k) { return rows[k]; })
    .filter(function (r) { return r.projects || r.open || r.doneWeek; })
    .sort(function (a, b) {
      var ia = names.indexOf(a.team), ib = names.indexOf(b.team);
      if (!a.team) return 1;
      if (!b.team) return -1;
      return (ia < 0 ? 999 : ia) - (ib < 0 ? 999 : ib) || (a.team < b.team ? -1 : 1);
    });

  // Project deadlines in the next 30 days.
  var horizon = addDaysIso_(today, 30);
  var deadlines = projects.filter(function (p) { return p.dueDate && p.dueDate >= today && p.dueDate <= horizon; })
    .sort(function (a, b) { return a.dueDate < b.dueDate ? -1 : 1; });

  // Tasks finished per week, the last 8 weeks (this week last).
  var thisWeek = weekStartIso_(today);
  var weeks = [];
  for (var i = 7; i >= 0; i--) weeks.push({ start: addDaysIso_(thisWeek, -7 * i), done: 0 });
  var first = weeks[0].start;
  d.workTasks.forEach(function (t) {
    var day = doneDay(t);
    if (t.status !== STATUS.DONE || !isIso_(day) || day < first) return;
    var w = weekStartIso_(day);
    weeks.forEach(function (x) { if (x.start === w) x.done++; });
  });

  // The longest-overdue tasks, so leaders can ask about the right things.
  var oldest = sortTasks_(overdue.slice()).slice(0, 12).map(function (t) { return taskView_(t, d); });

  return {
    today: today,
    kpis: {
      projects: active.length, open: open.length, overdue: overdue.length, doneWeek: doneWeek.length,
      atRisk: atRisk.length, unassigned: open.filter(function (t) { return t.projectId && !assigneesOf_(t).length; }).length
    },
    atRisk: atRisk,
    teams: teams,
    deadlines: deadlines,
    weeks: weeks,
    overdue: oldest,
    projects: projects.sort(function (a, b) { return (a.team || '~') < (b.team || '~') ? -1 : (a.team || '~') > (b.team || '~') ? 1 : (a.dueDate || '9999') < (b.dueDate || '9999') ? -1 : 1; })
  };
}
