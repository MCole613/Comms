# Calvary Meetings

A scheduling app for groups, like Doodle, Calendly and G-Reminders in one. It runs in your own Google account and is separate from the Communications app: its own project, link, data file and sign-in list.

## What it does

Only the person who made a meeting and its host can see it. Guests never need an account.

- **Find a time for a group.** Pick a host (and any staff who have to be there). The app reads their Google Calendar free/busy times and shows what's open. Choose up to 12 times and add guests by name, email or mobile number. Each guest gets a private link and marks *Yes*, *If needed* or *No*. It works for people outside the church.
- **Book it.** You pick the time, or the app books the first one that works for everybody. Google Calendar sends everyone the invite.
- **Set time.** If you already know the time, the invite goes straight to one person or a group.
- **Booking links.** For people who ask to meet with you. Make one for each kind of meeting (a 15-minute call, an hour in the office). People see only your open times on a calendar, pick one, and say what it's about. Each link either books right away or waits for your approval.
- **Mobile numbers.** For each booking link or group poll, choose whether guests' mobile number is *Required*, *Optional* or not asked for. Guests tick a separate box to get texts, because US carriers expect that choice to be the guest's own. Anyone who doesn't tick it is reminded by email.
- **Reminders** go by text, email or both, from 1 week to 30 minutes before. The default is 24 hours before. They run every 10 minutes, so one can arrive up to 10 minutes late. If you move or delete the event in Google Calendar, reminders follow along.

**Other people's calendars.** Each person uses their own calendar. After signing in, the app shows them how to share it with the app's account, and admins can see who has done so under **Settings → Staff calendars**. The app reads calendars as the Google account that owns it. If it says it can't see someone's calendar, that person shares it with that account in Google Calendar (*Settings → Share with specific people → See only free/busy*). With *Make changes to events*, invites come from their own calendar. Otherwise they come from the app's account and the host is invited too.

## Text messages

Texts go out through the church's existing [Clearstream](https://clearstream.io) account and use its message credits. Until it's connected, everything goes by email.

1. In Clearstream, create an API key (the account owner can do this, or ask Clearstream support where it is).
2. In Apps Script, open ⚙ *Project Settings → Script properties* and add `CLEARSTREAM_API_KEY`. Keep it private: don't put it in the app's settings, an email or this repository.
3. Optional: add `CLEARSTREAM_FROM` to choose which of your numbers texts come from, and `CLEARSTREAM_HEADER` for the name each text starts with. Without them, Clearstream uses your account's defaults.
4. In the app, open **Settings → Text messages** and send yourself a test. Then test a number that has **never** texted with the church, because outside guests will be new to Clearstream.

Good to know:
- A text under 160 characters, including the header, uses 1 credit per person. Longer ones use 2. Reminders are kept short; the poll and booking texts carry a link, so they usually use 2.
- **STOP is church-wide.** A guest who replies STOP to a meeting text is opted out of the church's Clearstream texts, not just this app. To stop texts for one meeting only, they can untick the box on their meeting page.
- Clearstream limits how fast texts can be sent. If large groups see "Text not sent", ask their support to raise the limit for the texts endpoint.
- Only text people who agreed to it.

## Setup (about 15 minutes)

Use the Google account whose calendar and email the app should use.

1. Go to [script.google.com](https://script.google.com), choose **New project**, and name it *Calvary Meetings*. Don't paste this into the Communications app's project.
2. Copy in the 3 files from `dist/`:
   - **`Code.gs`**: replace everything in the editor's `Code.gs`.
   - **`Index.html`**: click **+ → HTML**, name it `Index`, and paste.
   - **`appsscript.json`**: in ⚙ *Project Settings*, turn on **Show "appsscript.json" manifest file in editor**, then replace its contents. This also turns on the Calendar service.
3. Save. Choose **`setup`** in the function dropdown, click **Run**, and approve the permissions. This creates the data file, makes you an admin, and turns on reminders.
4. Choose **Deploy → New deployment → Web app**. Set *Execute as* to **Me** and *Who has access* to **Anyone**. Guests need *Anyone* to open their links.
5. Open the app's link and sign in with your email. Under **Settings**, add anyone who should schedule meetings. Staff at your church's email domain can already sign in.

After a code change, run `npm run bundle`, paste the `dist/` files again, then **Deploy → Manage deployments → Edit → New version** to keep the same link.

## Installing it on phones and computers

The `install/` folder is a small page that opens the app full screen, so staff can add it with its own icon. There's no app store or developer fee.

1. Finish the setup above and copy the app's web address (it ends in `/exec`).
2. Open `install/index.html` and paste the address into `APP_URL`.
3. Put the whole `install/` folder on a web host that uses `https`. The church website works if you can upload plain files to it. Otherwise use a free static host such as Cloudflare Pages or Netlify. An address like `meet.calvaryirwin.com` is a small DNS change.
4. In the app, open **Settings**, paste that page's address into *Install page address*, and save. Guest links now use the shorter address too, and staff stay signed in.
5. Send staff the page's address:
   - **iPhone or iPad:** open it in Safari, tap *Share*, then *Add to Home Screen*.
   - **Android, Windows, Mac or Chromebook:** open it in Chrome or Edge and choose *Install*.

If you ever make a **new** deployment in Apps Script, its address changes and `APP_URL` has to be updated. Editing the existing deployment keeps the address.

## Development

```bash
npm test       # rebuilds dist/ and runs the tests against stand-ins for Google and Clearstream
npm run demo   # builds demo/index.html, the app running in the browser with sample data
```
