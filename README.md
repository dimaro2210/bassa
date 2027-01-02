# Bassa

The website of the Basic and Applied Sciences Student Association (BASSA),
Faculty of Basic and Applied Sciences, University of Africa, Toru-Orua.
Planned domain: `bassa.uat.com`.

The product specification is the blueprint PDF in this folder
(`8b84094a-b2fa-49b5-8169-e44fa9dcfd29.pdf`). Screen numbers in the code
(S1, S2 and so on) refer to section 2 of that document.

## Stack

| Part | Choice |
| --- | --- |
| Frontend | React 19, Vite, TypeScript (strict), Tailwind CSS 4, React Router, Lucide icons |
| Backend | Django 5.2, Django REST Framework, django-cors-headers |
| Database | SQLite for local development, PostgreSQL in production |
| Admin | Django admin at `/django-admin/` |

## Design

The look follows the University of Africa portal (`my.uat.edu.ng`): its
colours, layout, seal and campus photos. All tokens live in
`frontend/src/index.css`, in three layers:

1. **Primitive**: the raw UAT brand values (`--uat-green-500` and so on).
2. **Semantic**: what a colour is for. These switch automatically with the
   phone or computer's light or dark setting. There is no in-app theme switch.
3. **Component**: shadows, radius and gradients for specific components.

In `.tsx` files use only the semantic utilities below. Never write a raw hex
value or `rgba()`. Icon sizes come from `src/lib/icons.ts` (`ICON.sm` to
`ICON.xxl`).

| Utility | Light | Dark | Use |
| --- | --- | --- | --- |
| `bg-canvas` | `#f8fffd` | `#0e1613` | Page background |
| `bg-card` | `#ffffff` | `#17211d` | Cards, header, tab bar |
| `text-fg` | `#333333` (12.6:1) | `#e8ecea` (13.9:1) | Body text |
| `text-fg-muted` | `#666666` (5.7:1) | `#aeb9b4` (8.2:1) | Secondary text |
| `text-heading` | `#90261a` (8.5:1) | `#f4a093` (8.1:1) | Section titles |
| `text-link` | `#1a5490` (7.7:1) | `#8cbcea` (8.3:1) | Links, outline buttons |
| `text-success` | `#007a00` (5.6:1) | `#74d39d` (9.1:1) | Card headings, done states |
| `bg-brand-strong` | `#2e7d57` | same | Green surfaces with white text (5.0:1) |
| `bg-uat-red` | `#dc0d0d` | same | Scam warnings only (white text 5.1:1) |
| `.bg-footer`, `.btn-maroon` | `#901a24` to `#b92965` | same | Footer, primary buttons |

Contrast figures are against `bg-card`. The pure UAT green `#399067` gives
white text only 3.9:1, so it is used for decoration and large bold text, and
the slightly deeper `#2e7d57` carries small white text.

Accessibility rules the code follows: 44 px minimum touch targets, visible
focus rings, reduced motion (the slideshow does not auto-play and has a pause
button), reduced transparency (solid bars), increased contrast, safe areas on
notched phones, and a labelled Data Saver switch in the menu and footer.

Photos in `frontend/public/images` come from the UAT portal homepage and were
converted to WebP (about 370 KB in total) for slow mobile networks.

## Run it locally

You need Python 3.11+ and Node.js 20+.

Backend, in one terminal:

```bash
cd backend
python -m venv .venv
.venv\Scripts\activate        # on macOS or Linux: source .venv/bin/activate
pip install -r requirements.txt
python manage.py migrate
python manage.py seed          # loads SAMPLE faculty data
python manage.py seed_scams    # loads SAMPLE scam-awareness data
python manage.py seed_leaders   # loads SAMPLE student leadership history
python manage.py setup_roles    # creates the four admin groups, Student and Alumni
python manage.py seed_guides    # loads 4 SAMPLE portal guides
python manage.py seed_blog      # loads 5 SAMPLE blog posts
python manage.py createsuperuser
python manage.py runserver
```

Frontend, in a second terminal:

```bash
cd frontend
npm install
npm run dev
```

Open http://localhost:5173. Vite forwards `/api` and `/media` to Django on
port 8000. Edit content at http://127.0.0.1:8000/admin/.

## Checks

```bash
cd backend && python manage.py test faculty
cd frontend && npm run build && npx oxlint src
```

