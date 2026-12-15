/**
 * Calendar.gs — puts tasks on people's Google Calendars.
 *
 * Every open task with a due date becomes an all-day event on one shared "Staff Tasks"
 * calendar (made by setup), with the people it's assigned to as guests, so it shows on
 * their own calendars. Done, deleted and undated tasks lose their event. Best effort:
 * a calendar problem never stops the task change itself.
 */

function calendarOn_(settings) {
  return /^yes/i.test(settings['Google Calendar sync'] || '') && !!settings['Task calendar ID'];
}

/** Finds or makes the tasks calendar and saves its ID in settings. */
function taskCalendar_(settings, create) {
  var id = settings['Task calendar ID'];
  var cal = id ? CalendarApp.getCalendarById(id) : null;
  if (!cal && create) {
    cal = CalendarApp.createCalendar((settings['Brand header text'] || 'Staff Tasks') + ' — Tasks', {
      summary: 'Task due dates from the staff task app. Edit tasks in the app, not here.',
      color: CalendarApp.Color.TURQUOISE
    });
    writeSettings_({ 'Task calendar ID': cal.getId() });
    settings['Task calendar ID'] = cal.getId();
  }
  return cal;
}

function wantsEvent_(t, p) {
  if (!t || /^yes/i.test(t.deleted) || t.status === STATUS.DONE || !isIso_(t.dueDate)) return false;
  if (p && (isTemplate_(p) || p.status === PROJECT_STATUS.ARCHIVED)) return false;
  return true;
}

function eventTitle_(t, p) {
  return (t.priority === '1' ? '‼ ' : '') + t.title + (p ? ' · ' + p.name : '');
}

function eventDescription_(t, p, people) {
  var lines = [];
  if (p) lines.push('Project: ' + p.name);
  var who = assigneesOf_(t).map(function (e) { return nameOf_(e, people); });
  if (who.length) lines.push('Assigned to: ' + who.join(', '));
  if (t.notes) lines.push('', String(t.notes).slice(0, 1500));
  var link = taskLink_(t.taskId);
  if (link) lines.push('', 'Open the task: ' + link);
  return lines.join('\n');
}

/** Brings the calendar in line with these tasks. Never throws. */
function syncTasks_(taskIds) {
  if (!taskIds || !taskIds.length) return 0;
  try {
    var settings = readSettings_();
    if (!calendarOn_(settings)) return 0;
    var cal = taskCalendar_(settings, false);
    if (!cal) return 0;
    var wanted = {};
    taskIds.forEach(function (id) { wanted[id] = true; });
    var tasks = readTable_(TABLES.TASKS).filter(function (t) { return wanted[t.taskId]; });
    var projById = {};
    readTable_(TABLES.PROJECTS).forEach(function (p) { projById[p.projectId] = p; });
    var people = readPeople_();
    var newIds = {};
    tasks.forEach(function (t) {
      try {
        var p = projById[t.projectId];
        var ev = t.calendarEventId ? cal.getEventById(t.calendarEventId) : null;
        if (!wantsEvent_(t, p)) {
          if (ev) ev.deleteEvent();
          if (t.calendarEventId) newIds[t.taskId] = '';
          return;
        }
        var guests = assigneesOf_(t).filter(isRealEmail_);
        var title = eventTitle_(t, p);
        var desc = eventDescription_(t, p, people);
        var day = parseIso_(t.dueDate);
        if (!ev) {
          ev = cal.createAllDayEvent(title, day, { description: desc, guests: guests.join(','), sendInvites: false });
          newIds[t.taskId] = ev.getId();
          return;
        }
        if (ev.getTitle() !== title) ev.setTitle(title);
        if (ev.getDescription() !== desc) ev.setDescription(desc);
        if (isoOf_(ev.getAllDayStartDate()) !== t.dueDate) ev.setAllDayDate(day);
        var have = ev.getGuestList().map(function (g) { return lc_(g.getEmail()); });
        guests.forEach(function (e) { if (have.indexOf(e) < 0) ev.addGuest(e); });
        have.forEach(function (e) { if (guests.indexOf(e) < 0) ev.removeGuest(e); });
      } catch (e) {
        console.warn('Calendar sync for ' + t.taskId + ': ' + e.message);
      }
    });
    var changed = Object.keys(newIds);
    if (changed.length) {
      withLock_(function () {
        readTable_(TABLES.TASKS).forEach(function (t) {
          if (t.taskId in newIds && t.calendarEventId !== newIds[t.taskId]) {
            t.calendarEventId = newIds[t.taskId];
            updateRow_(TABLES.TASKS, t);
          }
        });
      });
    }
    return tasks.length;
  } catch (e) {
    console.warn('Calendar sync: ' + e.message);
    return 0;
  }
}

/** Run from the editor to (re)build every event, e.g. after turning sync on. */
function resyncCalendar() {
  var settings = readSettings_();
  if (/^yes/i.test(settings['Google Calendar sync'] || '')) taskCalendar_(settings, true);
  var ids = readTable_(TABLES.TASKS).filter(function (t) {
    return t.calendarEventId || (!/^yes/i.test(t.deleted) && t.status !== STATUS.DONE && t.dueDate);
  }).map(function (t) { return t.taskId; });
  var n = syncTasks_(ids);
  Logger.log('Checked ' + n + ' tasks against the calendar.');
  return n;
}
