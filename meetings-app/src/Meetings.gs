/**
 * Meetings.gs — find a time, send the Google Calendar invite, remind people.
 *
 * Three ways a meeting starts:
 *   Poll      the host offers several open times and each guest marks what works.
 *   Set time  the host already knows the time; the invite goes straight out.
 *   Booking   someone (often outside the church) opens a staff member's booking
 *             link and asks for one of their open times.
 *
 * Guests never sign in. Each has a private link (?m=token). Meetings are
 * visible only to the person who made them and the host, not even to admins.
 * Times are stored as 'YYYY-MM-DD HH:mm' in the script's time zone.
 */

var MEETING = { ASKING: 'Waiting for answers', BOOKED: 'Booked', CANCELLED: 'Cancelled', REQUESTED: 'Requested', DECLINED: 'Declined' };
var MAX_OPTIONS = 12;
var MAX_GUESTS = 60;
var MAX_DAYS = 60;

/* ---------------- times ---------------- */

function toDate_(t) {
  var m = /^(\d{4})-(\d{2})-(\d{2}) (\d{2}):(\d{2})$/.exec(String(t));
  if (!m) throw new Error('That is not a valid time.');
  return new Date(+m[1], +m[2] - 1, +m[3], +m[4], +m[5]);
}
function fromDate_(d) { return Utilities.formatDate(d, Session.getScriptTimeZone(), 'yyyy-MM-dd HH:mm'); }
function clock_(t) { var h = +t.slice(11, 13); return ((h % 12) || 12) + ':' + t.slice(14, 16) + (h < 12 ? ' AM' : ' PM'); }
function longTime_(t) { return prettyIso(t.slice(0, 10)) + ', ' + clock_(t); }
/** Short and plain for texts: 'Fri Jan 8, 2:00 PM'. */
function shortTime_(t) {
  var d = toDate_(t);
  return ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][d.getDay()] + ' ' +
    ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][d.getMonth()] + ' ' + d.getDate() + ', ' + clock_(t);
}
function minutes_(hhmm) { var m = /^(\d{1,2}):(\d{2})$/.exec(String(hhmm)); return m ? +m[1] * 60 + +m[2] : NaN; }

/* ---------------- availability ---------------- */

/** Busy blocks for these calendars, plus any calendars Google wouldn't show us. */
function busyTimes_(emails, from, to) {
  var res = Calendar.Freebusy.query({
    timeMin: from.toISOString(), timeMax: to.toISOString(), timeZone: Session.getScriptTimeZone(),
    items: emails.map(function (e) { return { id: e }; })
  });
  var out = { busy: [], unreadable: [] };
  emails.forEach(function (e) {
    var c = (res.calendars || {})[e];
    if (!c || (c.errors && c.errors.length)) { out.unreadable.push(e); return; }
    (c.busy || []).forEach(function (b) { out.busy.push([new Date(b.start).getTime(), new Date(b.end).getTime()]); });
  });
  return out;
}

/** What the app can do with someone's calendar: 'full' (read and add), 'read' (busy times only) or 'none'. */
function calendarAccess_(email) {
  try {
    var role = Calendar.Events.list(email, { maxResults: 1 }).accessRole;
    if (role === 'owner' || role === 'writer') return 'full';
  } catch (e) { /* not shared for editing: see whether busy times show */ }
  var now = new Date();
  return busyTimes_([email], now, new Date(now.getTime() + 86400000)).unreadable.length ? 'none' : 'read';
}
function apiMyCalendar() {
  var user = currentUser_();
  return { access: calendarAccess_(user.email), account: lc_(Session.getEffectiveUser().getEmail()) };
}
/** For admins: whose calendar is connected. */
function apiStaffCalendars() {
  assertAdmin_(currentUser_());
  return readPeople_().map(function (p) {
    var access;
    try { access = calendarAccess_(p.email); } catch (e) { access = 'unknown'; }
    return { name: p.name || p.email, email: p.email, access: access };
  });
}

function isFree_(start, length, busy) {
  var s = toDate_(start).getTime(), e = s + length * 60000;
  return !busy.some(function (b) { return b[0] < e && b[1] > s; });
}

/** Every open start time between two dates, inside the daily hours. */
function openTimes_(o, busy) {
  var out = [];
  var step = o.length < 30 ? 15 : 30;
  var first = minutes_(o.dayStart), last = minutes_(o.dayEnd) - o.length;
  for (var day = o.from; day <= o.to; day = addDaysIso(day, 1)) {
    if (o.weekdays.indexOf(toDate_(day + ' 12:00').getDay()) < 0) continue;
    for (var m = first; m <= last; m += step) {
      var t = day + ' ' + ('0' + Math.floor(m / 60)).slice(-2) + ':' + ('0' + (m % 60)).slice(-2);
      if (toDate_(t).getTime() >= o.earliest && isFree_(t, o.length, busy)) out.push(t);
    }
  }
  return out;
}

function hours_(o) {
  var length = parseInt(o.length, 10);
  if (!(length >= 10 && length <= 480)) throw new Error('Choose how long the meeting is.');
  var a = minutes_(o.dayStart), b = minutes_(o.dayEnd);
  if (!(a >= 0 && b <= 1440 && b - a >= length)) throw new Error('The end of the day has to be later than the start, with room for the meeting.');
  var weekdays = [].concat(o.weekdays || []).map(Number).filter(function (d) { return d >= 0 && d <= 6; });
  if (!weekdays.length) throw new Error('Choose at least one day of the week.');
  return { length: length, dayStart: o.dayStart, dayEnd: o.dayEnd, weekdays: weekdays };
}

