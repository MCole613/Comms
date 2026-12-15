/**
 * QuickAdd.gs — type a task the way you'd say it:
 *
 *   "Order Easter lilies fri p1 @kara #easter"
 *   "Send budget report every month on 12/1 @dana"
 *   "Call the plumber tomorrow"
 *
 * Dates: today, tomorrow, monday…sunday (mon, tue…), next friday, next week,
 *   in 3 days / in 2 weeks, dec 20, 20 dec, 12/20, 12/20/2027, 2026-12-20
 *   ("on", "by" or "due" in front is fine).
 * Priority: p1 (urgent) … p4 (low), or !!! / !! / !
 * Repeats: daily, every day, every weekday, weekly, every week, every 2 weeks,
 *   monthly, every month, yearly, every year, every monday (weekly from Monday)
 * People: @first name, @full.name or @the part of their email before the @
 * Project: #project name with no spaces (matches the start of the name)
 *
 * This one function runs on the server and is also sent to the page, so the
 * preview under the box matches what gets saved. It must not use anything
 * defined outside itself.
 */
function parseQuickAdd(text, today, people, projects) {
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function toIso(d) { return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
  var tp = String(today).split('-');
  var base = new Date(+tp[0], +tp[1] - 1, +tp[2]);
  function plusDays(n) { var d = new Date(base.getTime()); d.setDate(d.getDate() + n); return toIso(d); }
  function norm(s) { return String(s || '').toLowerCase().replace(/[^a-z0-9]/g, ''); }

  var DAYS = { sun: 0, sunday: 0, mon: 1, monday: 1, tue: 2, tues: 2, tuesday: 2, wed: 3, weds: 3, wednesday: 3,
    thu: 4, thur: 4, thurs: 4, thursday: 4, fri: 5, friday: 5, sat: 6, saturday: 6 };
  var MONTHS = { jan: 0, january: 0, feb: 1, february: 1, mar: 2, march: 2, apr: 3, april: 3, may: 4, jun: 5, june: 5,
    jul: 6, july: 6, aug: 7, august: 7, sep: 8, sept: 8, september: 8, oct: 9, october: 9, nov: 10, november: 10, dec: 11, december: 11 };
  var dayWords = Object.keys(DAYS).sort(function (a, b) { return b.length - a.length; }).join('|');
  var monthWords = Object.keys(MONTHS).sort(function (a, b) { return b.length - a.length; }).join('|');

  function nextWeekday(dow, skipToday) {
    var diff = (dow - base.getDay() + 7) % 7;
    if (diff === 0 && skipToday) diff = 7;
    return plusDays(diff);
  }
  function dateFromMonthDay(m, d, y) {
    if (d < 1 || d > 31 || m < 0 || m > 11) return '';
    var year = y ? (y < 100 ? 2000 + y : y) : base.getFullYear();
    var out = new Date(year, m, d);
    if (out.getMonth() !== m) return '';
    if (!y && toIso(out) < toIso(base)) out = new Date(year + 1, m, d);
    return toIso(out);
  }

  var out = { title: '', dueDate: '', priority: '', repeat: '', assignees: [], projectId: '', found: [] };
  var s = ' ' + String(text || '').replace(/\s+/g, ' ') + ' ';
  var END = '(?=[\\s,.;!?]|$)';
  var LEAD = '(?:\\s(?:on|by|due))?';

  function take(re, fn) {
    var hit = false;
    s = s.replace(re, function () {
      if (hit) return arguments[0];
      var r = fn.apply(null, arguments);
      if (r === false) return arguments[0];
      hit = true;
      return ' ';
    });
    return hit;
  }

  // Priority
  take(new RegExp('\\s(p[1-4]|!{1,3})' + END, 'i'), function (m, p) {
    out.priority = /^p/i.test(p) ? p.slice(1) : String(4 - p.length);
    out.found.push({ kind: 'priority', text: p });
  });

  // Repeats (and "every monday", which also sets the first date)
  take(new RegExp('\\s(every\\s+(' + dayWords + ')|every\\s+(day|weekday|week|other\\s+week|2\\s+weeks|two\\s+weeks|month|year)|daily|weekly|biweekly|monthly|yearly|annually)' + END, 'i'),
    function (m, all, dow, unit) {
      var w = String(unit || all).toLowerCase().replace(/\s+/g, ' ');
      if (dow) { out.repeat = 'Weekly'; out.dueDate = nextWeekday(DAYS[dow.toLowerCase()], false); }
      else if (w === 'day' || w === 'daily') out.repeat = 'Daily';
      else if (w === 'weekday') out.repeat = 'Weekdays';
      else if (w === 'week' || w === 'weekly') out.repeat = 'Weekly';
      else if (/other week|2 weeks|two weeks|biweekly/.test(w)) out.repeat = 'Every 2 weeks';
      else if (w === 'month' || w === 'monthly') out.repeat = 'Monthly';
      else out.repeat = 'Yearly';
      out.found.push({ kind: 'repeat', text: all });
    });

  // People
  var who = people || [];
  s = s.replace(/(\s)@([\w.\-']+)/g, function (m, sp, handle) {
    var h = norm(handle);
    var match = who.filter(function (p) {
      var name = String(p.name || '');
      return norm(name.split(' ')[0]) === h || norm(name) === h || norm(String(p.email).split('@')[0]) === h;
    })[0];
    if (!match) return m;
    if (out.assignees.indexOf(match.email) < 0) out.assignees.push(match.email);
    out.found.push({ kind: 'person', text: '@' + handle, email: match.email });
    return sp;
  });

  // Project
  take(/\s#([\w\-&]+)/, function (m, tag) {
    var t = norm(tag);
    var list = projects || [];
    var match = list.filter(function (p) { return norm(p.name) === t; })[0] ||
      list.filter(function (p) { return norm(p.name).indexOf(t) === 0; })[0];
    if (!match) return false;
    out.projectId = match.projectId;
    out.found.push({ kind: 'project', text: '#' + tag, projectId: match.projectId });
  });

  // Due date (the first one found wins)
  if (!out.dueDate) {
    var rules = [
      [LEAD + '\\s(today|tod|tonight)' + END, function () { return plusDays(0); }],
      [LEAD + '\\s(tomorrow|tmrw|tmr)' + END, function () { return plusDays(1); }],
      ['\\s(next\\s+week)' + END, function () { return nextWeekday(1, true); }],
      ['\\s(in\\s+(\\d{1,3})\\s+(days?|weeks?|months?))' + END, function (m, all, n, unit) {
        n = +n;
        if (/^d/i.test(unit)) return plusDays(n);
        if (/^w/i.test(unit)) return plusDays(7 * n);
        var d = new Date(base.getTime()); var day = d.getDate(); d.setDate(1); d.setMonth(d.getMonth() + n);
        d.setDate(Math.min(day, new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate()));
        return toIso(d);
      }],
      // "next friday" is the Friday of next week (weeks start on Monday)
      [LEAD + '\\s(next\\s+(' + dayWords + '))' + END, function (m, all, dow) {
        var monday = nextWeekday(1, true);
        var n = DAYS[dow.toLowerCase()];
        var p = String(monday).split('-');
        var d = new Date(+p[0], +p[1] - 1, +p[2] + (n === 0 ? 6 : n - 1));
        return toIso(d);
      }],
      [LEAD + '\\s((' + dayWords + '))' + END, function (m, all, dow) { return nextWeekday(DAYS[dow.toLowerCase()], false); }],
      [LEAD + '\\s((' + monthWords + ')\\.?\\s+(\\d{1,2})(?:st|nd|rd|th)?(?:,?\\s+(\\d{4}))?)' + END, function (m, all, mon, d, y) {
        return dateFromMonthDay(MONTHS[mon.toLowerCase()], +d, y ? +y : 0);
      }],
      [LEAD + '\\s((\\d{1,2})(?:st|nd|rd|th)?\\s+(' + monthWords + ')(?:\\s+(\\d{4}))?)' + END, function (m, all, d, mon, y) {
        return dateFromMonthDay(MONTHS[mon.toLowerCase()], +d, y ? +y : 0);
      }],
      [LEAD + '\\s((\\d{4})-(\\d{2})-(\\d{2}))' + END, function (m, all, y, mo, d) { return dateFromMonthDay(+mo - 1, +d, +y); }],
      [LEAD + '\\s((\\d{1,2})/(\\d{1,2})(?:/(\\d{2}|\\d{4}))?)' + END, function (m, all, mo, d, y) { return dateFromMonthDay(+mo - 1, +d, y ? +y : 0); }]
    ];
    for (var i = 0; i < rules.length && !out.dueDate; i++) {
      take(new RegExp(rules[i][0], 'i'), function () {
        var iso = rules[i][1].apply(null, arguments);
        if (!iso) return false;
        out.dueDate = iso;
        out.found.push({ kind: 'date', text: String(arguments[1]).trim() });
      });
    }
  }

  out.title = s.replace(/\s+/g, ' ').trim();
  return out;
}