## Sample data

`python manage.py seed` loads placeholder departments, staff, announcements
and a constitution entry. **Every name, email and phone number is invented.**
`python manage.py seed_scams` loads **placeholder fee amounts, not real UAT
fees**. The schedule is marked "is sample", so the Scam Alert page shows a
warning until an administrator enters the Bursary's verified figures, fills in
"verified by" and unticks "is sample".
Replace them in the admin with approved data before launch. Staff photos are
only shown when "photo consent" is ticked (NDPA 2023).

## What is built

| Screen | Route | Status |
| --- | --- | --- |
| S1 Home | `/` | Done |
| S2 Start Here | `/start` | Done (progress saved on the device) |
| S3 About | `/about` | Done |
| S4 Departments | `/departments` | Done |
| S5 Department page | `/departments/:slug` | Done |
| S6 Constitution | `/constitution` | Done (upload the PDF in the admin) |
| S7 Staff directory | `/leadership/staff` | Done |
| S8 Staff profile | `/leadership/staff/:id` | Done |
| S9 Student leaders | `/leadership/students` | Done (Current and Past views) |
| S10 Office history | `/leadership/students/:office` | Done |
| S11 Leader profile | `/leadership/students/people/:id` | Done |
| S12 Portal guides | `/tutorials` | Done (search, topic filter, stale badge) |
| S13 Guide | `/tutorials/:slug` | Done (numbered steps, helpful vote, "No" sends a note to Student Voice) |
| D3 to D5 Guide editor, review, verification | `/django-admin/guides/guide/` | Done (editors write, moderators publish) |
| S14 Scam Alert | `/scams` | Done (fees, payment channels, red flags, report link) |
| S15 Student Voice | `/voice` | Done (anonymous by default, prefilled from other pages) |
| S16 Submission success | `/voice/submitted` | Done (tracking ID shown once, copy button) |
| S17 Check status | `/voice/status` | Done |
| D6, D7 Feedback queue | `/django-admin/feedback/feedbacksubmission/` | Done (moderators and super admins only) |
| S19 Blog | `/blog` | Done (category filter, 9 per page) |
| S20 Blog post | `/blog/:slug` | Done (related posts) |
| S21 Privacy notice | `/privacy` | Done (data map, removal request form) |
| D2, D4 Blog content list and review | `/django-admin/blog/blogpost/` | Done (same workflow as guides) |
| A1 Log in | `/login`, `/account` | Done (email and password; register, verify and reset come later) |
| D8 Tenure manager | `/django-admin/leadership/office/` | Done (super admins only, audited) |
| D11 Audit log | `/django-admin/audit/auditlog/` | Done (read-only, super admins only) |
| S18 Search | `/search?q=` | Guides, leaders, blog posts, departments, staff, announcements |

## API

Content changes happen in the admin.

| Endpoint | Returns |
| --- | --- |
| `GET /api/faculty/` | About page profile and history timeline |
| `GET /api/departments/` | Department cards with HOD and counts |
| `GET /api/departments/<slug>/` | One department with programmes and staff |
| `GET /api/staff/?q=&department=` | Staff search |
| `GET /api/staff/<id>/` | One staff profile |
| `GET /api/announcements/?limit=3` | Latest announcements (1 to 20) |
| `GET /api/constitution/` | Current constitution version |
| `GET /api/stats/` | Counts for the home stats band |
| `GET /api/search/?q=` | Grouped search results |
| `GET /api/scams/` | Current fee schedule, payment channels and red flags |
| `GET /api/leadership/current/` | Every active office with its current holder |
| `GET /api/leadership/past/` | Every closed tenure, newest first |
| `GET /api/leadership/offices/<slug>/` | One office and every holder |
| `GET /api/leadership/people/<id>/` | One leader and every office held |
| `GET /api/auth/me/` | Who is signed in; sets the CSRF cookie |
| `POST /api/auth/login/` | Email and password; 5 tries per minute per IP |
| `POST /api/auth/logout/` | Ends the session |
| `POST /api/feedback/` | Submit to Student Voice; 5 per hour per IP |
| `POST /api/feedback/status/` | Status by tracking ID; 10 per 10 minutes per IP |
| `GET /api/guides/?q=&category=` | Published guides |
| `GET /api/guides/<slug>/` | One guide with its steps |
| `POST /api/guides/<slug>/vote/` | "Was this helpful?"; once per browser session |
| `GET /api/blog/?category=&page=` | Published posts, 9 per page |
| `GET /api/blog/<slug>/` | One post and up to 3 related posts |
| `POST /api/privacy/requests/` | Data removal or correction request; 3 per hour per IP |