/** Open times for the host and any teammates who have to be there. */
function apiOpenTimes(o) {
  var user = currentUser_();
  o = o || {};
  var h = hours_(o);
  var people = readPeople_();
  var emails = [hostEmail_(o.host, user, people)].concat(teamEmails_(o.team, people));
  emails = emails.filter(function (e, i) { return emails.indexOf(e) === i; });
  if (!/^\d{4}-\d{2}-\d{2}$/.test(o.from) || !/^\d{4}-\d{2}-\d{2}$/.test(o.to) || o.to < o.from) throw new Error('Choose a first and last day.');
  h.from = o.from < todayIso_() ? todayIso_() : o.from;
  h.to = o.to > addDaysIso(h.from, MAX_DAYS) ? addDaysIso(h.from, MAX_DAYS) : o.to;
  h.earliest = new Date().getTime();
  var cal = busyTimes_(emails, toDate_(h.from + ' 00:00'), toDate_(addDaysIso(h.to, 1) + ' 00:00'));
  return { times: openTimes_(h, cal.busy), unreadable: cal.unreadable.map(function (e) { return nameOf_(e, people); }) };
}

/* ---------------- who may do what ---------------- */

function hostEmail_(email, user, people) {
  email = lc_(email) || user.email;
  if (email !== user.email && !personByEmail_(email, people)) throw new Error('Choose a host from the list.');
  return email;
}
function teamEmails_(team, people) {
  return [].concat(team || []).map(lc_).filter(function (e) { return e && personByEmail_(e, people); });
}
/** The meeting, if this person made it or hosts it. */
function myMeeting_(id, user) {
  var m = readTable_(TABLES.MEETINGS).filter(function (x) { return x.meetingId === id; })[0];
  if (!m || (m.createdBy !== user.email && m.host !== user.email)) throw new Error('That meeting was not found.');
  return m;
}
function guestsOf_(id) { return readTable_(TABLES.GUESTS).filter(function (g) { return g.meetingId === id; }); }

/* ---------------- reading and checking input ---------------- */

function cleanGuests_(list, taken) {
  var seen = {};
  taken.forEach(function (e) { if (e) seen[e] = true; });
  var out = [];
  [].concat(list || []).forEach(function (g) {
    var name = String(g.name || '').trim().slice(0, 100), email = lc_(g.email), raw = String(g.phone || '').trim();
    if (!name && !email && !raw) return;
    var who = name || email || raw;
    if (email && !validEmail_(email)) throw new Error('Check the email address for ' + who + '.');
    var phone = phone_(raw);
    if (raw && !phone) throw new Error('Check the phone number for ' + who + '. Use 10 digits, like 412-555-0100.');
    if (!email && !phone) throw new Error('Add an email address or a phone number for ' + who + '.');
    if (!email && !smsConfig_()) throw new Error('Texting is not set up yet, so ' + who + ' needs an email address.');
    if (seen[email] || (!email && seen[phone])) return; // listed twice, or already the host
    seen[email || phone] = true;
    out.push({
      guestId: Utilities.getUuid(), token: Utilities.getUuid().replace(/-/g, ''), name: name || email || phone,
      email: email, phone: phone, texts: phone ? 'Yes' : 'No', answers: '', note: '', answeredAt: '', problem: ''
    });
  });
  if (out.length > MAX_GUESTS) throw new Error('A meeting can have up to ' + MAX_GUESTS + ' guests.');
  return out;
}

/** Do we ask guests for a mobile number? 'required', 'optional' or 'no'. */
function askPhone_(v) { return ['required', 'no'].indexOf(v) >= 0 ? v : 'optional'; }

function reminderFields_(o, rec) {
  rec.askPhone = askPhone_(o.askPhone);
  rec.remindVia = ['both', 'text', 'email'].indexOf(o.remindVia) >= 0 ? o.remindVia : 'both';
  rec.reminders = [].concat(o.reminders || []).map(Number).filter(function (n) { return n >= 10 && n <= 20160; }).join(',');
}

function nextMeetingId_() {
  var prefix = 'MTG-' + todayIso_().slice(0, 4) + '-', max = 0;
  readTable_(TABLES.MEETINGS).forEach(function (m) { if (m.meetingId.indexOf(prefix) === 0) max = Math.max(max, parseInt(m.meetingId.slice(prefix.length), 10) || 0); });
  return prefix + ('00' + (max + 1)).slice(-3);
}

/* ---------------- staff API ---------------- */

function meetingCard_(m, guests, people) {
  return {
    meetingId: m.meetingId, title: m.title, status: m.status, host: m.host, hostName: nameOf_(m.host, people), start: m.start,
    asked: m.status === MEETING.REQUESTED ? m.options : '', length: Number(m.length), guests: guests.map(function (g) { return g.name; }),
    answered: guests.filter(function (g) { return g.answeredAt; }).length, updatedAt: m.updatedAt
  };
}

function apiMeetings() {
  var user = currentUser_();
  var people = readPeople_();
  var guests = readTable_(TABLES.GUESTS);
  var mine = readTable_(TABLES.MEETINGS).filter(function (m) { return m.createdBy === user.email || m.host === user.email; });
  return {
    smsReady: !!smsConfig_(),
    staff: people.map(function (p) { return { email: p.email, name: p.name || p.email }; }),
    links: readTable_(TABLES.BOOKING).filter(function (b) { return b.owner === user.email; }).map(bookingView_),
    meetings: mine.map(function (m) { return meetingCard_(m, guests.filter(function (g) { return g.meetingId === m.meetingId; }), people); }).reverse(),
    // So a group can be invited again without retyping it.
    groups: mine.slice(-15).reverse().map(function (m) {
      return { title: m.title, guests: guests.filter(function (g) { return g.meetingId === m.meetingId; }).map(function (g) { return { name: g.name, email: g.email, phone: g.phone }; }) };
    }).filter(function (x) { return x.guests.length; })
  };
}

