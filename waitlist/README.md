# Tended landing page and waitlist

`index.html` is the whole landing page: one file, no build step. Sign-ups go into a Google Sheet through `waitlist.gs`, so it costs nothing to run.

## Connect the waitlist (about 10 minutes)

1. Create a new Google Sheet named **Tended Waitlist**.
2. In the sheet, open **Extensions → Apps Script**. Delete the starter code and paste in all of `waitlist.gs`.
   - Optional: put your email address in `NOTIFY_EMAIL` to get an email for each sign-up.
3. Click **Deploy → New deployment**. Choose the type **Web app**, then set:
   - **Execute as:** Me
   - **Who has access:** Anyone
4. Click **Deploy**, approve the permissions, and copy the **Web app URL** (it ends in `/exec`).
5. In `index.html`, find `const WAITLIST_URL = '';` and paste the URL between the quotes.
6. Test it: open the page, join with your own email, and check that a row appears in the **Waitlist** tab.

If you change `waitlist.gs` later, use **Deploy → Manage deployments → Edit → New version** so the URL stays the same.

## Put the page online

Any static host works. The quickest free options:

- **Netlify Drop:** drag the `waitlist` folder onto app.netlify.com/drop.
- **Cloudflare Pages** or **GitHub Pages:** point it at this folder.

Then connect your domain (for example `tended.church` or `gettended.com`, if available).

## What the waitlist does

- Saves name, email, church, role, attendance, the person's biggest time drain, and the site they came from, with a timestamp.
- Skips duplicate emails and bot sign-ups (a hidden honeypot field).
- Strips leading `=`, `+`, `-` and `@` so nobody can inject a spreadsheet formula.
