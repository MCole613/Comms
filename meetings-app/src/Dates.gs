/** Dates.gs — date helpers. */

function parseIsoDate(s) {
  var m = /^(\d{4})-(\d{1,2})-(\d{1,2})/.exec(String(s || '').trim());
  if (!m) throw new Error('Invalid date "' + s + '"');
  return new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
}
function toIsoDate(d) {
  return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2);
}
function addDaysIso(iso, n) {
  var d = parseIsoDate(iso);
  return toIsoDate(new Date(d.getFullYear(), d.getMonth(), d.getDate() + n));
}
var WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
var MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

/** The app's one date format: "Friday November-20-2026". */
function prettyIso(iso) {
  if (!iso) return '';
  var d = parseIsoDate(iso);
  return WEEKDAYS[d.getDay()] + ' ' + MONTHS[d.getMonth()] + '-' + d.getDate() + '-' + d.getFullYear();
}

/** Bolds weekday names in the text parts of an HTML string (not inside tags). */
function boldWeekdays(html) {
  var re = /\b(Sunday|Monday|Tuesday|Wednesday|Thursday|Friday|Saturday)\b/g;
  return String(html).replace(/(^|>)([^<]+)/g, function (m, gt, text) { return gt + text.replace(re, '<b>$1</b>'); });
}
