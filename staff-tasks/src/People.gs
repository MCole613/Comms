/**
 * People.gs — who's who. Admins manage people and settings; everyone else is
 * a Member. Everyone can create projects and tasks.
 */

function readPeople_() {
  return readTable_(TABLES.PEOPLE).filter(function (p) {
    return p.email && !/^(no|false|n)$/i.test(p.active);
  }).map(function (p) { p.email = lc_(p.email); return p; });
}

function personByEmail_(email, people) {
  email = lc_(email);
  for (var i = 0; i < people.length; i++) if (people[i].email === email) return people[i];
  return null;
}

function currentUser_(people) {
  if (!CURRENT_SESSION_) throw new Error('SIGNIN: Please sign in.');
  var email = lc_(CURRENT_SESSION_.email);
  var p = personByEmail_(email, people || readPeople_());
  var role = p && p.role ? p.role : ROLES.MEMBER;
  return {
    email: email,
    name: p ? p.name : '',
    team: p ? p.team : '',
    role: role,
    known: !!(p && p.name),
    isAdmin: lc_(role) === lc_(ROLES.ADMIN),
    notify: !p || !/^no/i.test(p.notify),
    digest: !p || !/^no/i.test(p.digest)
  };
}

function nameOf_(email, people) {
  var p = personByEmail_(email, people);
  return p && p.name ? p.name : String(email || '').split('@')[0];
}

function firstName_(email, people) { return nameOf_(email, people).split(' ')[0]; }

function adminEmails_(people) {
  return people.filter(function (p) { return lc_(p.role) === lc_(ROLES.ADMIN); }).map(function (p) { return p.email; });
}

/** The public view of a person, as the page sees it. */
function personView_(p) {
  return { email: p.email, name: p.name || p.email.split('@')[0], team: p.team || '', role: p.role || ROLES.MEMBER };
}
