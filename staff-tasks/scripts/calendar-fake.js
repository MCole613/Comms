/* Shared by the tests (Node) and the demo (browser), so plain ES5. */
// A pretend Google Calendar: calendars by id, each holding all-day events with guests.
function makeCalendarApp() {
  var calendars = {};
  var n = 0;
  function isoOf(d) { return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); }
  function makeCal(name) {
    var id = 'cal' + (++n) + '@group.calendar.google.com';
    var events = {};
    var cal = {
      id: id, name: name, events: events,
      getId: function () { return id; },
      getName: function () { return name; },
      createAllDayEvent: function (title, date, opts) {
        opts = opts || {};
        var ev = { id: 'ev' + (++n), title: title, day: isoOf(date), description: opts.description || '',
          guests: String(opts.guests || '').split(',').map(function (s) { return s.trim(); }).filter(String), sendInvites: !!opts.sendInvites };
        var api = {
          _ev: ev,
          getId: function () { return ev.id; },
          getTitle: function () { return ev.title; }, setTitle: function (t) { ev.title = t; },
          getDescription: function () { return ev.description; }, setDescription: function (t) { ev.description = t; },
          getAllDayStartDate: function () { var p = ev.day.split('-'); return new Date(+p[0], +p[1] - 1, +p[2]); },
          setAllDayDate: function (d) { ev.day = isoOf(d); },
          getGuestList: function () { return ev.guests.map(function (e) { return { getEmail: function () { return e; } }; }); },
          addGuest: function (e) { if (ev.guests.indexOf(e) < 0) ev.guests.push(e); },
          removeGuest: function (e) { ev.guests = ev.guests.filter(function (x) { return x !== e; }); },
          deleteEvent: function () { delete events[ev.id]; }
        };
        events[ev.id] = api;
        return api;
      },
      getEventById: function (eid) { return events[eid] || null; }
    };
    calendars[id] = cal;
    return cal;
  }
  return {
    calendars: calendars,
    api: {
      createCalendar: function (name) { return makeCal(name); },
      getCalendarById: function (id) { return calendars[id] || null; },
      Color: { TURQUOISE: 'TURQUOISE' }
    }
  };
}

if (typeof module !== 'undefined') module.exports = { makeCalendarApp: makeCalendarApp };
