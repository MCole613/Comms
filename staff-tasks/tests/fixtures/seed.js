// Sample staff, projects and tasks for the demo and the screenshots.
// Dates count from "today", so the sample always looks current.
module.exports = function seed(g) {
  const pad = (n) => String(n).padStart(2, '0');
  const base = g.__today();
  const day = (n) => { const d = new Date(base.getFullYear(), base.getMonth(), base.getDate() + n); return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); };

  const ADMIN = 'admin@church.test';
  const P = {
    michael: ADMIN, kara: 'kara@church.test', dan: 'dan@church.test', jamie: 'jamie@church.test',
    sarah: 'sarah@church.test', tom: 'tom@church.test', lisa: 'lisa@church.test', chris: 'chris@church.test'
  };
  g.__setUser(ADMIN);
  const api = (...a) => g.__api(...a);
  [
    [P.michael, 'Michael Cole', 'Admin', 'Communications'], [P.kara, 'Kara Smith', 'Member', 'Kids'],
    [P.dan, 'Dan Jones', 'Member', 'Operations'], [P.jamie, 'Jamie Lee', 'Member', 'Communications'],
    [P.sarah, 'Sarah Miller', 'Member', 'Pastoral'], [P.tom, 'Tom Becker', 'Member', 'Worship & Production'],
    [P.lisa, 'Lisa Grant', 'Member', 'Groups'], [P.chris, 'Chris Ortiz', 'Member', 'Students']
  ].forEach(([email, name, role, team]) => api('apiSavePerson', { email, name, role, team }));

  const as = (who) => g.__setUser(who);
  const task = (fields) => api('apiCreateTask', fields);

  // --- Easter ---
  as(P.sarah);
  const easter = api('apiSaveProject', {
    name: 'Easter 2027', team: 'Pastoral', dueDate: day(110), startDate: day(-5), color: '#7c3aed',
    description: 'Good Friday and Easter Sunday services, egg hunt, and the invite campaign. Goal: 1,200 guests across 4 services.',
    members: [P.michael, P.tom, P.kara, P.jamie, P.dan]
  }).projectId;
  const lilies = task({ projectId: easter, title: 'Order Easter lilies and stage florals', assignees: [P.dan], dueDate: day(3), priority: '2' });
  task({ parentId: lilies.taskId, title: 'Get three quotes', assignees: [P.dan], dueDate: day(-1) });
  task({ parentId: lilies.taskId, title: 'Confirm budget with Sarah', assignees: [P.dan], dueDate: day(1) });
  task({ parentId: lilies.taskId, title: 'Place the order', assignees: [P.dan], dueDate: day(3) });
  const invite = task({ projectId: easter, title: 'Design the invite card and social graphics', assignees: [P.jamie], dueDate: day(9), priority: '1',
    notes: 'Theme: "Come Alive". 4x6 invite card (print 3,000), Instagram square + story, website banner. Brand fonts only.' });
  task({ parentId: invite.taskId, title: 'Draft concepts (2 options)', assignees: [P.jamie], dueDate: day(4) });
  task({ parentId: invite.taskId, title: 'Review with pastoral team', assignees: [P.sarah], dueDate: day(6) });
  task({ parentId: invite.taskId, title: 'Send card to printer', assignees: [P.michael], dueDate: day(9) });
  task({ projectId: easter, title: 'Book extra parking attendants', assignees: [P.dan], dueDate: day(20), status: 'Waiting' });
  task({ projectId: easter, title: 'Plan the set list and rehearsal schedule', assignees: [P.tom], dueDate: day(14), status: 'In progress' });
  task({ projectId: easter, title: 'Recruit 40 egg hunt volunteers', assignees: [P.kara], dueDate: day(30) });
  task({ projectId: easter, title: 'Write the Easter Sunday message', assignees: [P.sarah], dueDate: day(45) });
  task({ projectId: easter, title: 'Confirm service times', assignees: [P.sarah], dueDate: day(-6), status: 'Done' });
  api('apiSetDone', task({ projectId: easter, title: 'Reserve the overflow room', assignees: [P.dan], dueDate: day(-3) }).taskId, true);
  as(P.jamie);
  api('apiAddComment', invite.taskId, 'First pass is in the Drive folder. @Sarah Miller can you look before Thursday?');
  as(P.sarah);
  api('apiAddComment', invite.taskId, 'Love option B. Can we try the headline in white?');
  as(P.jamie);
  api('apiAddLink', { taskId: invite.taskId }, 'https://www.canva.com/design/easter-invite', 'Easter invite (Canva)');

  // --- Christmas Eve ---
  as(ADMIN);
  const xmas = api('apiSaveProject', {
    name: 'Christmas Eve Services', team: 'Worship & Production', dueDate: day(9), color: '#dc2626',
    description: 'Three candlelight services. Everything has to be ready by the 23rd.',
    members: [P.tom, P.dan, P.kara, P.lisa]
  }).projectId;
  task({ projectId: xmas, title: 'Order candles and drip guards', assignees: [P.dan], dueDate: day(-2), priority: '1' });
  task({ projectId: xmas, title: 'Finalize the run sheet', assignees: [P.tom, P.michael], dueDate: day(0), status: 'In progress' });
  task({ projectId: xmas, title: 'Kids check-in volunteers for all 3 services', assignees: [P.kara], dueDate: day(2) });
  task({ projectId: xmas, title: 'Greeter and usher schedule', assignees: [P.lisa], dueDate: day(4) });
  task({ projectId: xmas, title: 'Test the livestream', assignees: [P.tom], dueDate: day(7) });
  task({ projectId: xmas, title: 'Print programs' });
  task({ projectId: xmas, title: 'Book the brass quartet', assignees: [P.tom], dueDate: day(-12), status: 'Done' });

  // --- Website ---
  const web = api('apiSaveProject', {
    name: 'Website Refresh', team: 'Communications', dueDate: day(60), color: '#0891b2',
    description: 'New homepage, ministry pages and an online "Plan a visit" form.', members: [P.jamie]
  }).projectId;
  task({ projectId: web, title: 'Write copy for the Plan a Visit page', assignees: [P.michael], dueDate: day(5) });
  task({ projectId: web, title: 'Photo shoot on a Sunday', assignees: [P.jamie], dueDate: day(12), status: 'Waiting', notes: 'Waiting on photographer to confirm.' });
  task({ projectId: web, title: 'Gather staff headshots', assignees: [P.jamie], dueDate: day(21) });
  task({ projectId: web, title: 'Ministry leaders review their pages', assignees: [P.kara, P.lisa, P.chris], dueDate: day(35) });

  // --- Fall Retreat (on hold) and a members-only project ---
  as(P.chris);
  api('apiSaveProject', { name: 'Student Winter Retreat', team: 'Students', dueDate: day(45), color: '#65a30d', members: [P.kara],
    description: 'High school retreat at Camp Lakeside, 85 students.' });
  const retreat = api('apiProjects').find(p => p.name === 'Student Winter Retreat').projectId;
  task({ projectId: retreat, title: 'Collect deposits', assignees: [P.chris], dueDate: day(8) });
  task({ projectId: retreat, title: 'Background checks for adult leaders', assignees: [P.chris], dueDate: day(15), priority: '2' });
  task({ projectId: retreat, title: 'Book buses', assignees: [P.dan], dueDate: day(18) });

  as(ADMIN);
  api('apiSaveProject', { name: 'Staff Reviews', visibility: 'Members only', members: [P.sarah], color: '#475569', team: 'Pastoral',
    description: 'Annual reviews. Only Sarah and Michael can see this.' });

  // --- Recurring and personal tasks ---
  task({ title: 'Send the weekly staff email', assignees: [ADMIN], dueDate: day(1), repeat: 'Weekly' });
  task({ title: 'Approve volunteer background checks', assignees: [ADMIN], dueDate: day(-1), priority: '2' });
  task({ title: 'Review the budget variance report', assignees: [ADMIN], dueDate: day(6), repeat: 'Monthly' });
  task({ title: 'Call the plumber about the kitchen sink', assignees: [P.dan], dueDate: day(1) });
  as(P.sarah);
  task({ title: 'Prepare the Sunday announcements slide', assignees: [ADMIN], dueDate: day(0), projectId: xmas });

  g.__setUser(ADMIN);
  return { ADMIN, P };
};
