// Meetings: open times, polls, booking, booking links, texts and reminders.
const test = require('node:test');
const assert = require('node:assert/strict');
const { createContext } = require('./gas-mock');

const ADMIN = 'michael@church.test', PASTOR = 'pat@church.test';
const at = (d, h, mi = 0) => new Date(2027, 0, d, h, mi); // January 2027; the 4th is a Monday
const block = (d, h1, h2) => ({ start: at(d, h1).toISOString(), end: at(d, h2).toISOString() });
const T1 = '2027-01-06 10:00', T2 = '2027-01-07 14:00', T3 = '2027-01-08 09:00';

function app({ sms = true } = {}) {
  const g = createContext({ userEmail: ADMIN, now: at(4, 9), owner: ADMIN });
  g.setup();
  g.__call('apiSavePerson', { email: ADMIN, name: 'Michael Cole', role: 'Admin' });
  g.__call('apiSavePerson', { email: PASTOR, name: 'Pat Pastor', role: 'Staff' });
  if (sms) Object.assign(g.__props, { CLEARSTREAM_API_KEY: 'secret' });
  g.__mail.length = 0;
  return g;
}
const POLL = { title: 'Outreach planning', length: 60, location: 'Room 4', mode: 'poll', options: [T2, T1, T3], reminders: [1440, 60], remindVia: 'both',
  guests: [{ name: 'Ann Outside', email: 'Ann@gmail.test', phone: '(412) 555-0100' }, { name: 'Bob', phone: '412.555.0101' }, { name: 'Cy', email: 'cy@work.test' }] };
const tokens = (g) => Object.fromEntries(g.__table('Meeting Guests').map(x => [x.name.split(' ')[0], x.token]));
const meeting = (g) => g.__table('Meetings').slice(-1)[0];
const events = (g) => Object.values(g.__gcal.events);

test('open times skip what is busy for the host and for teammates', () => {
  const g = app();
  g.__gcal.busy[ADMIN] = [block(5, 9, 11)];
  g.__gcal.busy[PASTOR] = [block(5, 13, 16)];
  const q = { length: 60, dayStart: '09:00', dayEnd: '17:00', weekdays: [1, 2, 3, 4, 5], from: '2027-01-05', to: '2027-01-05' };
  assert.deepEqual(g.__call('apiOpenTimes', { ...q, team: [PASTOR] }).times, ['11:00', '11:30', '12:00', '16:00'].map(t => '2027-01-05 ' + t));
  assert.equal(g.__call('apiOpenTimes', q).times.length, 11);
  assert.deepEqual(g.__call('apiOpenTimes', { ...q, from: '2027-01-09', to: '2027-01-10' }).times, [], 'weekend off');
  assert.equal(g.__call('apiOpenTimes', { ...q, from: '2027-01-04', to: '2027-01-04' }).times[0], '2027-01-04 09:00', 'nothing in the past');
  g.__gcal.hidden.push(PASTOR);
  assert.deepEqual(g.__call('apiOpenTimes', { ...q, team: [PASTOR] }).unreadable, ['Pat Pastor'], 'never shown as free without saying so');
});

