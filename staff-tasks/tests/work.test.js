// Projects, tasks, subtasks, comments, files and emails, end to end against mocked Google services.
const test = require('node:test');
const assert = require('node:assert/strict');
const { createContext } = require('./gas-mock');

const ADMIN = 'michael@church.test';
const KARA = 'kara@church.test';
const DAN = 'dan@church.test';
const OUTSIDER = 'vera@gmail.test';

function app() {
  const g = createContext({ userEmail: ADMIN, now: new Date(2026, 11, 15, 9), owner: ADMIN }); // Tuesday Dec 15, 2026
  g.setup();
  g.__call('apiSavePerson', { email: ADMIN, name: 'Michael Cole', role: 'Admin', team: 'Pastoral' });
  g.__call('apiSavePerson', { email: KARA, name: 'Kara Smith', role: 'Member', team: 'Kids' });
  g.__call('apiSavePerson', { email: DAN, name: 'Dan Jones', role: 'Member', team: 'Operations' });
  g.__call('apiSavePerson', { email: OUTSIDER, name: 'Vera Volunteer', role: 'Member' });
  g.__mail.length = 0;
  return g;
}
const as = (g, who) => { g.__setUser(who); return g; };
const mailTo = (g, who) => g.__mail.filter(m => m.to === who);

