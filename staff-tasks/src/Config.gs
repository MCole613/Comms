/**
 * Config.gs — the app's data layout, fixed lists and default settings.
 *
 * All data lives in one spreadsheet the app creates and locks
 * ("Staff Tasks — Data"). Nobody needs to open it; it's there for backups
 * and exports. Day-to-day settings are edited in the app (Admin).
 */

var TABLES = {
  SETTINGS: 'Settings',
  PEOPLE: 'People',
  PROJECTS: 'Projects',
  TASKS: 'Tasks',
  COMMENTS: 'Comments',
  FILES: 'Files',
  ACTIVITY: 'Activity',
  SESSIONS: 'Sessions'
};

/** [key, header]: keys are used in code, headers are what the data file shows. */
var COLUMNS = {};
COLUMNS[TABLES.PEOPLE] = [
  ['email', 'Email'], ['name', 'Name'], ['role', 'Role'], ['team', 'Team'], ['active', 'Active'],
  ['notify', 'Instant Emails'], ['digest', 'Daily Email']
];
COLUMNS[TABLES.PROJECTS] = [
  ['projectId', 'Project ID'], ['name', 'Name'], ['description', 'Description'], ['ownerEmail', 'Owner'],
  ['members', 'Members'], ['visibility', 'Visibility'], ['status', 'Status'], ['color', 'Color'],
  ['startDate', 'Start Date'], ['dueDate', 'Due Date'], ['team', 'Team'], ['folderId', 'Drive Folder ID'],
  ['createdBy', 'Created By'], ['createdAt', 'Created'], ['updatedAt', 'Updated'],
  ['template', 'Template']
];
COLUMNS[TABLES.TASKS] = [
  ['taskId', 'Task ID'], ['projectId', 'Project ID'], ['parentId', 'Parent Task ID'], ['title', 'Task'],
  ['notes', 'Notes'], ['assignees', 'Assigned To'], ['status', 'Status'], ['priority', 'Priority'],
  ['dueDate', 'Due Date'], ['repeat', 'Repeats'], ['createdBy', 'Created By'], ['createdAt', 'Created'],
  ['completedAt', 'Completed'], ['completedBy', 'Completed By'], ['updatedAt', 'Updated'], ['deleted', 'Deleted'],
  ['calendarEventId', 'Calendar Event ID']
];
COLUMNS[TABLES.COMMENTS] = [
  ['commentId', 'Comment ID'], ['taskId', 'Task ID'], ['projectId', 'Project ID'], ['by', 'By'], ['at', 'When'], ['text', 'Comment']
];
COLUMNS[TABLES.FILES] = [
  ['fileId', 'File ID'], ['taskId', 'Task ID'], ['projectId', 'Project ID'], ['name', 'Name'], ['url', 'Link'],
  ['driveId', 'Drive ID'], ['kind', 'Kind'], ['mimeType', 'Type'], ['by', 'Added By'], ['at', 'Added'], ['removed', 'Removed']
];
COLUMNS[TABLES.ACTIVITY] = [
  ['at', 'When'], ['projectId', 'Project ID'], ['taskId', 'Task ID'], ['by', 'By'], ['type', 'Type'], ['text', 'Text']
];
COLUMNS[TABLES.SESSIONS] = [
  ['tokenHash', 'Token Hash'], ['email', 'Email'], ['created', 'Created'], ['expires', 'Expires'], ['revoked', 'Revoked']
];

var ROLES = { ADMIN: 'Admin', MEMBER: 'Member' };

var STATUS = { TODO: 'To do', DOING: 'In progress', WAITING: 'Waiting', DONE: 'Done' };
var STATUSES = [STATUS.TODO, STATUS.DOING, STATUS.WAITING, STATUS.DONE];

var PROJECT_STATUS = { ACTIVE: 'Active', HOLD: 'On hold', DONE: 'Done', ARCHIVED: 'Archived' };
var PROJECT_STATUSES = [PROJECT_STATUS.ACTIVE, PROJECT_STATUS.HOLD, PROJECT_STATUS.DONE, PROJECT_STATUS.ARCHIVED];

/** Who can see a project: every staff member, or only its members. */
var VISIBILITY = { EVERYONE: 'Everyone', MEMBERS: 'Members only' };

/** 1 is most urgent. Blank means Normal. */
var PRIORITIES = [
  { value: '1', label: 'Urgent' }, { value: '2', label: 'High' },
  { value: '3', label: 'Normal' }, { value: '4', label: 'Low' }
];

var REPEATS = ['', 'Daily', 'Weekdays', 'Weekly', 'Every 2 weeks', 'Monthly', 'Yearly'];

var PROJECT_COLORS = ['#2563eb', '#0f9d7a', '#d97706', '#7c3aed', '#db2777', '#0891b2', '#65a30d', '#dc2626', '#475569'];

/** [setting, default, help]: editable in the app under Admin. */
var DEFAULT_SETTINGS = [
  ['Brand header text', 'Calvary Staff Tasks', 'Shown at the top of the app and on emails.'],
  ['Brand accent color', '#00b5e2', 'Buttons, links and highlights.'],
  ['Brand sidebar color', '#14212e', 'Background of the left-hand menu.'],
  ['Brand font', 'Inter', 'Google Font for body text.'],
  ['Brand header font', 'Montserrat', 'Google Font for headings.'],
  ['Brand footer text', '', 'Footer line on every email.'],
  ['Teams', 'Pastoral, Operations, Facilities, Finance & Admin, Communications, Worship & Production, Kids, Students, Young Adults, Groups, Care, Guest Services, Missions & Outreach', 'Comma-separated. Used to group people and projects.'],
  ['Drive folder', '', 'Drive folder link where every project gets its own folder. Setup creates one if left blank.'],
  ['Self sign-up domains', '', 'Anyone with an email at these domains (comma-separated, e.g. calvaryirwin.com) can sign in without being added. Everyone else must be on the People list.'],
  ['Send daily email', 'Yes', 'Each morning, people get their overdue tasks and what is due today and tomorrow (nothing is sent when there is nothing due).'],
  ['Daily email hour', '7', 'Hour of the day (0–23, in the script time zone) the daily email goes out. Run setup again after changing it.'],
  ['Google Calendar sync', 'Yes', 'Puts each open task with a due date on the calendar of the people it is assigned to (as an all-day event they are invited to), and removes it when the task is done.'],
  ['Task calendar ID', '', 'The Google Calendar that holds the task events. Setup creates one. It belongs to the account that runs the app and holds every task, private ones too, so leave it unshared: people see their own tasks on their own calendars as invitations.'],
  ['Skip weekends', 'Yes', 'No daily email on Saturday and Sunday; Friday\'s email includes Monday.']
];

var MAX_FILE_BYTES = 10 * 1024 * 1024;
var MAX_TEXT = 20000;
