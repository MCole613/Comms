/**
 * Email.gs — email helpers, in your brand colors.
 */

function esc_(s) {
  return String(s === undefined || s === null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;')
    .replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}
function escBr_(s) { return esc_(s).replace(/\n/g, '<br>'); }

function isRealEmail_(e) { return /@/.test(e || '') && !/@example\./i.test(e); }

function send_(settings, opts) {
  var to = [].concat(opts.to || []).map(lc_).filter(isRealEmail_);
  to = to.filter(function (e, i) { return to.indexOf(e) === i; });
  if (!to.length) return;
  var cc = [].concat(opts.cc || []).map(lc_).filter(function (e) { return isRealEmail_(e) && to.indexOf(e) < 0; });
  var msg = {
    to: to.join(','), subject: opts.subject, name: settings['Brand header text'] || 'Calvary Meetings',
    htmlBody: boldWeekdays(wrapEmail_(opts.html, settings))
  };
  if (cc.length) msg.cc = cc.join(',');
  if (opts.replyTo && isRealEmail_(opts.replyTo)) msg.replyTo = opts.replyTo;
  MailApp.sendEmail(msg);
}

function color_(v, fallback) { return /^#[0-9a-f]{3,8}$/i.test(String(v || '').trim()) ? String(v).trim() : fallback; }

function wrapEmail_(inner, s) {
  var head = color_(s['Brand header color'], '#00b5e2');
  var headInk = color_(s['Brand header text color'], '#ffffff');
  return '<div style="font-family:-apple-system,BlinkMacSystemFont,Segoe UI,Roboto,Helvetica,Arial,sans-serif;font-size:15px;line-height:1.5;color:#1f2933;max-width:640px">' +
    '<div style="background:' + head + ';color:' + headInk + ';padding:16px 20px;border-radius:8px 8px 0 0;font-weight:700;font-size:17px">' +
    esc_(s['Brand header text'] || 'Calvary Meetings') + '</div>' +
    '<div style="border:1px solid #dfe4ea;border-top:0;padding:20px;border-radius:0 0 8px 8px">' + inner + '</div>' +
    (s['Brand footer text'] ? '<p style="font-size:12px;color:#66727f;text-align:center">' + esc_(s['Brand footer text']) + '</p>' : '') + '</div>';
}

function button_(href, label, s) {
  if (!href) return '';
  return '<p style="margin:20px 0"><a href="' + esc_(href) + '" style="background:' + color_(s['Brand accent color'], '#00b5e2') +
    ';color:#fff;padding:11px 18px;border-radius:6px;text-decoration:none;display:inline-block;font-weight:600;font-size:14px">' + esc_(label) + '</a></p>';
}

function rows_(pairs) {
  return '<table style="border-collapse:collapse;font-size:14px;width:100%">' + pairs.filter(function (p) { return p[1]; }).map(function (p) {
    return '<tr><td style="padding:5px 10px 5px 0;color:#66727f;vertical-align:top;white-space:nowrap">' + esc_(p[0]) + '</td><td style="padding:5px 0">' + escBr_(p[1]) + '</td></tr>';
  }).join('') + '</table>';
}
