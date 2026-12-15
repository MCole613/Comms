# Calvary Staff Tasks

One place for all of Calvary's projects and to-dos, across every ministry and department (pastoral, operations, facilities, finance, kids, students, worship, groups, care, communications and the rest), so everyone is on the same page and deadlines don't slip. It takes the parts of Monday, Todoist and Google Tasks that work well and leaves out what this team doesn't need.

It runs as a web app in the church's Google account, like the Communications App. It's free, files live in Google Drive, and emails go out through Gmail.

**Try it first:** `npm run demo` builds `demo/index.html`, the real app running in your browser with sample staff and projects. Nothing is saved or emailed.

## What it does

| | |
|---|---|
| **Projects** | An event, a sermon series, a building project. Each has an owner, members, a due date, a status (Active, On hold, Done, Archived), a color and a progress bar. Set a project to *Everyone* (all staff can see it) or *Members only*. |
| **Tasks and subtasks** | Assign tasks to one or more people. Give them a due date, a priority (Urgent, High, Normal, Low) and a status (To do, In progress, Waiting, Done), plus notes. Subtasks have their own person and due date and show up in that person's list. Completing a task also completes its open subtasks. |
| **Templates** | Save the checklist for anything you run again, like Easter, VBS, Christmas Eve or onboarding a new staff member. To use one, pick it under **New project** (or open it and choose **Use this template**) and give the new due date. Every task and subtask is copied, and every date moves by the same number of days. You can keep who each task was assigned to, and each person gets one email listing their tasks. To make a template, tick *This is a template* on a project, or open a finished project and choose **Copy → Save it as a template**. A template's tasks never show in lists, emails, calendars or the Overview. |
| **Personal to-dos** | A task with no project is private to the person who made it and the people it's assigned to. |
| **Repeating tasks** | Daily, weekdays, weekly, every 2 weeks, monthly or yearly. When you check one off, it moves to its next date and its subtasks reopen, so its comments and files stay together. |
| **Quick add** | Type `Order lilies fri p1 @kara #easter` and the app sets the date, priority, person and project. A preview shows what it understood before you press Enter. |
| **List and Board** | A project's list can be grouped by status, due date or person. On the board, drag cards between To do, In progress, Waiting and Done. |
| **Google Drive** | Each project gets its own Drive folder, shared with the people who can see the project. On any task or project you can upload files, attach a Drive file or any link, or create a new Google Doc, Sheet or Slides file right in the folder. |
| **Comments** | Discuss a task where the work is. Type `@` to mention someone, and they get an email. |
| **My tasks** | Everything assigned to you across every project, grouped as Overdue, Today, Tomorrow, Next 7 days, Later and No date. *I assigned* lists what you handed off to others, so you can follow up. |
| **Home** | Your overdue, today and this-week counts. *Needs attention now* lists your overdue tasks and those due today or tomorrow. *Waiting on others* lists tasks you handed off. Each active project shows its progress, and recent activity is listed. |
| **Teams** | Every person and project can belong to a team (set the list under Admin → Settings). Filter projects and the Team page by team, so each ministry sees its own work and leadership sees all of it. |
| **Team** | Each person's overdue, due today, due in the next 7 days, and total open tasks, with a workload bar. You can see who needs a hand, plus project tasks nobody has been assigned. |
| **Overview** | One page for leadership. It shows active projects, projects at risk, open and overdue tasks, work finished in the last 7 days, and tasks nobody is assigned to. A project is *at risk* when it's past due, has overdue tasks, or is due within 2 weeks and under 75% done, and each one shows why. A table breaks the work down by team. The page also lists project deadlines in the next 30 days, the longest-overdue tasks, and a chart of tasks finished per week for the last 8 weeks. Everyone can open it, but it only counts what that person is allowed to see. |
| **Google Calendar** | Every open task with a due date goes on the calendars of the people assigned to it, as an all-day event. Changing the task's date, people or name updates the event, and the event goes away when the task is done or deleted. Turn this on or off under Admin → Settings. |
| **Calendar** | A month view of your tasks, everyone's tasks or one person's, with project deadlines flagged. Click a day to add a task due that day. |
| **Emails** | When someone assigns you a task. When someone comments on your task or @mentions you. When someone finishes a task you created. When you're added to a project. And a **daily email** each weekday morning with your overdue tasks and what's due today and tomorrow (Friday's includes Monday). It isn't sent when nothing is due. Each person can turn emails off under **My settings**. |
| **Search** | Search all tasks and projects from the top bar. |

Keyboard: **Q** or **N** adds a task, **/** searches, **Esc** closes a panel.

### Quick add cheat sheet

| Type | Gets |
|---|---|
| `today`, `tomorrow`, `fri`, `next tue`, `next week`, `in 3 days`, `dec 20`, `12/20` | due date (`on`, `by` or `due` in front is fine) |
| `p1` `p2` `p3` `p4` (or `!!!` `!!` `!`) | Urgent, High, Normal, Low |
| `@kara`, `@dan.jones` | assign by first name, full name or email name (more than one is fine) |
| `#easter` | put it in the project whose name starts with that |
| `daily`, `every weekday`, `weekly`, `every 2 weeks`, `monthly`, `yearly`, `every monday` | repeat |

### Who can see and change what

- Everyone signed in can create projects and tasks, and work on anything they can see: edit, comment, add files, check off.
- *Members only* projects are visible to their owner, members and admins. Anyone assigned a task in one still sees that task.
- Project details can be changed by the owner, members and admins. Only the owner or an admin can change the owner or who can see it.
- A task can be deleted by whoever created it, the project owner or an admin. Everyone else marks it done.
- Admins manage people and settings.

## Setup (about 15 minutes)

Use the Google account that should own the system, send its emails and hold its Drive folders (for example a staff@ or admin@ account). Everyone else signs in with an emailed code, with or without a Google account.

1. Go to [script.google.com](https://script.google.com), choose **New project**, and name it *Staff Tasks*.
2. Copy in the **3 files from the `dist/` folder**:
   - **`Code.gs`**: replace everything in the editor's existing `Code.gs` with this file.
   - **`Index.html`**: click **+ → HTML**, name it `Index`, and paste in this file.
   - **`appsscript.json`**: open ⚙ *Project Settings*, turn on **Show "appsscript.json" manifest file in editor**, then open `appsscript.json` in the editor and replace its contents with this file.

   Click 💾 **Save**.
3. Choose **`setup`** in the function dropdown, click **Run**, and approve the permissions. Setup does five things:
   - It creates the locked data file.
   - It creates the *Project Files* folder in your Drive.
   - It creates a *Tasks* calendar for task due dates.
   - It makes you an admin and lets anyone at your email's domain (for example calvaryirwin.com) sign in.
   - It schedules the daily email for 7 am.
4. Choose **Deploy → New deployment → Web app**. Set *Execute as* to **Me** and *Who has access* to **Anyone**, then share the link. *Anyone* only means people can reach the sign-in page; the app's own sign-in decides who gets in.
5. Open **Admin** in the app and add your staff: name, email, team and role. Check *Settings* too (teams, brand colors, the daily email).

Bookmark the link, or add it to phones' home screens (Share → Add to Home Screen) so it opens like an app.

**Updating:** after changing anything in `src/`, run `npm run bundle`, paste the new `dist/` files into Apps Script, and choose **Deploy → Manage deployments → Edit → New version** (the link stays the same). If you change *Daily email hour*, run `setup` again.

## Settings (Admin → Settings)

- Brand name, accent and sidebar colors, fonts, email footer.
- **Teams**: used to group people and projects.
- **Drive folder**: where project folders go. Setup creates one; you can point it at a Shared Drive folder instead.
- **Self sign-up domains**: anyone with an email at these domains can sign in and is added to People. Everyone else must be added by an admin. Setting someone to *Active: No* removes their access right away.
- **Daily email**: on or off, the hour it goes out, and whether to skip weekends.
- **Google Calendar sync**: on or off. The *Tasks* calendar belongs to the account that runs the app. It holds every task, including private ones, so don't share it: each person already sees their own tasks on their own calendar. Turning it back on adds the open tasks. If events ever drift, run **`resyncCalendar`** from the Apps Script editor to rebuild them.

## Good to know

- All data is in one Google Sheet (*Staff Tasks — Data*), linked from Admin. It's locked so only the app edits it, but you can open it for backups or exports.
- Files over 10 MB: put them in the project's Drive folder directly, then use *Attach Drive file or link*.
- Removing a file from a task only removes it from the app. The file stays in Drive.
- Calendar events are added as invitations without an email. In Google Workspace they show on people's calendars straight away. With a personal Gmail account, a person may need to accept the first one.
- Apps Script web apps take about a second per action. That's fine for a staff of 10–30, and the app keeps the current page on screen while it refreshes.

## Development

```bash
npm test          # rebuilds dist/, then runs the tests (quick add, permissions, repeats, files, emails, templates, calendar, overview, sign-in)
npm run demo      # builds demo/index.html: the real app with sample data, in your browser
npm run preview   # screenshots of every page (desktop and phone) → ./preview/*.png
```

The code is in `src/`:

| File | What's in it |
|---|---|
| `Config.gs` | Tables, fixed lists, default settings |
| `QuickAdd.gs` | The quick-add parser. The page uses the same function, so its preview matches what gets saved |
| `Work.gs` | Projects, tasks, subtasks, comments, who can see what |
| `Templates.gs` | Copying projects and templates, with dates shifted |
| `Calendar.gs` | Google Calendar sync |
| `Overview.gs` | The leadership overview |
| `Files.gs` | Google Drive |
| `Notify.gs` | Emails and the daily email |
| `Auth.gs` | Email sign-in codes |
| `App.html`, `Styles.html`, `Index.html` | The page |