function apiMeeting(id) {
  var user = currentUser_();
  var m = myMeeting_(id, user);
  var rsvp = {};
  if (m.status === MEETING.BOOKED) {
    // The host may have moved or deleted it in Google Calendar.
    var synced = syncMeeting_(m);
    m = synced.meeting; rsvp = synced.rsvp;
  }
  var people = readPeople_();
  var guests = guestsOf_(id);
  var view = meetingCard_(m, guests, people);
  ['location', 'notes', 'mode', 'autoBook', 'hideGuests', 'askPhone', 'meet', 'meetLink', 'eventLink', 'remindVia', 'reminders'].forEach(function (k) { view[k] = m[k]; });
  view.smsReady = !!smsConfig_();
  view.team = splitList_(m.team).map(function (e) { return { email: e, name: nameOf_(e, people) }; });
  view.options = tally_(m, guests);
  view.guests = guests.map(function (g) {
    return { name: g.name, email: g.email, phone: g.phone, texts: g.texts, note: g.note, answered: !!g.answeredAt, problem: g.problem, rsvp: rsvp[g.email] || '', link: guestLink_(g) };
  });
  return view;
}

/** Each offered time with who can make it; `best` marks the strongest one. */
function tally_(m, guests) {
  var list = splitList_(m.options).map(function (t) {
    var o = { start: t, yes: [], maybe: [], no: [], past: toDate_(t).getTime() <= new Date().getTime() };
    guests.forEach(function (g) { var a = answers_(g)[t]; if (o[a] && g.answeredAt) o[a].push(g.name); });
    return o;
  });
  var top = list.filter(function (o) { return !o.past && o.yes.length + o.maybe.length; }).sort(function (a, b) {
    return (b.yes.length + b.maybe.length) - (a.yes.length + a.maybe.length) || b.yes.length - a.yes.length || (a.start < b.start ? -1 : 1);
  })[0];
  if (top) top.best = true;
  return list;
}
function answers_(g) { try { return JSON.parse(g.answers || '{}'); } catch (e) { return {}; } }

/**
 * o: title, host, team[], length, location, notes, meet, mode ('poll' | 'fixed'), options[],
 *    guests[{name,email,phone}], autoBook, hideGuests, remindVia, reminders[], replaces
 */
function apiCreateMeeting(o) {
  var user = currentUser_();
  o = o || {};
  var people = readPeople_();
  var now = new Date().getTime();
  var m = {
    createdBy: user.email, host: hostEmail_(o.host, user, people), title: String(o.title || '').trim().slice(0, 150),
    location: String(o.location || '').trim().slice(0, 300), notes: String(o.notes || '').trim().slice(0, 3000),
    length: parseInt(o.length, 10), mode: o.mode === 'fixed' ? 'fixed' : 'poll', status: MEETING.ASKING, created: nowText_(), updatedAt: nowText_(),
    autoBook: o.autoBook ? 'Yes' : 'No', hideGuests: o.hideGuests ? 'Yes' : 'No', meet: o.meet ? 'Yes' : 'No'
  };
  m.team = teamEmails_(o.team, people).filter(function (e) { return e !== m.host; }).join(',');
  if (!m.title) throw new Error('Give the meeting a name.');
  if (!(m.length >= 10 && m.length <= 480)) throw new Error('Choose how long the meeting is.');
  var options = [].concat(o.options || []).map(String).sort();
  options = options.filter(function (t, i) { return options.indexOf(t) === i; });
  options.forEach(function (t) { if (toDate_(t).getTime() <= now) throw new Error(longTime_(t) + ' has already passed.'); });
  if (!options.length) throw new Error(m.mode === 'fixed' ? 'Choose the time.' : 'Choose at least one time to offer.');
  if (m.mode === 'fixed' && options.length > 1) throw new Error('Choose just one time, or let people pick.');
  if (options.length > MAX_OPTIONS) throw new Error('Offer up to ' + MAX_OPTIONS + ' times. More than that is hard to answer on a phone.');
  m.options = options.join(',');
  reminderFields_(o, m);
  var guests = cleanGuests_(o.guests, [m.host].concat(splitList_(m.team)));
  if (!guests.length) throw new Error('Add at least one person to invite.');

  withLock_(function () {
    m.meetingId = nextMeetingId_();
    guests.forEach(function (g) { g.meetingId = m.meetingId; });
    if (m.mode === 'fixed') putOnCalendar_(m, guests, options[0]);
    appendRows_(TABLES.MEETINGS, [m]);
    appendRows_(TABLES.GUESTS, guests);
    // Offering other times in answer to a booking request closes that request.
    if (o.replaces) {
      var old = myMeeting_(String(o.replaces), user);
      if (old.status === MEETING.REQUESTED) { old.status = MEETING.DECLINED; old.updatedAt = nowText_(); updateRow_(TABLES.MEETINGS, old); }
    }
  });
  if (m.mode === 'fixed') tellBooked_(m, people); else askGuests_(m, guests, people, false);
  return { meetingId: m.meetingId, status: m.status };
}