test('a group poll: everyone is asked, answers are tallied, the host books, Google invites', () => {
  const g = app();
  g.__call('apiCreateMeeting', { ...POLL, team: [PASTOR] });
  assert.deepEqual(g.__mail.map(m => m.to), ['ann@gmail.test', 'cy@work.test']);
  assert.deepEqual(g.__texts.map(t => t.To), ['+14125550100', '+14125550101']);
  assert.equal(events(g).length, 0, 'nothing on the calendar yet');
  const t = tokens(g);
  assert.ok(g.__mail[0].htmlBody.includes('?m=' + t.Ann) && !g.__mail[0].htmlBody.includes(t.Bob));
  g.__call('apiGuestAnswer', t.Ann, { answers: { [T1]: 'yes', [T2]: 'yes' }, texts: true });
  g.__call('apiGuestAnswer', t.Bob, { answers: { [T1]: 'no', [T2]: 'maybe' }, texts: true });
  const d = g.__call('apiMeeting', 'MTG-2027-001');
  assert.equal(d.answered, 2);
  assert.equal(d.options.find(o => o.best).start, T2);
  g.__call('apiNudgeGuests', 'MTG-2027-001');
  assert.equal(g.__mail.at(-1).to, 'cy@work.test');
  assert.equal(g.__mail.length, 3, 'only the person who has not answered');
  assert.throws(() => g.__call('apiNudgeGuests', 'MTG-2027-001'), /just sent/);
  g.__texts.length = 0;
  g.__call('apiBookMeeting', 'MTG-2027-001', T2);
  const ev = events(g)[0];
  assert.equal(ev.calendarId, ADMIN);
  assert.equal(ev.opts.sendUpdates, 'all');
  assert.deepEqual(ev.attendees.map(a => a.email), [PASTOR, 'ann@gmail.test', 'cy@work.test']);
  assert.equal(ev.start.dateTime, at(7, 14).toISOString());
  assert.equal(ev.end.dateTime, at(7, 15).toISOString());
  assert.equal(g.__texts.length, 2);
  assert.match(g.__texts[0].Body, /^Booked: Outreach planning with Michael Cole, Thu Jan 7, 2:00 PM\. Room 4/);
  assert.throws(() => g.__call('apiBookMeeting', 'MTG-2027-001', T1), /no longer/);
});

test('booking automatically: first time that works for all and is still open', () => {
  const g = app();
  g.__call('apiCreateMeeting', { ...POLL, autoBook: true, guests: POLL.guests.slice(0, 2) });
  const t = tokens(g);
  g.__gcal.busy[ADMIN] = [block(6, 10, 11)]; // T1 filled up since the poll went out
  const all = { [T1]: 'yes', [T2]: 'yes', [T3]: 'yes' };
  assert.equal(g.__call('apiGuestAnswer', t.Ann, { answers: all }).status, 'Waiting for answers');
  const r = g.__call('apiGuestAnswer', t.Bob, { answers: all });
  assert.equal(r.status, 'Booked');
  assert.equal(r.start, T2);
  assert.match(g.__mail.at(-1).subject, /^Booked/);
});

test('when no time suits everyone, or the calendar fails, answers are kept and the host decides', () => {
  const g = app();
  g.__call('apiCreateMeeting', { ...POLL, autoBook: true, guests: [POLL.guests[0]] });
  g.__call('apiGuestAnswer', tokens(g).Ann, { answers: { [T1]: 'maybe' } });
  assert.equal(events(g).length, 0);
  assert.match(g.__mail.at(-1).subject, /^Everyone has answered/);
  g.__gcal.failInsert = 'Backend error';
  assert.equal(g.__call('apiGuestAnswer', tokens(g).Ann, { answers: { [T1]: 'yes' } }).status, 'Waiting for answers');
  assert.match(g.__table('Meeting Guests')[0].answers, /"yes"/);
});

test('a set time goes straight out; a calendar the app cannot edit falls back to its own', () => {
  const g = app();
  g.__gcal.readOnly.push(PASTOR);
  g.__call('apiCreateMeeting', { ...POLL, mode: 'fixed', options: [T1], host: PASTOR, meet: true, hideGuests: true });
  const ev = events(g)[0];
  assert.equal(ev.calendarId, 'primary');
  assert.ok(ev.attendees.some(a => a.email === PASTOR));
  assert.equal(ev.guestsCanSeeOtherGuests, false);
  assert.match(meeting(g).meetLink, /meet\.google/);
  assert.equal(g.__mail.length, 0, 'Google sends the email invite');
  g.__gcal.failInsert = 'Backend error';
  assert.throws(() => g.__call('apiCreateMeeting', { ...POLL, mode: 'fixed', options: [T3] }), /Backend/);
  assert.equal(g.__table('Meetings').length, 1, 'a failed invite leaves nothing behind');
});

