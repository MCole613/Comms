// Sample data for the demo, created through the app's own API. Dates count forward from today.
const ADMIN = 'admin@church.test', PASTOR = 'pastor@church.test';

module.exports = function seed(g) {
  const base = g.__today();
  const iso = (d) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  const day = (n) => iso(new Date(base.getFullYear(), base.getMonth(), base.getDate() + n));
  const as = (email, fn) => { g.__setUser(email); return fn(); };
  as(ADMIN, () => {
    g.__api('apiSavePerson', { email: ADMIN, name: 'Michael Cole', role: 'Admin' });
    g.__api('apiSavePerson', { email: PASTOR, name: 'Pat Pastor', role: 'Staff' });
  });
  // Meetings: a group poll with some answers, and someone outside asking to meet.
  as(ADMIN, () => {
    const q = { length: 60, dayStart: '09:00', dayEnd: '17:00', weekdays: [1, 2, 3, 4, 5], from: day(2), to: day(14) };
    const open = g.__api('apiOpenTimes', q).times;
    const pick = [open[0], open[Math.floor(open.length / 3)], open[Math.floor(open.length / 2)], open[open.length - 1]];
    const guests = [{ name: 'Dana Rivers', email: 'dana@foodbank.test', phone: '412-555-0142' }, { name: 'Luis Ortega', email: 'luis@irwinrotary.test' }, { name: 'Priya Shah', phone: '412-555-0168', email: 'priya@school.test' }];
    const id = g.__api('apiCreateMeeting', { title: 'Community outreach planning', mode: 'poll', length: 60, location: 'Calvary, Room 4', notes: 'Planning the spring food drive together.', options: pick, guests, autoBook: true, reminders: [1440], remindVia: 'both' }).meetingId;
    const token = (i) => g.__api('apiMeeting', id).guests[i].link.split('?m=')[1];
    g.__public('apiGuestAnswer', token(0), { answers: { [pick[0]]: 'yes', [pick[1]]: 'yes', [pick[2]]: 'no', [pick[3]]: 'maybe' }, texts: true });
    g.__public('apiGuestAnswer', token(1), { answers: { [pick[0]]: 'no', [pick[1]]: 'yes', [pick[2]]: 'yes', [pick[3]]: 'no' }, note: 'Mornings are hard for me.' });
    const slug = g.__api('apiSaveBooking', { title: '30 minute meeting', askPhone: 'required', active: true, approve: true, length: 30, weekdays: [1, 2, 3, 4], dayStart: '09:00', dayEnd: '17:00', noticeHours: 24, daysAhead: 30, location: 'Church office', intro: 'Happy to connect. Pick a time that suits you.', reminders: [1440], remindVia: 'both' }).slug;
    g.__api('apiSaveBooking', { title: 'Quick phone call', askPhone: 'required', active: true, approve: false, length: 15, weekdays: [2, 4], dayStart: '09:00', dayEnd: '12:00', noticeHours: 24, daysAhead: 30, location: 'I will call you', intro: '', reminders: [1440], remindVia: 'both' });
    g.__public('apiBookingRequest', slug, { start: g.__public('apiBookingPage', slug).times[3], name: 'Morgan Lee', email: 'morgan@localnews.test', phone: '412-555-0190', texts: true, reason: 'I write for the local paper and would love to cover your Christmas event.' });
  });
  return { ADMIN };
};