function apiAddGuests(id, list) {
  var user = currentUser_();
  var m, fresh;
  withLock_(function () {
    m = myMeeting_(id, user);
    if (m.status !== MEETING.ASKING) throw new Error('This meeting is no longer collecting answers.');
    var have = guestsOf_(id);
    fresh = cleanGuests_(list, [m.host].concat(splitList_(m.team), have.map(function (g) { return g.email || g.phone; })));
    if (!fresh.length) throw new Error('Add someone who isn\'t already invited.');
    if (have.length + fresh.length > MAX_GUESTS) throw new Error('A meeting can have up to ' + MAX_GUESTS + ' guests.');
    fresh.forEach(function (g) { g.meetingId = id; });
    appendRows_(TABLES.GUESTS, fresh);
  });
  askGuests_(m, fresh, readPeople_(), false);
  return { added: fresh.length };
}

/** Asks again, only the people who haven't answered. */
function apiNudgeGuests(id) {
  var user = currentUser_();
  var m = myMeeting_(id, user);
  if (m.status !== MEETING.ASKING) throw new Error('This meeting is no longer collecting answers.');
  var cache = CacheService.getScriptCache();
  if (cache.get('nudge:' + id)) throw new Error('You just sent a reminder. Give people a little time to answer.');
  var waiting = guestsOf_(id).filter(function (g) { return !g.answeredAt; });
  if (!waiting.length) throw new Error('Everyone has answered.');
  cache.put('nudge:' + id, '1', 3600);
  askGuests_(m, waiting, readPeople_(), true);
  return { asked: waiting.length };
}

function apiBookMeeting(id, start) {
  var user = currentUser_();
  var m;
  withLock_(function () {
    m = myMeeting_(id, user);
    if (m.status !== MEETING.ASKING) throw new Error('This meeting is no longer collecting answers.');
    if (splitList_(m.options).indexOf(start) < 0) throw new Error('Choose one of the times you offered.');
    if (toDate_(start).getTime() <= new Date().getTime()) throw new Error('That time has already passed.');
    putOnCalendar_(m, guestsOf_(id), start);
    updateRow_(TABLES.MEETINGS, m);
  });
  tellBooked_(m, readPeople_());
  return { ok: true };
}

/** Approve or decline a time someone asked for through a booking link. */
function apiAnswerRequest(id, approve, message) {
  var user = currentUser_();
  var m;
  withLock_(function () {
    m = myMeeting_(id, user);
    if (m.status !== MEETING.REQUESTED) throw new Error('This request has already been answered.');
    if (approve) {
      if (toDate_(m.options).getTime() <= new Date().getTime()) throw new Error('That time has already passed. Offer other times instead.');
      putOnCalendar_(m, guestsOf_(id), m.options);
    } else { m.status = MEETING.DECLINED; m.updatedAt = nowText_(); }
    updateRow_(TABLES.MEETINGS, m);
  });
  var people = readPeople_();
  if (approve) { tellBooked_(m, people); return { ok: true }; }
  var s = readSettings_();
  message = String(message || '').trim().slice(0, 2000);
  eachGuest_(guestsOf_(id), function (g) {
    send_(s, { to: g.email, replyTo: m.host, subject: 'About your meeting request',
      html: '<p>Hi ' + esc_(first_(g.name)) + ', ' + esc_(nameOf_(m.host, people)) + ' isn\'t able to meet on ' + esc_(longTime_(m.options)) + '.</p>' +
        (message ? '<p style="background:#f7f9fa;padding:12px;border-radius:6px">' + escBr_(message) + '</p>' : '') + '<p>You can reply to this email to reach them.</p>' });
  });
  return { ok: true };
}

function apiCancelMeeting(id, message) {
  var user = currentUser_();
  var m, was;
  message = String(message || '').trim().slice(0, 1000);
  withLock_(function () {
    m = myMeeting_(id, user);
    was = m.status;
    if (was !== MEETING.ASKING && was !== MEETING.BOOKED) throw new Error('This meeting is already closed.');
    if (was === MEETING.BOOKED) {
      try { Calendar.Events.remove(m.calendarId, m.eventId, { sendUpdates: 'all' }); }
      catch (e) { if (!/deleted|not found|404|410/i.test(e.message)) throw e; }
    }
    m.status = MEETING.CANCELLED; m.updatedAt = nowText_();
    updateRow_(TABLES.MEETINGS, m);
  });
  tellCancelled_(m, was === MEETING.BOOKED, message);
  return { ok: true };
}

/* ---------------- Google Calendar ---------------- */

/** Creates the event and invites everyone. Changes m; the caller saves it. */
function putOnCalendar_(m, guests, start) {
  var tz = Session.getScriptTimeZone();
  var s = toDate_(start), e = new Date(s.getTime() + Number(m.length) * 60000);
  function event(withHost) {
    var emails = splitList_(m.team).concat(guests.map(function (g) { return g.email; })).filter(String);
    if (withHost) emails.unshift(m.host);
    var ev = {
      summary: m.title, location: m.location, description: m.notes,
      start: { dateTime: s.toISOString(), timeZone: tz }, end: { dateTime: e.toISOString(), timeZone: tz },
      attendees: emails.filter(function (x, i) { return emails.indexOf(x) === i; }).map(function (x) { return { email: x }; }),
      guestsCanSeeOtherGuests: m.hideGuests !== 'Yes', guestsCanInviteOthers: false
    };
    if (m.meet === 'Yes') ev.conferenceData = { createRequest: { requestId: Utilities.getUuid(), conferenceSolutionKey: { type: 'hangoutsMeet' } } };
    return ev;
  }
  var opts = { sendUpdates: 'all', conferenceDataVersion: m.meet === 'Yes' ? 1 : 0 };
  var made;
  try {
    made = Calendar.Events.insert(event(false), m.host, opts);
    m.calendarId = m.host;
  } catch (err) {
    // The app can't edit this host's calendar: use its own, and invite the host too.
    if (!/not found|forbidden|access|permission|403|404/i.test(err.message)) throw err;
    made = Calendar.Events.insert(event(true), 'primary', opts);
    m.calendarId = 'primary';
  }
  m.eventId = made.id;
  m.eventLink = made.htmlLink || '';
  m.meetLink = made.hangoutLink || '';
  m.status = MEETING.BOOKED;
  m.updatedAt = nowText_();
  setStart_(m, start);
}