test('reminders: each goes once, late ones are skipped, declined guests are left alone', () => {
  const g = app();
  g.__call('apiCreateMeeting', { ...POLL, mode: 'fixed', options: [T1] });
  g.__texts.length = 0;
  const run = (d) => { g.__setNow(d); g.__texts.length = 0; g.__mail.length = 0; g.sendMeetingReminders(); return [g.__texts.length, g.__mail.length]; };
  assert.deepEqual(run(at(5, 9, 50)), [0, 0]);
  assert.deepEqual(run(at(5, 10, 0)), [2, 2]);
  assert.match(g.__texts[0].Body, /^Reminder: Outreach planning with Michael Cole is Wed Jan 6, 10:00 AM\./);
  assert.deepEqual(run(at(5, 10, 10)), [0, 0], 'never twice');
  events(g)[0].attendees.find(a => a.email === 'ann@gmail.test').responseStatus = 'declined';
  assert.deepEqual(run(at(6, 9, 5)), [1, 1]);
  assert.deepEqual(run(at(6, 10, 5)), [0, 0]);
});

test('booked less than a day ahead: the 1-day reminder is not sent late', () => {
  const g = app();
  g.__call('apiCreateMeeting', { ...POLL, mode: 'fixed', options: ['2027-01-04 15:00'] });
  g.__texts.length = 0;
  g.sendMeetingReminders();
  assert.equal(g.__texts.length, 0);
  g.__setNow(at(4, 14, 2)); g.sendMeetingReminders();
  assert.equal(g.__texts.length, 2);
});

test('moving or deleting the event in Google Calendar is picked up', () => {
  const g = app();
  g.__call('apiCreateMeeting', { ...POLL, mode: 'fixed', options: [T1] });
  Object.assign(events(g)[0], { start: { dateTime: at(8, 13).toISOString() }, end: { dateTime: at(8, 14).toISOString() } });
  g.__texts.length = 0;
  g.__setNow(at(5, 10)); g.sendMeetingReminders();
  assert.equal(meeting(g).start, '2027-01-08 13:00');
  assert.deepEqual(g.__texts.map(t => t.To), ['+14125550101'], 'no wrong reminder; only the phone-only guest hears from us');
  g.__setNow(at(7, 13)); g.__texts.length = 0; g.sendMeetingReminders();
  assert.match(g.__texts[0].Body, /Fri Jan 8, 1:00 PM/);
  events(g)[0].status = 'cancelled';
  g.__setNow(at(8, 12)); g.__texts.length = 0; g.sendMeetingReminders();
  assert.equal(meeting(g).status, 'Cancelled');
  assert.ok(g.__texts.every(t => /^Cancelled/.test(t.Body)));
});

test('texting: STOP turns texts off, problems are shown, text-only falls back to email', () => {
  const g = app();
  g.__call('apiCreateMeeting', { ...POLL, mode: 'fixed', options: [T1], remindVia: 'text' });
  Object.assign(g.__sms, { code: 422, body: '{"error":{"message":"This subscriber has opted out."}}' });
  g.__setNow(at(5, 10)); g.sendMeetingReminders();
  assert.deepEqual(g.__mail.map(m => m.to), ['ann@gmail.test', 'cy@work.test']);
  const d = g.__call('apiMeeting', 'MTG-2027-001');
  assert.match(d.guests[0].problem, /STOP/);
  assert.equal(d.guests[0].texts, 'No');
});

test('without a texting account email still works, and phone-only guests are refused up front', () => {
  const g = app({ sms: false });
  assert.throws(() => g.__call('apiCreateMeeting', POLL), /Bob needs an email address/);
  g.__call('apiCreateMeeting', { ...POLL, guests: [POLL.guests[0]] });
  assert.equal(g.__mail.length, 1);
  assert.equal(g.__texts.length, 0);
});

