/**
 * Sms.gs — text messages, sent through a Twilio account.
 *
 * Keys are kept in Project Settings → Script properties, not in the app's
 * Settings page, so nobody using the app can see them:
 *   TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN, and
 *   TWILIO_FROM (a Twilio number like +14125550100, or a Messaging Service ID that starts with MG).
 * Until all three are set, everything else works and reminders go by email.
 */

function smsConfig_() {
  var p = PropertiesService.getScriptProperties();
  var c = { sid: p.getProperty('TWILIO_ACCOUNT_SID'), token: p.getProperty('TWILIO_AUTH_TOKEN'), from: p.getProperty('TWILIO_FROM') };
  return c.sid && c.token && c.from ? c : null;
}

/** '(412) 555-0100' → '+14125550100'; '' if it isn't a phone number. */
function phone_(s) {
  s = String(s || '').trim();
  var d = s.replace(/\D/g, '');
  if (s.charAt(0) === '+') return d.length >= 8 && d.length <= 15 ? '+' + d : '';
  if (d.length === 11 && d.charAt(0) === '1') d = d.slice(1);
  return /^[2-9]\d{2}[2-9]\d{6}$/.test(d) ? '+1' + d : '';
}

/** Plain characters only: one curly quote or dash more than doubles the cost of a text. */
function smsClean_(s) {
  return String(s || '').replace(/[\u2018\u2019]/g, "'").replace(/[\u201c\u201d]/g, '"').replace(/[\u2010-\u2015]/g, '-').replace(/\u2026/g, '...').replace(/\u00a0/g, ' ');
}

/** Sends one text. Returns '' when Twilio accepts it, or why it couldn't be sent. */
function sendText_(to, body) {
  var c = smsConfig_();
  if (!c) return 'Texting is not set up yet.';
  var payload = { To: to, Body: smsClean_(body) };
  payload[/^MG/.test(c.from) ? 'MessagingServiceSid' : 'From'] = c.from;
  try {
    var res = UrlFetchApp.fetch('https://api.twilio.com/2010-04-01/Accounts/' + encodeURIComponent(c.sid) + '/Messages.json', {
      method: 'post', payload: payload, muteHttpExceptions: true,
      headers: { Authorization: 'Basic ' + Utilities.base64Encode(c.sid + ':' + c.token) }
    });
    if (res.getResponseCode() < 300) return '';
    var err = {};
    try { err = JSON.parse(res.getContentText()); } catch (e) { /* not JSON */ }
    if (Number(err.code) === 21610) return 'They replied STOP, so texts are turned off.';
    return 'Text not sent: ' + String(err.message || 'error ' + res.getResponseCode()).slice(0, 200);
  } catch (e) {
    return 'Text not sent: ' + String(e.message).slice(0, 200);
  }
}