/** Reminders whose moment has already gone by don't get sent late. */
function setStart_(m, start) {
  m.start = start;
  m.remindersSent = passedReminders_(m).join(',');
}
function passedReminders_(m) {
  var now = new Date().getTime(), s = toDate_(m.start).getTime();
  return splitList_(m.reminders).filter(function (min) { return s - Number(min) * 60000 <= now; });
}

/** Picks up changes the host made in Google Calendar: moved, deleted, and who said yes or no. */
function syncMeeting_(m) {
  var ev, rsvp = {};
  try {
    ev = Calendar.Events.get(m.calendarId, m.eventId);
  } catch (e) {
    if (!/deleted|not found|404|410/i.test(e.message)) { console.warn('Could not check ' + m.meetingId + ': ' + e.message); return { meeting: m, rsvp: rsvp }; }
    ev = { status: 'cancelled' };
  }
  (ev.attendees || []).forEach(function (a) { rsvp[lc_(a.email)] = a.responseStatus; });
  var gone = ev.status === 'cancelled';
  var start = !gone && ev.start && ev.start.dateTime ? fromDate_(new Date(ev.start.dateTime)) : m.start;
  var change = '';
  if (gone || start !== m.start) {
    withLock_(function () {
      m = readTable_(TABLES.MEETINGS).filter(function (x) { return x.meetingId === m.meetingId; })[0];
      if (m.status !== MEETING.BOOKED) return;
      if (gone) { m.status = MEETING.CANCELLED; change = 'cancelled'; }
      else if (start !== m.start) {
        setStart_(m, start); change = 'moved';
        if (ev.end && ev.end.dateTime) m.length = Math.round((new Date(ev.end.dateTime) - new Date(ev.start.dateTime)) / 60000);
      }
      m.updatedAt = nowText_();
      updateRow_(TABLES.MEETINGS, m);
    });
  }
  // Google emails its own update; people we only have a number for get a text.
  if (change === 'cancelled') tellCancelled_(m, true, '');
  if (change === 'moved') textGuests_(m, guestsOf_(m.meetingId).filter(function (g) { return !g.email; }), function (g) { return 'New time for ' + m.title + ': ' + shortTime_(m.start) + '. ' + where_(m) + guestLink_(g); });
  return { meeting: m, rsvp: rsvp };
}

/* ---------------- telling people ---------------- */

function guestLink_(g) { return baseUrl_() + '?m=' + g.token; }
function meetingAppLink_(m) { return baseUrl_() + '?meeting=' + encodeURIComponent(m.meetingId); }
function first_(name) { return String(name || '').split(/[\s@]/)[0]; }
/** How a text names the meeting. */
function what_(m, host) { return m.mode === 'booking' ? 'Your meeting with ' + host : m.title + ' with ' + host; }
function where_(m) { var w = m.location || m.meetLink; return w ? w + '. ' : ''; }

/** Runs fn for each guest; one bad address never stops the rest. Problems show on the meeting page. */
function eachGuest_(guests, fn) {
  var changed = {};
  guests.forEach(function (g) {
    var problem = '';
    try { problem = fn(g) || ''; } catch (e) { problem = 'Not sent: ' + String(e.message).slice(0, 200); }
    if (problem !== g.problem) changed[g.guestId] = problem;
  });
  if (!Object.keys(changed).length) return;
  withLock_(function () {
    readTable_(TABLES.GUESTS).forEach(function (g) {
      if (!Object.prototype.hasOwnProperty.call(changed, g.guestId)) return;
      g.problem = changed[g.guestId];
      if (/replied STOP/.test(g.problem)) g.texts = 'No';
      updateRow_(TABLES.GUESTS, g);
    });
  });
}
function canText_(g) { return !!g.phone && g.texts === 'Yes' && !!smsConfig_(); }
function textGuests_(m, guests, body) {
  eachGuest_(guests, function (g) { return canText_(g) ? sendText_(g.phone, body(g)) : g.problem; });
}

function askGuests_(m, guests, people, again) {
  var s = readSettings_();
  var host = nameOf_(m.host, people);
  var one = splitList_(m.options).length === 1;
  eachGuest_(guests, function (g) {
    if (g.email) {
      send_(s, {
        to: g.email, replyTo: m.host,
        subject: (again ? 'Reminder: ' : '') + (one ? 'Does this time work? ' : 'Which times work for you? ') + m.title,
        html: '<p>Hi ' + esc_(first_(g.name)) + ', ' + esc_(host) + ' would like to set up <b>' + esc_(m.title) + '</b> (' + m.length + ' minutes).</p>' +
          (m.notes ? '<p>' + escBr_(m.notes) + '</p>' : '') +
          '<p>' + (one ? 'The time offered:' : 'The times offered:') + '</p><ul>' + splitList_(m.options).map(function (t) { return '<li>' + esc_(longTime_(t)) + '</li>'; }).join('') + '</ul>' +
          button_(guestLink_(g), one ? 'Answer' : 'Choose the times that work', s) +
          '<p style="color:#66727f">No account needed. This link is just for you.</p>'
      });
    }
    if (canText_(g)) return sendText_(g.phone, (again ? 'Reminder: ' : '') + host + ' (' + (s['Brand header text'] || 'Calvary Meetings') + ') is asking which times work for ' + m.title + '. Choose here: ' + guestLink_(g) + ' Reply STOP to opt out.');
  });
}