test('setup makes the data file, the Drive folder and the daily email', () => {
  const g = app();
  const s = g.readSettings_();
  assert.match(s['Drive folder'], /drive\.google\.com\/drive\/folders\//);
  assert.equal(s['Self sign-up domains'], 'church.test');
  assert.deepEqual(g.__triggers.map(t => [t.fn, t.h]), [['sendDailyEmail', 7]]);
});

test('a project with tasks and subtasks; assignees get an email', () => {
  const g = app();
  const { projectId } = g.__call('apiSaveProject', { name: 'Easter 2027', dueDate: '2027-03-28', members: [KARA] });
  assert.equal(mailTo(g, KARA).length, 1, 'Kara hears she was added');
  assert.match(mailTo(g, KARA)[0].subject, /added to the project: Easter 2027/);

  const t = g.__call('apiCreateTask', { projectId, title: 'Order lilies', assignees: [KARA, 'stranger@x.test'], dueDate: '2027-03-01', priority: '2' });
  assert.deepEqual(t.assignees, [KARA], 'only real people can be assigned');
  assert.equal(t.projectName, 'Easter 2027');
  assert.match(mailTo(g, KARA)[1].subject, /New task from Michael Cole: Order lilies \(due Monday, March 1, 2027\)/);
  assert.match(mailTo(g, KARA)[1].htmlBody, /\?task=T-/);

  const s1 = g.__call('apiCreateTask', { parentId: t.taskId, title: 'Get quotes', assignees: [DAN], dueDate: '2027-02-15' });
  g.__call('apiCreateTask', { parentId: t.taskId, title: 'Pick a florist' });
  assert.equal(s1.projectId, projectId, 'subtasks belong to the parent\'s project');
  assert.equal(s1.parentTitle, 'Order lilies');
  assert.throws(() => g.__call('apiCreateTask', { parentId: s1.taskId, title: 'Too deep' }), /can't have their own subtasks/);

  const detail = g.__call('apiTask', t.taskId);
  assert.equal(detail.subtasks.length, 2);
  assert.equal(detail.task.subtasks, 2);

  const proj = g.__call('apiProject', projectId);
  assert.equal(proj.project.total, 3);
  assert.equal(proj.project.open, 3);

  // Dan sees his subtask in My Tasks
  as(g, DAN);
  const mine = g.__call('apiMyTasks', 'assigned');
  assert.deepEqual(mine.map(x => x.title), ['Get quotes']);
  assert.equal(mine[0].parentTitle, 'Order lilies');
});

test('completing a task completes its open subtasks and tells the creator', () => {
  const g = app();
  const { projectId } = g.__call('apiSaveProject', { name: 'Fall Retreat' });
  const t = g.__call('apiCreateTask', { projectId, title: 'Book cabins', assignees: [KARA] });
  g.__call('apiCreateTask', { parentId: t.taskId, title: 'Call camp' });
  g.__call('apiCreateTask', { parentId: t.taskId, title: 'Pay deposit' });
  g.__mail.length = 0;
  as(g, KARA);
  const after = g.__call('apiSetDone', t.taskId, true);
  assert.equal(after.task.done, true);
  assert.equal(after.subtasks.filter(s => s.done).length, 2);
  assert.match(after.activity[0].text, /completed it and 2 open subtasks/);
  assert.equal(mailTo(g, ADMIN).length, 1);
  assert.match(mailTo(g, ADMIN)[0].subject, /^Done: Book cabins/);
  const reopened = g.__call('apiSetDone', t.taskId, false);
  assert.equal(reopened.task.done, false);
  assert.equal(reopened.task.status, 'To do');
});

test('repeating tasks move to their next date instead of closing', () => {
  const g = app();
  const t = g.__call('apiCreateTask', { title: 'Staff meeting agenda', dueDate: '2026-12-14', repeat: 'Weekly' });
  const sub = g.__call('apiCreateTask', { parentId: t.taskId, title: 'Collect updates', dueDate: '2026-12-13' });
  g.__call('apiSetDone', sub.taskId, true);
  const after = g.__call('apiSetDone', t.taskId, true);
  assert.equal(after.task.done, false);
  assert.equal(after.task.dueDate, '2026-12-21', 'overdue weekly task jumps to the next date after today');
  assert.equal(after.subtasks[0].done, false, 'subtasks reopen');
  assert.equal(after.subtasks[0].dueDate, '2026-12-20', 'and shift with it');

  assert.equal(g.nextDue_('2026-12-15', 'Weekdays', '2026-12-18'), '2026-12-21');
  assert.equal(g.nextDue_('2026-01-31', 'Monthly', '2026-01-31'), '2026-02-28');
  assert.equal(g.nextDue_('2026-01-31', 'Monthly', '2026-03-01'), '2026-03-31', 'keeps the 31st after a short month');
  assert.equal(g.nextDue_('2026-12-25', 'Yearly', '2026-12-25'), '2027-12-25');
  assert.equal(g.nextDue_('', 'Daily', '2026-12-15'), '2026-12-16');
});

test('quick add creates personal to-dos and project tasks', () => {
  const g = app();
  g.__call('apiSaveProject', { name: 'Building Fund' });
  const a = g.__call('apiQuickAdd', 'Call the plumber tomorrow p1');
  assert.equal(a.title, 'Call the plumber');
  assert.deepEqual(a.assignees, [ADMIN], 'no project, no one named: it is mine');
  assert.equal(a.dueDate, '2026-12-16');
  assert.equal(a.priority, '1');
  const b = g.__call('apiQuickAdd', 'Update the pledge chart fri @dan #building');
  assert.equal(b.projectName, 'Building Fund');
  assert.deepEqual(b.assignees, [DAN]);
  assert.throws(() => g.__call('apiQuickAdd', '  tomorrow '), /Type what needs doing/);
});

test('who sees what', () => {
  const g = app();
  const open = g.__call('apiSaveProject', { name: 'Christmas Eve' });
  const closed = g.__call('apiSaveProject', { name: 'Staff Reviews', visibility: 'Members only', members: [DAN] });
  g.__call('apiCreateTask', { projectId: open.projectId, title: 'Candles' });
  const review = g.__call('apiCreateTask', { projectId: closed.projectId, title: 'Kara review', assignees: [] });
  const personal = g.__call('apiCreateTask', { title: 'Michael personal' });
  const forKara = g.__call('apiCreateTask', { projectId: closed.projectId, title: 'Kara: fill in self-review', assignees: [KARA] });

  as(g, KARA);
  assert.deepEqual(g.__call('apiProjects').map(p => p.name), ['Christmas Eve']);
  assert.throws(() => g.__call('apiTask', review.taskId), /private/);
  assert.throws(() => g.__call('apiTask', personal.taskId), /private/);
  assert.equal(g.__call('apiTask', forKara.taskId).task.projectName, '', 'assigned tasks are visible; the private project name is not');
  assert.deepEqual(g.__call('apiSearch', 'review').tasks.map(t => t.title), ['Kara: fill in self-review']);
  assert.throws(() => g.__call('apiSaveProject', { projectId: open.projectId, name: 'Renamed' }), /owner, its members or an admin/);
  assert.throws(() => g.__call('apiDeleteTask', review.taskId), /private/);

  as(g, DAN);
  assert.deepEqual(g.__call('apiProjects').map(p => p.name).sort(), ['Christmas Eve', 'Staff Reviews']);
  assert.throws(() => g.__call('apiDeleteTask', review.taskId), /Only the person who created/);
  assert.throws(() => g.__call('apiSaveProject', { projectId: closed.projectId, name: 'Staff Reviews', visibility: 'Everyone', members: [DAN] }), /Only the project owner/);
  as(g, ADMIN);
  assert.deepEqual(g.__call('apiDeleteTask', review.taskId).ok, true);
  assert.throws(() => g.__call('apiTask', review.taskId), /not found/);
});

test('editing a task logs it, notifies new assignees, and moves subtasks with it', () => {
  const g = app();
  const a = g.__call('apiSaveProject', { name: 'Alpha' });
  const b = g.__call('apiSaveProject', { name: 'Beta' });
  const t = g.__call('apiCreateTask', { projectId: a.projectId, title: 'Draft plan' });
  const sub = g.__call('apiCreateTask', { parentId: t.taskId, title: 'Outline' });
  g.__mail.length = 0;
  const r = g.__call('apiUpdateTask', t.taskId, { assignees: [KARA, DAN], dueDate: '2026-12-20', status: 'In progress', projectId: b.projectId, priority: '1' });
  assert.equal(r.task.status, 'In progress');
  assert.equal(r.task.projectName, 'Beta');
  assert.equal(r.subtasks[0].projectId, b.projectId);
  assert.equal(g.__mail.length, 2);
  const kinds = r.activity.map(x => x.type);
  for (const k of ['moved', 'assigned', 'due', 'status', 'edited']) assert.ok(kinds.includes(k), k);
  assert.throws(() => g.__call('apiUpdateTask', sub.taskId, { projectId: a.projectId }), /Move the main task/);
  assert.throws(() => g.__call('apiUpdateTask', t.taskId, { title: '  ' }), /needs a name/);
  assert.throws(() => g.__call('apiUpdateTask', t.taskId, { dueDate: 'soon' }), /not a date/);
  g.__mail.length = 0;
  g.__call('apiUpdateTask', t.taskId, { assignees: [KARA, DAN] });
  assert.equal(g.__mail.length, 0, 'no email when nothing changed');
});

test('comments notify the task\'s people and @mentions', () => {
  const g = app();
  const { projectId } = g.__call('apiSaveProject', { name: 'VBS' });
  const t = g.__call('apiCreateTask', { projectId, title: 'Plan VBS', assignees: [KARA] });
  const secret = g.__call('apiCreateTask', { title: 'Personal', assignees: [KARA] });
  g.__mail.length = 0;
  as(g, KARA);
  const r = g.__call('apiAddComment', t.taskId, 'Done with the first pass. @Dan can you check the budget?');
  assert.equal(r.comments.length, 1);
  assert.equal(r.comments[0].byName, 'Kara Smith');
  assert.match(mailTo(g, DAN)[0].subject, /Kara Smith mentioned you on: Plan VBS/);
  assert.match(mailTo(g, ADMIN)[0].subject, /New comment on: Plan VBS/);
  assert.equal(mailTo(g, KARA).length, 0, 'not to yourself');
  // Someone who can't open the task isn't emailed about it.
  g.__mail.length = 0;
  g.__call('apiAddComment', secret.taskId, '@Dan look at this');
  assert.equal(mailTo(g, DAN).length, 0);
  as(g, ADMIN);
  assert.equal(g.__call('apiDeleteComment', r.comments[0].commentId).comments.length, 0, 'the task owner, an admin, can delete it');
});

test('people can turn off emails', () => {
  const g = app();
  as(g, KARA);
  g.__call('apiSaveMyPrefs', { notify: false });
  as(g, ADMIN);
  g.__call('apiCreateTask', { title: 'Quiet', assignees: [KARA] });
  assert.equal(mailTo(g, KARA).length, 0);
});

test('files: upload to a project folder, attach links, create Google Docs', () => {
  const g = app();
  const { projectId } = g.__call('apiSaveProject', { name: 'Website Refresh', members: [KARA] });
  const t = g.__call('apiCreateTask', { projectId, title: 'Gather photos', assignees: [KARA] });
  const files = g.__call('apiUploadFiles', { taskId: t.taskId }, [{ name: 'hero.jpg', mimeType: 'image/jpeg', data: Buffer.from('jpg').toString('base64') }]);
  assert.deepEqual(files.map(f => f.name), ['hero.jpg']);
  const proj = g.__call('apiProject', projectId);
  assert.equal(proj.project.hasFolder, true);
  const folder = Object.values(g.__drive.folders).find(f => f.name === 'Website Refresh');
  assert.deepEqual(folder.files.map(f => f.name), ['hero.jpg']);
  assert.ok(folder.editors.includes(KARA) && folder.editors.includes(DAN), 'an Everyone project folder is shared with all staff');
  assert.ok(!folder.editors.includes(ADMIN), 'not with the owner, who already has it');
  assert.equal(proj.files[0].taskTitle, 'Gather photos');

  const doc = g.__call('apiCreateDoc', { taskId: t.taskId }, 'doc', 'Photo shot list');
  assert.match(doc.url, /drive\.google\.com/);
  assert.deepEqual(folder.files.map(f => f.name), ['hero.jpg', 'Photo shot list']);
  const linked = g.__call('apiAddLink', { projectId }, 'https://docs.google.com/document/d/' + folder.files[1].id + '/edit', '');
  assert.equal(linked[0].name, 'Photo shot list', 'Drive links get their real name');
  const web = g.__call('apiAddLink', { projectId }, 'https://www.canva.com/design/abc', '');
  assert.equal(web[0].name, 'www.canva.com');
  assert.throws(() => g.__call('apiAddLink', { projectId }, 'javascript:alert(1)'), /https:/);

  const after = g.__call('apiRemoveFile', files[0].fileId);
  assert.deepEqual(after.map(f => f.name), ['Photo shot list']);
  assert.equal(g.__call('apiTask', t.taskId).task.files, 1);

  // Members-only project folders are shared with members only; personal tasks use a personal folder.
  const priv = g.__call('apiSaveProject', { name: 'Finance', visibility: 'Members only', members: [DAN] });
  g.__call('apiProjectFolder', priv.projectId);
  const pf = Object.values(g.__drive.folders).find(f => f.name === 'Finance');
  assert.deepEqual(pf.editors, [DAN]);
  const mine = g.__call('apiCreateTask', { title: 'Receipts', assignees: [ADMIN, KARA] });
  g.__call('apiUploadFiles', { taskId: mine.taskId }, [{ name: 'r.pdf', mimeType: 'application/pdf', data: 'cGRm' }]);
  const personal = Object.values(g.__drive.folders).find(f => f.name === 'Personal — Michael Cole');
  assert.equal(personal.files[0].name, 'r.pdf');
  assert.deepEqual(personal.files[0].editors, [KARA], 'the file is shared with the people on the task');

  // A new staff member gets the Everyone project folders.
  g.__call('apiSavePerson', { email: 'new@church.test', name: 'New Person', role: 'Member' });
  assert.ok(folder.editors.includes('new@church.test'));
  assert.ok(!pf.editors.includes('new@church.test'));
});

test('home, team and calendar', () => {
  const g = app();
  const { projectId } = g.__call('apiSaveProject', { name: 'Advent', dueDate: '2026-12-24' });
  g.__call('apiCreateTask', { projectId, title: 'Late one', assignees: [ADMIN], dueDate: '2026-12-10' });
  g.__call('apiCreateTask', { projectId, title: 'Today one', assignees: [ADMIN], dueDate: '2026-12-15' });
  g.__call('apiCreateTask', { projectId, title: 'Friday one', assignees: [ADMIN], dueDate: '2026-12-18' });
  g.__call('apiCreateTask', { projectId, title: 'Kara thing', assignees: [KARA], dueDate: '2026-12-17' });
  g.__call('apiCreateTask', { projectId, title: 'Nobody yet' });
  const home = g.__call('apiHome');
  assert.deepEqual(home.stats, { overdue: 1, today: 1, week: 1, open: 3 });
  assert.deepEqual(home.focus.map(t => t.title), ['Late one', 'Today one']);
  assert.deepEqual(home.waiting.map(t => t.title), ['Kara thing']);
  assert.equal(home.projects[0].overdue, 1);
  const team = g.__call('apiTeam');
  const kara = team.people.find(p => p.email === KARA);
  assert.equal(kara.open, 1); assert.equal(kara.week, 1);
  assert.deepEqual(team.unassigned.map(t => t.title), ['Nobody yet']);
  const cal = g.__call('apiCalendar', '2026-12-01', '2026-12-31', '');
  assert.equal(cal.tasks.length, 4);
  assert.equal(cal.deadlines[0].name, 'Advent');
  assert.equal(g.__call('apiCalendar', '2026-12-01', '2026-12-31', KARA).tasks.length, 1);
  const boot = g.__call('apiBootstrap');
  assert.deepEqual(boot.counts, { open: 3, due: 2 });
  assert.equal(boot.projects[0].name, 'Advent');
});

test('the daily email', () => {
  const g = app();
  g.__call('apiCreateTask', { title: 'Overdue thing', assignees: [KARA], dueDate: '2026-12-10' });
  g.__call('apiCreateTask', { title: 'Tomorrow thing', assignees: [KARA], dueDate: '2026-12-16' });
  g.__call('apiCreateTask', { title: 'Later thing', assignees: [DAN], dueDate: '2026-12-30' });
  g.__mail.length = 0;
  assert.equal(g.sendDailyEmail(), 1);
  assert.equal(mailTo(g, KARA)[0].subject, 'Your tasks: 1 overdue, 1 coming up');
  assert.match(mailTo(g, KARA)[0].htmlBody, /Due tomorrow/);
  // Friday covers Monday; weekends are skipped.
  g.__call('apiCreateTask', { title: 'Monday thing', assignees: [DAN], dueDate: '2026-12-21' });
  g.__mail.length = 0;
  g.__setNow(new Date(2026, 11, 18, 7));
  g.sendDailyEmail();
  assert.match(mailTo(g, DAN)[0].htmlBody, /Due by Monday/);
  g.__mail.length = 0;
  g.__setNow(new Date(2026, 11, 19, 7));
  assert.equal(g.sendDailyEmail(), 0);
});

test('templates: saved apart from real work, then copied with shifted dates', () => {
  const g = app();
  const { projectId: tpl } = g.__call('apiSaveProject', { name: 'Easter (template)', dueDate: '2026-04-05', members: [KARA], template: true });
  g.__mail.length = 0;
  const lilies = g.__call('apiCreateTask', { projectId: tpl, title: 'Order lilies', assignees: [KARA], dueDate: '2026-03-08', priority: '2' });
  g.__call('apiCreateTask', { parentId: lilies.taskId, title: 'Get quotes', assignees: [DAN], dueDate: '2026-03-01' });
  g.__call('apiCreateTask', { projectId: tpl, title: 'Print bulletins', dueDate: '2026-04-02' });
  assert.equal(g.__mail.length, 0, 'nobody is emailed about template tasks');
  assert.equal(Object.keys(Object.values(g.__calendar.calendars)[0].events).length, 0, 'templates never reach the calendar');

  // Templates stay off home, My Tasks, the team page and the sidebar.
  as(g, KARA);
  assert.equal(g.__call('apiMyTasks', 'assigned').length, 0);
  const boot = g.__call('apiBootstrap');
  assert.equal(boot.projects.length, 0);
  assert.deepEqual(boot.templates.map(t => t.name), ['Easter (template)']);
  assert.equal(g.__call('apiProject', tpl).project.template, true);

  // Start Easter 2027 (March 28) from it: everything moves 357 days.
  const r = g.__call('apiCopyProject', tpl, { name: 'Easter 2027', dueDate: '2027-03-28', keepAssignees: true });
  assert.equal(r.tasks, 3);
  assert.equal(r.shift, 357);
  const p = g.__call('apiProject', r.projectId);
  assert.equal(p.project.template, false);
  assert.equal(p.project.dueDate, '2027-03-28');
  const byTitle = Object.fromEntries(p.tasks.map(t => [t.title, t]));
  assert.equal(byTitle['Order lilies'].dueDate, '2027-02-28');
  assert.equal(byTitle['Get quotes'].dueDate, '2027-02-21');
  assert.equal(byTitle['Get quotes'].parentId, byTitle['Order lilies'].taskId, 'subtasks point at the new parent');
  assert.deepEqual(byTitle['Order lilies'].assignees, [KARA]);
  assert.equal(byTitle['Order lilies'].status, 'To do');
  assert.equal(p.project.ownerEmail, KARA, 'whoever starts it owns it');

  // One email each, listing that person's tasks. Kara started it, so she gets none.
  assert.equal(mailTo(g, KARA).length, 0);
  assert.equal(mailTo(g, DAN).length, 1);
  assert.match(mailTo(g, DAN)[0].subject, /Kara Smith started Easter 2027 — you have 1 task/);
  assert.match(mailTo(g, DAN)[0].htmlBody, /Get quotes/);
  assert.match(mailTo(g, DAN)[0].htmlBody, /from the Easter \(template\) template/);

  // Without assignees, and saving a real project back as a template.
  const bare = g.__call('apiCopyProject', r.projectId, { name: 'Easter 2028', dueDate: '2028-04-16' });
  assert.ok(g.__call('apiProject', bare.projectId).tasks.every(t => !t.assignees.length));
  const saved = g.__call('apiCopyProject', r.projectId, { name: 'Easter v2', template: true });
  assert.equal(saved.shift, 0);
  assert.equal(g.__call('apiProject', saved.projectId).project.template, true);
});

test('calendar sync: open dated tasks become events with their assignees as guests', () => {
  const g = app();
  const cal = Object.values(g.__calendar.calendars)[0];
  assert.ok(cal, 'setup made the calendar');
  assert.equal(g.readSettings_()['Task calendar ID'], cal.getId());
  const events = () => Object.values(cal.events).map(e => e._ev);

  const { projectId } = g.__call('apiSaveProject', { name: 'Christmas Eve', dueDate: '2026-12-24' });
  const t = g.__call('apiCreateTask', { projectId, title: 'Candles', assignees: [KARA], dueDate: '2026-12-20', priority: '1' });
  g.__call('apiCreateTask', { projectId, title: 'Someday', assignees: [KARA] });
  assert.equal(events().length, 1, 'undated tasks stay off');
  let ev = events()[0];
  assert.equal(ev.title, '‼ Candles · Christmas Eve');
  assert.equal(ev.day, '2026-12-20');
  assert.deepEqual(ev.guests, [KARA]);
  assert.equal(ev.sendInvites, false);
  assert.match(ev.description, /Open the task: .*\?task=/);

  g.__call('apiUpdateTask', t.taskId, { dueDate: '2026-12-22', assignees: [DAN], title: 'Buy candles' });
  ev = events()[0];
  assert.equal(ev.day, '2026-12-22');
  assert.deepEqual(ev.guests, [DAN]);
  assert.equal(ev.title, '‼ Buy candles · Christmas Eve');

  g.__call('apiSetDone', t.taskId, true);
  assert.equal(events().length, 0, 'done tasks leave the calendar');
  g.__call('apiSetDone', t.taskId, false);
  assert.equal(events().length, 1, 'and come back when reopened');

  // A repeating task's event moves with it.
  const weekly = g.__call('apiCreateTask', { title: 'Staff meeting notes', dueDate: '2026-12-15', repeat: 'Weekly' });
  g.__call('apiSetDone', weekly.taskId, true);
  assert.ok(events().some(e => e.title === 'Staff meeting notes' && e.day === '2026-12-22'));

  g.__call('apiDeleteTask', t.taskId);
  assert.ok(!events().some(e => /candles/.test(e.title)));

  // Turned off: nothing new is added.
  g.__call('apiSaveSettings', { 'Google Calendar sync': 'No' });
  g.__call('apiCreateTask', { title: 'Quiet', dueDate: '2026-12-30' });
  assert.ok(!events().some(e => e.title === 'Quiet'));
  g.__call('apiSaveSettings', { 'Google Calendar sync': 'Yes' });
  assert.ok(events().some(e => e.title === 'Quiet'), 'turning it back on catches up');
});

test('overview: KPIs, at-risk projects, teams, deadlines and weekly throughput', () => {
  const g = app();
  const { projectId: soon } = g.__call('apiSaveProject', { name: 'Christmas Eve', dueDate: '2026-12-24', team: 'Worship & Production' });
  const { projectId: late } = g.__call('apiSaveProject', { name: 'Fall Festival', dueDate: '2026-11-01', team: 'Kids' });
  const { projectId: fine } = g.__call('apiSaveProject', { name: 'Website', dueDate: '2027-06-01', team: 'Communications' });
  g.__call('apiSaveProject', { name: 'VBS (template)', team: 'Kids', template: true });
  g.__call('apiCreateTask', { projectId: soon, title: 'Rehearsal', assignees: [DAN], dueDate: '2026-12-22' });
  g.__call('apiCreateTask', { projectId: soon, title: 'Slides', assignees: [DAN], dueDate: '2026-12-23' });
  g.__call('apiCreateTask', { projectId: late, title: 'Thank volunteers', assignees: [KARA], dueDate: '2026-11-05' });
  const done = g.__call('apiCreateTask', { projectId: fine, title: 'Pick a theme', assignees: [KARA], dueDate: '2027-01-10' });
  g.__call('apiSetDone', done.taskId, true);

  const o = g.__call('apiOverview');
  assert.deepEqual(o.kpis, { projects: 3, open: 3, overdue: 1, doneWeek: 1, atRisk: 2, unassigned: 0 });
  assert.deepEqual(o.atRisk.map(p => p.name), ['Fall Festival', 'Christmas Eve']);
  assert.deepEqual(o.atRisk[0].reasons, ['Past its due date', '1 overdue task']);
  assert.deepEqual(o.atRisk[1].reasons, ['Due in 9 days, 0% done']);
  const kids = o.teams.find(t => t.team === 'Kids');
  assert.deepEqual(kids, { team: 'Kids', projects: 1, open: 1, overdue: 1, dueWeek: 0, doneWeek: 0, atRisk: 1 });
  assert.deepEqual(o.teams.map(t => t.team), ['Communications', 'Worship & Production', 'Kids'], 'in the order of the Teams setting');
  assert.deepEqual(o.deadlines.map(p => p.name), ['Christmas Eve']);
  assert.equal(o.weeks.length, 8);
  assert.equal(o.weeks[7].start, '2026-12-14');
  assert.equal(o.weeks[7].done, 1);
  assert.deepEqual(o.overdue.map(t => t.title), ['Thank volunteers']);

  // Members-only work stays hidden from people outside it.
  g.__call('apiSaveProject', { name: 'Staff Reviews', visibility: 'Members only', dueDate: '2026-12-01' });
  as(g, KARA);
  assert.ok(!g.__call('apiOverview').atRisk.some(p => p.name === 'Staff Reviews'));
});
