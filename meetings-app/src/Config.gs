/**
 * Config.gs — the app's data layout and default settings.
 *
 * All data lives in one spreadsheet the app creates and protects
 * ("Calvary Meetings — Data"). Nobody needs to open it; settings are edited in the app.
 */

var TABLES = {
  SETTINGS: 'Settings', PEOPLE: 'People', SESSIONS: 'Sessions',
  MEETINGS: 'Meetings', GUESTS: 'Meeting Guests', BOOKING: 'Booking Links'
};

/** [key, header] — keys are used in code, headers are what the data file shows. */
var COLUMNS = {};
COLUMNS[TABLES.PEOPLE] = [['email', 'Email'], ['name', 'Name'], ['role', 'Role'], ['active', 'Active']];
COLUMNS[TABLES.SESSIONS] = [
  ['tokenHash', 'Token Hash'], ['email', 'Email'], ['created', 'Created'], ['expires', 'Expires'], ['revoked', 'Revoked']
];
COLUMNS[TABLES.MEETINGS] = [
  ['meetingId', 'Meeting ID'], ['created', 'Created'], ['createdBy', 'Created By'], ['host', 'Host'], ['team', 'Team'], ['title', 'Title'],
  ['location', 'Location'], ['notes', 'Notes'], ['length', 'Minutes'], ['mode', 'Mode'], ['options', 'Times Offered'], ['status', 'Status'],
  ['start', 'Start'], ['autoBook', 'Book Automatically'], ['hideGuests', 'Hide Guest List'], ['meet', 'Google Meet'], ['meetLink', 'Meet Link'],
  ['remindVia', 'Remind By'], ['reminders', 'Reminders (minutes before)'], ['remindersSent', 'Reminders Sent'],
  ['calendarId', 'Calendar'], ['eventId', 'Event ID'], ['eventLink', 'Event Link'], ['updatedAt', 'Updated']
];
COLUMNS[TABLES.GUESTS] = [
  ['guestId', 'Guest ID'], ['meetingId', 'Meeting ID'], ['name', 'Name'], ['email', 'Email'], ['phone', 'Phone'], ['texts', 'Texts OK'],
  ['token', 'Link Key'], ['answers', 'Answers'], ['note', 'Note'], ['answeredAt', 'Answered'], ['problem', 'Problem']
];
COLUMNS[TABLES.BOOKING] = [
  ['owner', 'Owner'], ['slug', 'Link Name'], ['active', 'Active'], ['length', 'Minutes'], ['weekdays', 'Weekdays'], ['dayStart', 'Day Start'], ['dayEnd', 'Day End'],
  ['noticeHours', 'Notice Hours'], ['daysAhead', 'Days Ahead'], ['approve', 'Approve First'], ['location', 'Location'], ['meet', 'Google Meet'],
  ['intro', 'Intro'], ['remindVia', 'Remind By'], ['reminders', 'Reminders (minutes before)']
];

var ROLES = { ADMIN: 'Admin', STAFF: 'Staff' };

/** [setting, default, help] — editable in the app under Settings. */
var DEFAULT_SETTINGS = [
  ['Brand header text', 'Calvary Meetings', 'Shown at the top of the app, in emails and in texts.'],
  ['Brand header color', '#00b5e2', ''],
  ['Brand header text color', '#ffffff', ''],
  ['Brand accent color', '#00b5e2', ''],
  ['Brand footer text', '', 'Footer line on every email.'],
  ['Self sign-up domains', '', 'Anyone with an email at these domains (comma-separated, e.g. calvaryirwin.com) can sign in and schedule meetings without being added. Everyone else must be on the People list. Guests never need to sign in.']
];