/** Google Calendar emails the invite itself, so only texts go out here. */
function tellBooked_(m, people) {
  textGuests_(m, guestsOf_(m.meetingId), function (g) {
    return 'Booked: ' + what_(m, nameOf_(m.host, people)) + ', ' + shortTime_(m.start) + '. ' + where_(m) + 'Details: ' + guestLink_(g) + ' Reply STOP to opt out.';
  });
}

function tellCancelled_(m, wasBooked, message) {
  var s = readSettings_();
  eachGuest_(guestsOf_(m.meetingId), function (g) {
    // For a booked meeting Google has already emailed the cancellation, but not our message.
    if (g.email && (!wasBooked || message)) {
      send_(s, { to: g.email, replyTo: m.host, subject: 'Cancelled: ' + m.title,
        html: '<p><b>' + esc_(m.title) + '</b>' + (wasBooked ? ' on ' + esc_(longTime_(m.start)) : '') + ' has been cancelled.</p>' + (message ? '<p>' + escBr_(message) + '</p>' : '') });
    }
    if (canText_(g)) return sendText_(g.phone, 'Cancelled: ' + m.title + (wasBooked ? ', ' + shortTime_(m.start) : '') + '. ' + message);
  });
}

/* ---------------- reminders (every 10 minutes) ---------------- */

function sendMeetingReminders() {
  if (/ 03:0/.test(nowText_())) { try { cleanupSessions_(); } catch (e) { console.warn('Session cleanup: ' + e.message); } }
  var now = new Date().getTime();
  readTable_(TABLES.MEETINGS).filter(function (m) {
    return m.status === MEETING.BOOKED && toDate_(m.start).getTime() > now;
  }).forEach(function (m) {
    try { remindOne_(m); } catch (e) { console.error('Reminder for ' + m.meetingId + ': ' + e.message); }
  });
}

function remindOne_(m) {
  var synced = syncMeeting_(m);
  var id = m.meetingId, due = false;
  if (synced.meeting.status !== MEETING.BOOKED) return;
  // Mark as sent first, so two runs can never text people twice.
  withLock_(function () {
    m = readTable_(TABLES.MEETINGS).filter(function (x) { return x.meetingId === id; })[0];
    if (m.status !== MEETING.BOOKED || toDate_(m.start).getTime() <= new Date().getTime()) return;
    var sent = splitList_(m.remindersSent), passed = passedReminders_(m);
    due = passed.some(function (x) { return sent.indexOf(x) < 0; });
    if (due) { m.remindersSent = passed.join(','); updateRow_(TABLES.MEETINGS, m); }
  });
  if (!due) return;
  var s = readSettings_();
  var host = nameOf_(m.host, readPeople_());
  eachGuest_(guestsOf_(id).filter(function (g) { return synced.rsvp[g.email] !== 'declined'; }), function (g) {
    var problem = '', texted = false;
    if (canText_(g) && (m.remindVia !== 'email' || !g.email)) {
      problem = sendText_(g.phone, 'Reminder: ' + what_(m, host) + ' is ' + shortTime_(m.start) + '. ' + where_(m).trim()); // short enough for one credit
      texted = !problem;
    }
    // Text-only still falls back to email when a text can't go through.
    if (g.email && (m.remindVia !== 'text' || !texted)) {
      send_(s, { to: g.email, replyTo: m.host, subject: 'Reminder: ' + m.title + ', ' + shortTime_(m.start),
        html: '<p>Hi ' + esc_(first_(g.name)) + ', this is a reminder about <b>' + esc_(m.title) + '</b> with ' + esc_(host) + '.</p>' +
          rows_([['When', longTime_(m.start)], ['Where', m.location], ['Video link', m.meetLink], ['Notes', m.notes]]) + button_(guestLink_(g), 'See the details', s) });
    }
    return problem;
  });
}

/* ---------------- guests (public: no sign-in, the private link is the key) ---------------- */

function guestByToken_(token) {
  token = String(token || '');
  var g = /^[0-9a-f]{32}$/i.test(token) && readTable_(TABLES.GUESTS).filter(function (x) { return x.token === token; })[0];
  var m = g && readTable_(TABLES.MEETINGS).filter(function (x) { return x.meetingId === g.meetingId; })[0];
  if (!m) throw new Error('This link isn\'t working. Ask the person who invited you for a new one.');
  return { guest: g, meeting: m };
}

function apiGuestMeeting(token) {
  var x = guestByToken_(token), m = x.meeting, g = x.guest;
  var mine = answers_(g), show = m.hideGuests !== 'Yes';
  return {
    title: m.title, hostName: nameOf_(m.host, readPeople_()), location: m.location, notes: m.notes, length: Number(m.length), status: m.status,
    start: m.start, meetLink: m.meetLink, timeZone: Session.getScriptTimeZone(), name: g.name, note: g.note, answered: !!g.answeredAt, hasEmail: !!g.email,
    smsReady: !!smsConfig_(), askPhone: askPhone_(m.askPhone), texts: g.texts === 'Yes', phoneEnd: g.phone.slice(-4),
    options: m.status !== MEETING.ASKING ? [] : tally_(m, guestsOf_(m.meetingId)).filter(function (o) { return !o.past; }).map(function (o) {
      return { start: o.start, mine: mine[o.start] || '', canMakeIt: show ? o.yes.length + o.maybe.length : 0 };
    })
  };
}

