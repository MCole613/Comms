/**
 * People.gs — who's who. Admins manage people and settings; everyone listed can schedule.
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
  var role = p ? p.role : ROLES.STAFF;
  return {
    email: email,
    name: p ? p.name : '',
    role: role,
    known: !!(p && p.name),
    isAdmin: lc_(role) === lc_(ROLES.ADMIN)
  };
}

function nameOf_(email, people) {
  var p = personByEmail_(email, people);
  return p && p.name ? p.name : String(email || '');
}