All endpoints are public and read-only except the auth, feedback, guide vote and privacy request endpoints. Every POST
needs the `X-CSRFToken` header (the frontend sends it automatically).

## Production settings

Set these environment variables on the server:

| Variable | Example |
| --- | --- |
| `DJANGO_SECRET_KEY` | a long random string (required) |
| `DJANGO_DEBUG` | `false` |
| `DJANGO_ALLOWED_HOSTS` | `bassa.uat.com,api.bassa.uat.com` |
| `CORS_ALLOWED_ORIGINS` | `https://bassa.uat.com` |
| `SITE_URL` | The site's full address, used for links in emails, for example `https://bassa.ng` |
| `BREVO_API_KEY` | Email through brevo.com. The one to use on a free Render plan, which blocks ordinary email. The sender is the first one confirmed there, or `DEFAULT_FROM_EMAIL` |
| `DB_POOL_SIZE` | Database connections each server process may share. 20 unless set |
| `EMAIL_HOST`, `EMAIL_HOST_USER`, `EMAIL_HOST_PASSWORD` | Ordinary email service, on hosts that allow it. Test it with `python manage.py check_email you@example.com` |
| `DATABASE_URL` | The PostgreSQL address from your host, ending `?sslmode=require`. Use the direct address, not the pooled one: migrations need it |
| `DB_ENGINE` | `postgres` (then also `DB_NAME`, `DB_USER`, `DB_PASSWORD`, `DB_HOST`, `DB_PORT`) |
| `VITE_API_URL` (frontend build) | `https://api.bassa.uat.com/api` |

For PostgreSQL, also run `pip install "psycopg[binary]"`.

## Code layout

```
backend/
  config/           Django settings and root URLs
  faculty/          models, services (queries), serializers, views, admin, tests
    management/commands/seed.py
frontend/
  src/lib/          API client, types, storage helpers
  src/components/   layout (header, tab bar, footer), home, ui
  src/pages/        one file per screen
```

Rule: views call `services.py`; only services query the database.

## Leadership rules

Office holders change only through the admin: open **Offices**, then click
**Change holder** or **End current tenure** (super admins only). The code in
`backend/leadership/services.py` enforces the blueprint rules:

- an office has at most one current holder (also a database constraint);
- a new tenure must start after the current one started, and after the last
  closed tenure ended;
- the current tenure closes the day before the new one starts;
- every change writes an audit log row, and the change and the log row succeed
  or fail together.

Past holders are never deleted. `python manage.py seed_leaders` builds four
sessions of **invented** holders through these same rules.

## Roles and login