/** a: { answers: { time: 'yes' | 'maybe' | 'no' }, note, phone, texts } */
function apiGuestAnswer(token, a) {
  a = a || {};
  var phone = phone_(a.phone);
  if (String(a.phone || '').trim() && !phone) throw new Error('Check the phone number. Use 10 digits, like 412-555-0100.');
  var m, result = '';
  withLock_(function () {
    var x = guestByToken_(token), g = x.guest;
    m = x.meeting;
    if (m.status !== MEETING.ASKING && m.status !== MEETING.BOOKED && m.status !== MEETING.REQUESTED) throw new Error('This meeting has been cancelled.');
    if (phone) g.phone = phone;
    if (askPhone_(m.askPhone) === 'required' && !g.phone) throw new Error('Please add your mobile number.');
    g.texts = a.texts && g.phone ? 'Yes' : 'No';
    if (m.status === MEETING.ASKING) {
      var clean = {};
      splitList_(m.options).forEach(function (t) { var v = (a.answers || {})[t]; clean[t] = v === 'yes' || v === 'maybe' ? v : 'no'; });
      g.answers = JSON.stringify(clean);
      g.note = String(a.note || '').trim().slice(0, 1000);
      g.answeredAt = nowText_();
    }
    updateRow_(TABLES.GUESTS, g);
    if (m.status !== MEETING.ASKING) return;

    var all = guestsOf_(m.meetingId);
    if (!all.every(function (y) { return y.answeredAt; })) return;
    result = 'all answered';
    if (m.autoBook !== 'Yes') return;
    // The answer above is already saved, so a calendar problem just leaves the choice to the host.
    try {
      var works = tally_(m, all).filter(function (o) { return !o.past && o.yes.length === all.length; }).map(function (o) { return o.start; });
      if (!works.length) return;
      var cal = busyTimes_([m.host].concat(splitList_(m.team)), toDate_(works[0]), new Date(toDate_(works[works.length - 1]).getTime() + Number(m.length) * 60000));
      var open = cal.unreadable.length ? [] : works.filter(function (t) { return isFree_(t, Number(m.length), cal.busy); });
      if (!open.length) return;
      putOnCalendar_(m, all, open[0]);
      updateRow_(TABLES.MEETINGS, m);
      result = 'booked';
    } catch (e) { console.error('Automatic booking for ' + m.meetingId + ': ' + e.message); }
  });
  if (result) {
    try {
      var s = readSettings_();
      send_(s, { to: m.createdBy, subject: (result === 'booked' ? 'Booked: ' : 'Everyone has answered: ') + m.title,
        html: '<p>' + (result === 'booked' ? 'Everyone can make it, so <b>' + esc_(m.title) + '</b> is booked for ' + esc_(longTime_(m.start)) + '. The calendar invites have gone out.'
          : 'Everyone has answered about <b>' + esc_(m.title) + '</b>. Pick the time and the invites will go out.') + '</p>' + button_(meetingAppLink_(m), 'Open the meeting', s) });
      if (result === 'booked') tellBooked_(m, readPeople_());
    } catch (e) { console.error('After ' + m.meetingId + ' was answered: ' + e.message); }
  }
  return apiGuestMeeting(token);
}

/* ---------------- booking links ---------------- */

function bookingView_(b) {
  var v = clean_(b);
  v.link = baseUrl_() + '?book=' + encodeURIComponent(b.slug);
  return v;
}

/** Each staff member sets up their own links; nobody can open up someone else's calendar. */
function apiSaveBooking(o) {
  var user = currentUser_();
  o = o || {};
  var h = hours_(o), title = String(o.title || '').trim().slice(0, 80);
  if (!title) throw new Error('Give this meeting a name, like "30 minute meeting".');
  return withLock_(function () {
    var all = readTable_(TABLES.BOOKING);
    var old = o.slug ? all.filter(function (b) { return b.owner === user.email && b.slug === o.slug; })[0] : null;
    if (o.slug && !old) throw new Error('That booking link was not found.');
    var b = old || { owner: user.email };
    if (!old) {
      // The address never changes afterwards, so links already sent keep working.
      var base = String((user.name || user.email.split('@')[0]) + ' ' + title).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 60);
      b.slug = base;
      for (var n = 2; all.some(function (x) { return x.slug === b.slug; }); n++) b.slug = base + '-' + n;
    }
    b.title = title;
    b.active = o.active ? 'Yes' : 'No';
    b.length = h.length; b.dayStart = h.dayStart; b.dayEnd = h.dayEnd; b.weekdays = h.weekdays.join(',');
    b.noticeHours = Math.min(720, Math.max(0, parseInt(o.noticeHours, 10) || 0));
    b.daysAhead = Math.min(MAX_DAYS, Math.max(1, parseInt(o.daysAhead, 10) || 30));
    b.approve = o.approve ? 'Yes' : 'No';
    b.meet = o.meet ? 'Yes' : 'No';
    b.location = String(o.location || '').trim().slice(0, 300);
    b.intro = String(o.intro || '').trim().slice(0, 1000);
    reminderFields_(o, b);
    if (old) updateRow_(TABLES.BOOKING, b); else appendRows_(TABLES.BOOKING, [b]);
    return bookingView_(b);
  });
}

