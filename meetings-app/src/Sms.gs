/**
 * Sms.gs — text messages, sent through the church's Clearstream account.
 *
 * Kept in Project Settings → Script properties, not in the app's Settings page,
 * so nobody using the app can see the key:
 *   CLEARSTREAM_API_KEY  required
 *   CLEARSTREAM_FROM     optional: which of your Clearstream numbers to send from
 *   CLEARSTREAM_HEADER   optional: the name at the start of each text (otherwise your default header)
 * Until the key is set, everything else works and reminders go by email.
 */

function smsConfig_() {
  var p = PropertiesService.getScriptProperties();
  var key = p.getProperty('CLEARSTREAM_API_KEY');
  return key ? { key: key, from: p.getProperty('CLEARSTREAM_FROM') || '', header: p.getProperty('CLEARSTREAM_HEADER') || '' } : null;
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

/** Sends one text. Returns '' when Clearstream accepts it, or why it couldn't be sent. */
function sendText_(to, body) {
  var c = smsConfig_();
  if (!c) return 'Texting is not set up yet.';
  // One number per call: with a list, Clearstream skips opted-out people without saying so.
  var payload = { to: to, text_body: smsClean_(body) };
  if (c.from) payload.from = c.from;
  if (c.header) payload.text_header = smsClean_(c.header); else payload.use_default_header = true;
  var opts = { method: 'post', contentType: 'application/json', payload: JSON.stringify(payload), muteHttpExceptions: true, headers: { 'X-Api-Key': c.key } };
  try {
    var res, code;
    for (var tries = 0; tries < 3; tries++) {
      if (tries) Utilities.sleep(5000);
      res = UrlFetchApp.fetch('https://api.getclearstream.com/v1/texts', opts);
      code = res.getResponseCode();
      if (code !== 429) break; // 429: too many at once and not sent, so trying again is safe
    }
    if (code >= 200 && code < 300) return '';
    var text = String(res.getContentText() || ''), why = '';
    try { var j = JSON.parse(text), e = j.error || j; why = typeof e === 'string' ? e : e.message || JSON.stringify(e); } catch (err) { why = ''; }
    if (/opt(ed)?[ -]?out|unsubscrib/i.test(why)) return 'They replied STOP to church texts, so texts are turned off.';
    return 'Text not sent: ' + String(why || 'Clearstream error ' + code).slice(0, 200);
  } catch (e) {
    return 'Text not sent: ' + String(e.message).slice(0, 200);
  }
}

/** Settings → Send a test text. Shows exactly what Clearstream says if it doesn't go. */
function apiTestText(number) {
  assertAdmin_(currentUser_());
  var to = phone_(number);
  if (!to) throw new Error('Enter a 10-digit mobile number, like 412-555-0100.');
  var problem = sendText_(to, 'This is a test from ' + (readSettings_()['Brand header text'] || 'Calvary Meetings') + '. Texting works.');
  if (problem) throw new Error(problem);
  return { ok: true };
}