Roles are Django groups: the four in [Admin accounts](#admin-accounts), plus
`Student` and `Alumni`. A Django superuser is the technical team. People log in
with their email. Passwords are hashed with Argon2. New API views that change
data must check a role from `accounts.roles` or `control.permissions`.

For local testing only, a test super admin may exist with its password in
`backend/dev-credentials.txt` (git-ignored). Never create it on a real server.

The `.claude/launch.json` dev servers use ports 8100 (Django) and 5180 (Vite)
so they do not clash with other projects. Run by hand, Django uses 8000 and
Vite forwards to it.

In production, also set `CSRF_TRUSTED_ORIGINS` (for example
`https://bassa.uat.com`) and `VITE_ADMIN_URL` (for example
`https://api.bassa.uat.com/admin/`). The login throttle uses Django's cache:
configure a shared cache (Redis or the database cache) when running more than
one server process.

## Student list and voting

- An Electoral Admin uploads the official student list as a CSV in **Control
  Center > Electoral**. Headings: `matric_number` and `full_name`, plus optional
  `email` and `department`. A file with any bad row saves nothing.
- **Nobody can vote until a list is uploaded.** Once there is one, only matching
  students can register. The matric number must match, and so must the email or,
  if the list has no email for that student, the name. Include emails: a name and
  matric number are easy for another student to find out.
- Bank transfer for nomination fees stays off until an Electoral Admin enters the
  Faculty account in the same panel.
- Sample elections are for testing. `bootstrap_production` loads them only when
  `BASSA_LOAD_SAMPLE_ELECTIONS=true`, and otherwise takes any old sample
  candidates off the ballot.

## Restarts and starter content

`bootstrap_production` runs on every start. It loads starter content only into an
empty database, so later changes to the lists in that file do not reach a live
site: edit executives and departments in the admin panel or the admin.

## Invented content

The site ships with real content only: departments, executives, past leaders and
the constitution. The `seed_*` commands still create invented rows for tests and
development. To clear them from a database:

```bash
python manage.py remove_sample_data            # list what would go
python manage.py remove_sample_data --confirm  # delete it
```

On a host without a shell, set `BASSA_REMOVE_SAMPLE_DATA=true` for one deploy.
Contact links and the About page text are edited in **Admin panel > Details**. An empty field is hidden on the site.

## Admin accounts

The admin panel is at `/admin`. It is a separate page with its own sign-in
(`frontend/admin.html`, `frontend/src/admin/`), not part of the main site.

To give it its own address, such as `admin.bassa.ng`, point that address at this
app and set `ADMIN_SITE_HOST=admin.bassa.ng`. Add it to `DJANGO_ALLOWED_HOSTS`
and `CSRF_TRUSTED_ORIGINS`, and build the frontend with `VITE_ADMIN_SITE_URL`
and `VITE_MAIN_SITE_URL` set to the two full addresses.

There are four admins. None of them can open Django admin (`/django-admin/`),
which is only for the technical team (a Django superuser).

| Admin | Looks after |
|---|---|
| Super admin | Everything: students, admins, site records, and the three areas below |
| Creative Admin | Feed, blog, announcements, guides, showcase |
| Alert Admin | Safety reports, Student Voice, scam warnings |
| Electoral Admin | Elections, candidates, payments, student list |

The technical team creates a Super admin. It asks for the name, email and password:

```bash
python manage.py create_super_admin
```

On a host without a shell, sign in at `/admin` as the superuser set by
`DJANGO_SUPERUSER_EMAIL` and `DJANGO_SUPERUSER_PASSWORD`, and create one there.

A Super admin invites the other three with **Admins > Invite admin**. The role is
added to the person's own account (`accounts/invitations.py`): they accept in the
app and give a 6-digit code sent to their email. No password is made or sent, and
nobody can reset the password of such an account for them. Each new device must
give a code before the admin page opens (`accounts/admin_codes.py`), so **email
must work on the host**. Only the technical team can create, change or remove a
Super admin, so make a second one as a backup.

A Super admin sees election results but never who voted for whom. Opening an
anonymous safety report is added to the activity list, which nobody can edit.

There are no demo accounts. `remove_demo_accounts --confirm` deletes the old
ones, and the production start-up does it too.

## Login limits

An account locks for 15 minutes after 10 failed logins, and can request 5 codes
an hour. These count per account, so faking an IP address does not help. The
per-IP limits can still be faked until `TRUSTED_PROXY_COUNT` is set to the number
of proxies in front of the app. Check what your host sends first: too low a
number makes all visitors share one limit. Set `REDIS_URL` in production,
otherwise each server process counts failed logins separately.

## Photos and caching

- `CLOUDINARY_URL` (`cloudinary://key:secret@name`) keeps uploads on Cloudinary.
  Without it, or the `AWS_` settings, they stay on the server's disk, which hosts
  such as Render wipe on every update. Election papers and safety evidence are
  stored closed and only open through `/media/`, which checks who is asking.
- `REDIS_URL` is the shared cache: login limits, live updates and ready-made
  answers. If Redis stops, each server process uses its own memory until it is back.
- `@remembered` (`config/cache.py`) keeps the answers of departments, staff,
  leaders, alumni and guides. Saving anything in those apps clears them. Changes
  made with `.update()` do not, so they show after at most five minutes.
- `python manage.py check_services` tests both. The production start-up runs it
  and writes the result in the log.

## Sign-up and membership

- Sign-up (`accounts/signup.py`): email, 6-digit code, name and password, then
  "Are you a BASSA member?". No account exists until the last step, so **email
  must work on the host**. Whether an address has an account is told only after
  the right code.
- Matric numbers look like `UAT26/03/04/0001`: year of entry, faculty, the
  department's code, the student's number (`accounts/matric.py`). Department codes
  are in Records > Departments.
- The right shape proves nothing. `Membership` is `VERIFIED_BASSA_MEMBER` at once
  only when the official student list has the number with the same confirmed
  email. Otherwise it is `PENDING_REVIEW` until a Super admin or Electoral admin
  decides in Electoral > Members. Refusing frees the number for its real owner.
- `is_member(user)` is the check to use. Membership gives no admin power.
- New tables: `accounts_membership`, `accounts_emailcode`, `accounts_notice`. The
  database also refuses two accounts with one email.

## Student Voice

- Tracking IDs look like `BASSA-7K3M-9QX2`. They are random (never
  sequential) and skip 0, O, 1 and I so they are easy to read aloud.
- Anonymous is the default. An anonymous submission stores no name, email or
  account, so it can only be found by its tracking ID.
- The status check returns only the status and the public response, never the
  message or contact details, and gives the same answer for unknown and
  mistyped IDs. It uses POST so tracking IDs never appear in URLs or logs.
- Response targets (hours) are in `FEEDBACK_TARGET_HOURS` in
  `backend/config/settings.py`: complaint 72, suggestion 120, idea 168,
  other 120. **These are placeholders** (Open Decision #8). If you change them,
  also change the `days` values in `frontend/src/lib/feedback.ts`.
- Alert Admins handle submissions in the admin panel. They cannot mark a
  submission Responded without a public response. Every status change is
  audited (status only, never the message).
- Run `python manage.py notify_overdue_feedback` once a day (cron or the host's
  scheduler). It emails Alert Admins and Super admins about overdue submissions,
  once each. In development the email prints to the console; set
  `EMAIL_BACKEND` and the provider settings in production.

## Portal guides

- **Writing:** editors (staff users in the `Editor` group) add a guide and its
  steps in the admin, then choose the action **Submit for review**.
- **Publishing:** moderators use **Publish**, **Request changes** or
  **Archive**. The status is never edited by hand; every move goes through
  `guides.services.transition`, which checks the role and writes the audit log.
- **Publish gate (blueprint 6.5):** a guide needs an owner, at least one step,
  alt text on every screenshot, and a verification in the last 30 days.
- **Verification:** the owner or a moderator walks through the guide on the
  live portal, then uses **Mark verified today**. The guide list in the admin
  puts the oldest verification first.
- **Staleness:** after 90 days students see "Needs re-check"; after 180 days
  the guide drops out of site search until verified again. Run
  `python manage.py notify_stale_guides` once a day to email owners (once per
  stale period).
- **Screenshots:** compress them first (under 200 KB) and always write alt text.
- `python manage.py seed_guides` loads four **sample** guides with general
  steps that have not been checked against the live portal. They show a
  warning until an editor checks them, adds screenshots and unticks
  "is sample". One is dated 100 days old on purpose to show the stale badge.

## Blog

Posts use the same draft, review and publish workflow as guides (shared code
in `backend/content/workflow.py`). The body is plain text: leave a blank line
between paragraphs. No HTML is stored or shown, so a post cannot break the page
or inject scripts. Posts without a cover image show a UAT campus photo.
`python manage.py seed_blog` loads five **sample** posts labelled "Sample".

## Privacy

- `/privacy` explains, in plain words, every kind of personal data Bassa keeps.
  Retention periods marked **"To be confirmed"** are Open Decision #7: update
  `DATA_MAP` in `frontend/src/pages/Privacy.tsx` and the `LAST_UPDATED` date
  when they are agreed.
- The removal form creates a request (reference like `BASSA-P-YK63H2`) that
  only super admins can see, under **Privacy requests** in the admin. Super
  admins get an email that names the reference only. Mark the request Done or
  Declined with a note, then reply to the person by email. Every status change
  is audited.

## Daily jobs

Schedule these once a day on the server (cron or the host's scheduler):

```bash
python manage.py notify_overdue_feedback
python manage.py notify_stale_guides
```

## Email

Every email has its own design in `backend/mailer/templates/mailer/`. See them all
without sending anything: `python manage.py preview_emails emails.html`.

Run `python manage.py send_scheduled_emails` once a day, early in the morning, with
the host's timer. It sends late-reply, guide, approval and candidate reminders, the
weekly report on Mondays, and the semester report after the end date set in
**Admin panel > Records > Semesters**. Running it twice sends nothing twice.