test('input is checked', () => {
  const g = app();
  const bad = (o, re) => assert.throws(() => g.__call('apiCreateMeeting', { ...POLL, ...o }), re);
  bad({ title: '' }, /name/); bad({ options: [] }, /at least one time/); bad({ options: ['2027-01-01 09:00'] }, /passed/);
  bad({ guests: [{ name: 'X', email: 'nope' }] }, /email address for X/); bad({ guests: [{ name: 'X', phone: '555-0100' }] }, /phone number for X/);
  bad({ guests: [{ name: 'X' }] }, /Add an email/); bad({ host: 'stranger@gmail.test' }, /host from the list/);
  assert.equal(g.__table('Meetings').length, 0);
});

test('only only the creator and host see a meeting', () => {
  const g = app();
  g.__call('apiSavePerson', { email: 'sam@church.test', name: 'Sam', role: 'Staff' });
  g.__setUser('sam@church.test');
  g.__call('apiCreateMeeting', { ...POLL, host: PASTOR });
  g.__setUser(PASTOR); assert.equal(g.__call('apiMeetings').meetings.length, 1);
  g.__setUser(ADMIN); assert.equal(g.__call('apiMeetings').meetings.length, 0);
  assert.throws(() => g.__call('apiMeeting', 'MTG-2027-001'), /not found/);
  assert.throws(() => g.apiMeetings(), /SIGNIN/);
  assert.throws(() => g.apiGuestMeeting('guess'), /isn't working/);
  assert.throws(() => g.apiGuestMeeting(''), /isn't working/);
});

test('the guest page gives away no one else\'s details', () => {
  const g = app();
  g.__call('apiCreateMeeting', { ...POLL, hideGuests: true });
  g.__call('apiGuestAnswer', tokens(g).Ann, { answers: { [T1]: 'yes' } });
  const p = g.__call('apiGuestMeeting', tokens(g).Bob);
  assert.ok(!/Ann|gmail|0100/.test(JSON.stringify(p)));
  assert.ok(p.options.every(o => o.canMakeIt === 0));
  g.__call('apiGuestAnswer', tokens(g).Cy, { answers: {}, phone: '4125550188', texts: true });
  assert.equal(g.__table('Meeting Guests')[2].phone, '+14125550188');
});

const LINK = { title: '30 minute meeting', active: true, approve: true, length: 30, weekdays: [2, 4], dayStart: '10:00', dayEnd: '12:00', noticeHours: 24, daysAhead: 7, location: 'Church office', reminders: [60], remindVia: 'both' };
const SLUG = 'michael-cole-30-minute-meeting';
const ASK = { start: '2027-01-07 10:00', name: 'Olive Outsider', email: 'olive@gmail.test', phone: '412-555-0177', texts: true, reason: 'Community partnership' };

test('booking link: someone outside asks for an open time, the owner approves', () => {
  const g = app();
  g.__gcal.busy[ADMIN] = [block(7, 11, 12)];
  const b = g.__call('apiSaveBooking', LINK);
  assert.match(b.link, /\?book=michael-cole-30-minute-meeting$/);
  assert.deepEqual(g.__call('apiBookingPage', SLUG).times, ['2027-01-05 10:00', '2027-01-05 10:30', '2027-01-05 11:00', '2027-01-05 11:30', '2027-01-07 10:00', '2027-01-07 10:30']);
  assert.equal(g.__call('apiBookingRequest', SLUG, ASK).booked, false);
  assert.deepEqual(g.__mail.map(m => m.to), [ADMIN, 'olive@gmail.test']);
  assert.ok(!g.__mail[1].htmlBody.includes('partnership'));
  assert.equal(events(g).length, 0, 'nothing on the calendar until approved');
  assert.throws(() => g.__call('apiBookingRequest', SLUG, { ...ASK, email: 'x@y.test' }), /just taken/);
  g.__call('apiAnswerRequest', 'MTG-2027-001', true);
  assert.deepEqual(events(g)[0].attendees.map(a => a.email), ['olive@gmail.test']);
  assert.match(g.__texts.at(-1).Body, /^Booked/);
});

test('booking link: declining, offering other times, instant booking, and turning it off', () => {
  const g = app();
  g.__call('apiSaveBooking', LINK);
  g.__call('apiBookingRequest', SLUG, ASK);
  g.__call('apiAnswerRequest', 'MTG-2027-001', false, 'Out that week');
  assert.match(g.__mail.at(-1).htmlBody, /Out that week/);
  g.__call('apiBookingRequest', SLUG, ASK);
  g.__call('apiCreateMeeting', { ...POLL, guests: [ASK], replaces: 'MTG-2027-002' });
  assert.equal(g.__table('Meetings')[1].status, 'Declined');
  g.__call('apiSaveBooking', { ...LINK, slug: SLUG, approve: false });
  assert.equal(g.__call('apiBookingRequest', SLUG, ASK).booked, true);
  assert.throws(() => g.__call('apiBookingRequest', SLUG, { ...ASK, start: '2027-01-07 11:00' }), /Too many/);
  g.__call('apiSaveBooking', { ...LINK, slug: SLUG, active: false });
  assert.throws(() => g.__call('apiBookingPage', SLUG), /isn't open/);
});

test('cancelling tells everyone', () => {
  const g = app();
  g.__call('apiCreateMeeting', { ...POLL, mode: 'fixed', options: [T1] });
  g.__texts.length = 0;
  g.__call('apiCancelMeeting', 'MTG-2027-001', 'Snow day');
  assert.equal(events(g)[0].removeOpts.sendUpdates, 'all');
  assert.match(g.__texts[0].Body, /^Cancelled: Outreach planning, Wed Jan 6, 10:00 AM\. Snow day/);
  assert.throws(() => g.__call('apiGuestAnswer', tokens(g).Ann, {}), /cancelled/);
});

test('mobile number required: asked for on a booking link and on a poll, then texted 24 hours before', () => {
  const g = app();
  g.__call('apiSaveBooking', { ...LINK, askPhone: 'required', approve: false, reminders: [1440] });
  assert.equal(g.__call('apiBookingPage', SLUG).askPhone, 'required');
  assert.throws(() => g.__call('apiBookingRequest', SLUG, { ...ASK, phone: '' }), /mobile number/);
  g.__call('apiBookingRequest', SLUG, ASK);
  g.__texts.length = 0;
  g.__setNow(at(6, 10)); g.sendMeetingReminders();
  assert.deepEqual(g.__texts.map(t => t.To), ['+14125550177']);
  assert.match(g.__texts[0].Body, /^Reminder: Your meeting with Michael Cole is Thu Jan 7, 10:00 AM\. Church office\./);
  g.__call('apiCreateMeeting', { ...POLL, options: [T3], askPhone: 'required', guests: [POLL.guests[2]] });
  const cy = tokens(g).Cy;
  assert.throws(() => g.__call('apiGuestAnswer', cy, { answers: { [T3]: 'yes' } }), /mobile number/);
  g.__call('apiGuestAnswer', cy, { answers: { [T3]: 'yes' }, phone: '412-555-0123', texts: true });
});

test('someone who gives a number but does not tick the box is never texted', () => {
  const g = app();
  g.__call('apiSaveBooking', { ...LINK, askPhone: 'required', approve: false });
  g.__call('apiBookingRequest', SLUG, { ...ASK, texts: false });
  g.__setNow(at(7, 9, 30)); g.sendMeetingReminders();
  assert.equal(g.__texts.length, 0);
  assert.equal(g.__mail.at(-1).to, ASK.email, 'reminded by email instead');
});

test('one person can have several booking links, and only edits their own', () => {
  const g = app();
  g.__call('apiSaveBooking', LINK);
  const b = g.__call('apiSaveBooking', { ...LINK, title: 'Quick call', length: 15 });
  g.__call('apiSaveBooking', { ...LINK, slug: b.slug, title: 'Phone call', length: 15 });
  assert.deepEqual(g.__call('apiMeetings').links.map(x => x.title), ['30 minute meeting', 'Phone call']);
  g.__setUser(PASTOR);
  assert.throws(() => g.__call('apiSaveBooking', { ...LINK, slug: b.slug }), /not found/);
});

test('links use the install page once it is set, and only an https address counts', () => {
  const g = app();
  g.__call('apiSaveSettings', { 'Install page address': 'https://Meet.church.test/app/' });
  assert.equal(g.__call('apiSaveBooking', LINK).link, 'https://Meet.church.test/app/?book=' + SLUG);
  assert.equal(g.installOrigin_(g.readSettings_()), 'https://meet.church.test');
  assert.equal(g.installOrigin_({ 'Install page address': 'http://x.test' }), '');
  assert.equal(g.installOrigin_({ 'Install page address': 'https://x.test.evil"onload' }), '');
});

test('Clearstream: request format, busy retry, and errors in plain words', () => {
  const g = app();
  assert.equal(g.sendText_('+14125550100', 'It\u2019s on'), '');
  assert.equal(g.__texts[0].url, 'https://api.getclearstream.com/v1/texts');
  assert.equal(g.__texts[0].key, 'secret');
  assert.deepEqual(JSON.parse(JSON.stringify(g.__texts[0].sent)), { to: '+14125550100', text_body: "It's on", use_default_header: true });
  Object.assign(g.__props, { CLEARSTREAM_FROM: '+14125550199', CLEARSTREAM_HEADER: 'Calvary' });
  g.sendText_('+14125550100', 'Hi');
  assert.deepEqual(JSON.parse(JSON.stringify(g.__texts[1].sent)), { to: '+14125550100', text_body: 'Hi', from: '+14125550199', text_header: 'Calvary' });
  g.__texts.length = 0;
  g.__sms.queue.push({ code: 429, body: '' });
  assert.equal(g.sendText_('+14125550100', 'Hi'), '');
  assert.equal(g.__texts.length, 2, 'waits and tries again');
  g.__sms.queue.push({ code: 500, body: '<html>' });
  assert.equal(g.sendText_('+14125550100', 'Hi'), 'Text not sent: Clearstream error 500');
});

test('only admins send a test text, and problems are shown', () => {
  const g = app();
  g.__call('apiTestText', '412-555-0100');
  assert.match(g.__texts[0].Body, /Texting works/);
  g.__sms.queue.push({ code: 401, body: '{"message":"Invalid API key"}' });
  assert.throws(() => g.__call('apiTestText', '412-555-0100'), /Invalid API key/);
  g.__setUser(PASTOR);
  assert.throws(() => g.__call('apiTestText', '412-555-0100'), /admin/i);
});

test('a 24-hour reminder fits in one text', () => {
  const g = app();
  g.__call('apiCreateMeeting', { ...POLL, mode: 'fixed', options: [T1] });
  g.__texts.length = 0; g.__setNow(at(5, 10)); g.sendMeetingReminders();
  assert.ok(g.__texts[0].Body.length < 140, 'leaves room for the header');
});

test('each person sees whether their own calendar is connected; admins see everyone', () => {
  const g = app();
  assert.deepEqual({ ...g.__call('apiMyCalendar') }, { access: 'full', account: ADMIN });
  g.__gcal.readOnly.push(PASTOR);
  assert.equal(g.__call('apiStaffCalendars').find(p => p.email === PASTOR).access, 'read');
  g.__gcal.hidden.push(PASTOR);
  g.__setUser(PASTOR);
  assert.equal(g.__call('apiMyCalendar').access, 'none');
  assert.throws(() => g.__call('apiStaffCalendars'), /admin/i);
});

test('meetings a staff member hosts go on their own calendar', () => {
  const g = app();
  g.__setUser(PASTOR);
  g.__call('apiCreateMeeting', { ...POLL, mode: 'fixed', options: [T1] });
  assert.equal(events(g)[0].calendarId, PASTOR);
});