function activeBooking_(slug) {
  var b = readTable_(TABLES.BOOKING).filter(function (x) { return x.slug === String(slug) && x.active === 'Yes'; })[0];
  if (!b || !personByEmail_(b.owner, readPeople_())) throw new Error('This booking link isn\'t open right now.');
  return b;
}

/** Open times on a booking link. Times someone has already asked for are held. */
function bookingTimes_(b) {
  var now = new Date();
  var o = { length: Number(b.length), dayStart: b.dayStart, dayEnd: b.dayEnd, weekdays: splitList_(b.weekdays).map(Number),
    from: todayIso_(), to: addDaysIso(todayIso_(), Number(b.daysAhead)), earliest: now.getTime() + Number(b.noticeHours) * 3600000 };
  var cal = busyTimes_([b.owner], toDate_(o.from + ' 00:00'), toDate_(addDaysIso(o.to, 1) + ' 00:00'));
  if (cal.unreadable.length) throw new Error('Open times can\'t be shown right now. Please try again later.');
  readTable_(TABLES.MEETINGS).forEach(function (m) {
    if (m.host !== b.owner || m.status !== MEETING.REQUESTED) return;
    var s = toDate_(m.options).getTime();
    cal.busy.push([s, s + Number(m.length) * 60000]);
  });
  return openTimes_(o, cal.busy);
}

function apiBookingPage(slug) {
  var b = activeBooking_(slug);
  return {
    hostName: nameOf_(b.owner, readPeople_()), title: b.title, askPhone: askPhone_(b.askPhone), intro: b.intro, length: Number(b.length), location: b.location, meet: b.meet === 'Yes', approve: b.approve === 'Yes',
    smsReady: !!smsConfig_(), timeZone: Session.getScriptTimeZone(), times: bookingTimes_(b)
  };
}

/** Open to anyone with the link, so it is rate limited and checks everything again. */
function apiBookingRequest(slug, o) {
  o = o || {};
  var name = String(o.name || '').trim().slice(0, 100), email = lc_(o.email), reason = String(o.reason || '').trim().slice(0, 1500);
  var phone = phone_(o.phone);
  if (name.length < 2) throw new Error('Please enter your name.');
  if (!validEmail_(email) || /[,;<>"]/.test(email)) throw new Error('Enter a valid email address.');
  if (String(o.phone || '').trim() && !phone) throw new Error('Check the phone number. Use 10 digits, like 412-555-0100.');
  if (activeBooking_(slug).askPhone === 'required' && !phone) throw new Error('Please add your mobile number.');
  if (!reason) throw new Error('Please say what you\'d like to talk about.');
  var cache = CacheService.getScriptCache();
  var b, m, g, people = readPeople_();
  withLock_(function () {
    b = activeBooking_(slug);
    [['bk:' + hash_(email), 3], ['bk:' + b.slug, 20]].forEach(function (lim) {
      var n = Number(cache.get(lim[0])) || 0;
      if (n >= lim[1]) throw new Error('Too many requests right now. Please try again in an hour.');
      cache.put(lim[0], String(n + 1), 3600);
    });
    if (bookingTimes_(b).indexOf(String(o.start)) < 0) throw new Error('That time was just taken. Please choose another.');
    m = {
      meetingId: nextMeetingId_(), createdBy: b.owner, host: b.owner, title: name + ' and ' + nameOf_(b.owner, people), location: b.location, notes: reason,
      length: b.length, mode: 'booking', askPhone: b.askPhone, options: String(o.start), status: MEETING.REQUESTED, autoBook: 'No', hideGuests: 'No', meet: b.meet,
      remindVia: b.remindVia, reminders: b.reminders, created: nowText_(), updatedAt: nowText_()
    };
    g = { guestId: Utilities.getUuid(), token: Utilities.getUuid().replace(/-/g, ''), meetingId: m.meetingId, name: name, email: email, phone: phone, texts: phone && o.texts ? 'Yes' : 'No', answeredAt: nowText_() };
    if (b.approve !== 'Yes') putOnCalendar_(m, [g], m.options);
    appendRows_(TABLES.MEETINGS, [m]);
    appendRows_(TABLES.GUESTS, [g]);
  });
  var s = readSettings_();
  var booked = m.status === MEETING.BOOKED;
  try {
    send_(s, { to: b.owner, replyTo: email, subject: (booked ? 'Booked: ' : 'Meeting request: ') + name + ', ' + shortTime_(m.options),
      html: '<p><b>' + esc_(name) + '</b> ' + (booked ? 'booked a time with you.' : 'would like to meet with you.') + '</p>' +
        rows_([['Meeting', b.title], ['When', longTime_(m.options)], ['Email', email], ['Phone', phone], ['About', reason]]) + button_(meetingAppLink_(m), booked ? 'Open the meeting' : 'Approve or decline', s) });
    // Says nothing the visitor typed, so the form can't be used to send someone else a message.
    if (!booked) send_(s, { to: email, replyTo: b.owner, subject: 'Your meeting request was received',
      html: '<p>Your request to meet with ' + esc_(nameOf_(b.owner, people)) + ' on <b>' + esc_(longTime_(m.options)) + '</b> was received. If the time is confirmed, you\'ll get a calendar invite.</p>' });
    if (booked) tellBooked_(m, people);
  } catch (e) { console.error('Emails for ' + m.meetingId + ': ' + e.message); }
  return { booked: booked, start: m.options };
}
