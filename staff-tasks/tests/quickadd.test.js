// Quick add: typing a task the way you'd say it.
const test = require('node:test');
const assert = require('node:assert/strict');
const { createContext } = require('./gas-mock');

const g = createContext({ userEmail: 'x@church.test', now: new Date(2026, 11, 15, 9) }); // Tuesday Dec 15, 2026
const TODAY = '2026-12-15';
const people = [
  { email: 'kara@church.test', name: 'Kara Smith' },
  { email: 'dan.jones@church.test', name: 'Dan Jones' },
  { email: 'michael@church.test', name: 'Michael Cole' }
];
const projects = [{ projectId: 'P-1', name: 'Easter 2027' }, { projectId: 'P-2', name: 'Building Fund' }, { projectId: 'P-3', name: 'Easter Egg Hunt' }];
const parse = (s) => JSON.parse(JSON.stringify(g.parseQuickAdd(s, TODAY, people, projects)));

test('dates', () => {
  const cases = {
    'Call plumber today': '2026-12-15', 'Call plumber tomorrow': '2026-12-16', 'x tmr': '2026-12-16',
    'Order lilies fri': '2026-12-18', 'Order lilies friday': '2026-12-18', 'x on tue': '2026-12-15', 'x next tue': '2026-12-22',
    'x next friday': '2026-12-25', 'x next week': '2026-12-21', 'x in 3 days': '2026-12-18', 'x in 2 weeks': '2026-12-29',
    'x in 1 month': '2027-01-15', 'x dec 20': '2026-12-20', 'x by December 31st': '2026-12-31', 'x jan 5': '2027-01-05',
    'x 5 jan': '2027-01-05', 'x 12/20': '2026-12-20', 'x 1/4/2027': '2027-01-04', 'x due 2027-02-01': '2027-02-01',
    'x dec 1': '2027-12-01'
  };
  for (const [input, due] of Object.entries(cases)) assert.equal(parse(input).dueDate, due, input);
  assert.equal(parse('Order lilies fri').title, 'Order lilies');
  assert.equal(parse('x by December 31st').title, 'x');
  assert.equal(parse('Plan for May').dueDate, '', 'a month alone is not a date');
  assert.equal(parse('Feb 30 party').dueDate, '', 'impossible dates are ignored');
});

test('priority, people, project, repeats', () => {
  const r = parse('Order Easter lilies fri p1 @kara #easter2027');
  assert.equal(r.title, 'Order Easter lilies');
  assert.equal(r.priority, '1');
  assert.deepEqual(r.assignees, ['kara@church.test']);
  assert.equal(r.projectId, 'P-1');
  assert.equal(r.dueDate, '2026-12-18');

  assert.deepEqual(parse('x @dan.jones @Michael').assignees, ['dan.jones@church.test', 'michael@church.test']);
  assert.equal(parse('Email @nobody about it').title, 'Email @nobody about it', 'unknown people stay in the title');
  assert.equal(parse('x #building').projectId, 'P-2');
  assert.equal(parse('x #eastereggs').projectId, '', 'no partial match on a longer tag');
  assert.equal(parse('x #nope').title, 'x #nope');
  assert.equal(parse('x !!!').priority, '1');
  assert.equal(parse('x !').priority, '3');

  let w = parse('Staff meeting notes every monday');
  assert.equal(w.repeat, 'Weekly'); assert.equal(w.dueDate, '2026-12-21'); assert.equal(w.title, 'Staff meeting notes');
  w = parse('Budget report monthly 1/1');
  assert.equal(w.repeat, 'Monthly'); assert.equal(w.dueDate, '2027-01-01');
  assert.equal(parse('x every weekday').repeat, 'Weekdays');
  assert.equal(parse('x every 2 weeks').repeat, 'Every 2 weeks');
  assert.equal(parse('Water plants daily').repeat, 'Daily');
});
