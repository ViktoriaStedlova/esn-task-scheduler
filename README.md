# ESN Task Scheduler

A mobile-friendly web app for assigning and viewing volunteer task shifts at ESN events
(CEP, National Assembly, ESN Adventure Train, etc). Organizers create and assign tasks;
every member of an event can see the full shared schedule and their own personal task list.

Built with Next.js (App Router, TypeScript), Tailwind CSS, and Supabase (Postgres, Auth,
Realtime), deployed on Vercel.

## 1. Create the Supabase project

1. Go to [supabase.com](https://supabase.com) and create a new project (free tier is fine
   for ~50 people per event).
2. Wait for provisioning, then open **Project Settings → API** and note down:
   - **Project URL**
   - **anon public** key
   - **service_role** key (keep this secret — server-only)
3. Open the **SQL Editor** in the Supabase dashboard, paste the entire contents of
   [`supabase/schema.sql`](./supabase/schema.sql), and run it. This creates all tables,
   Row Level Security policies, helper functions, and enables Realtime on `tasks` and
   `event_memberships`.
4. Go to **Authentication → Sign In / Providers** and turn **off** "Confirm email" — sign-up
   creates a usable session immediately, with no email round-trip. This is safe for this app
   because access is already gated by each event's access code.
5. Email/password is enabled by default (**Authentication → Sign In / Providers → Email**).
   Sending an actual "invite by email" (Manage → Members) still needs email delivery to
   work, so set up custom SMTP if you plan to use that feature — see the note below.

### Optional: custom SMTP (only needed for email invites)

Supabase's built-in email sender has a very low rate limit (a handful of emails/hour) and
free tier "Confirm email" is now off, so day-to-day login/signup doesn't need it at all.
The only remaining feature that sends email is **Manage → Members → Invite by email**. If
you want that to work reliably, add custom SMTP under **Authentication → Emails → SMTP
Settings** — the easiest zero-cost option is your own Gmail account with an
[App Password](https://myaccount.google.com/apppasswords) (requires 2-Step Verification):

- Host: `smtp.gmail.com`, Port: `587`
- Username: your Gmail address
- Password: the generated App Password
- Sender email: the same Gmail address

Gmail's ~500 emails/day limit is far more than this app needs.

## 2. Configure environment variables

Copy the example file and fill in the three values from step 1:

```bash
cp .env.local.example .env.local
```

```
NEXT_PUBLIC_SUPABASE_URL=...
NEXT_PUBLIC_SUPABASE_ANON_KEY=...
SUPABASE_SERVICE_ROLE_KEY=...
```

## 3. Run locally

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000). Sign up with email + password — enter
an access code at sign-up to join an existing event as a volunteer, or leave it blank and
click "Create a new event" to become that event's organizer.

## 4. Deploy to Vercel

1. Push this repo to GitHub (already done if you're reading this from the repo).
2. Go to [vercel.com/new](https://vercel.com/new) and import the GitHub repository.
3. In the import screen, add the same three environment variables from `.env.local`
   (`NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`).
4. Deploy. Vercel's free tier is sufficient for this app's scale.

## 5. Backing up data (no automatic backups on the free tier)

Supabase's free tier does not include automatic daily backups (that requires the $25/mo Pro
plan). Two things mitigate this at this app's scale (~50 people/event):

- **Soft delete**: tasks are never hard-deleted from the database. Deleting a task in the
  UI just sets `deleted_at`, and organizers can restore it from **Manage → Trash**.
- **Manual export**: before and after each event, export a copy of the database. Easiest
  way, using the Supabase CLI:

  ```bash
  npm install -g supabase
  supabase login
  supabase link --project-ref your-project-ref
  supabase db dump --data-only -f backup-$(date +%Y-%m-%d).sql
  ```

  Or from the dashboard: **Project Settings → Database → Backups** has a manual "Download
  backup" option for the current schema+data snapshot on any plan. Keep these files
  somewhere safe (not committed to git).

## Known limitations (v1)

- If an organizer deletes a task that's currently assigned to someone, that volunteer's
  open tab won't instantly remove it via Realtime (Postgres Realtime only pushes a change
  to clients who are still allowed to read the *new* row state, and a soft-deleted row is
  no longer visible to volunteers under Row Level Security). It disappears on their next
  page load/navigation. Every other kind of live update — new tasks, reassignment, time/
  location edits, restoring a deleted task — propagates instantly to everyone.
- No self-signup on open shifts, shift swapping, or push notifications yet — planned for a
  later version (see the project brief for the full v3 list).

## Data model

- `events` — one row per event, joined via a short `access_code`.
- `profiles` — one row per person: a real signed-up account, or an organizer-created
  "placeholder" (`is_placeholder`) with just a name, usable before that volunteer
  registers. `nickname` overrides `full_name` everywhere in the UI when set.
- `event_memberships` — links a profile to an event with a role (`organizer` or
  `volunteer`).
- `tasks` — a shift: title, description, location, start/end time, optional category,
  soft-deletable via `deleted_at`.
- `task_assignees` — join table; a task can have zero, one, or several assignees.

Row Level Security enforces: any event member can read that event's non-deleted tasks;
only organizers can create, edit, (soft-)delete, or restore tasks, or manage membership.
