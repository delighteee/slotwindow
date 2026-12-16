# SlotWindow — Product Requirements Document

**One-line description** — SlotWindow gives independent professionals a booking link where clients can choose an available time and receive an email confirmation.

**Status** — Draft for v1. SlotWindow is a working name.

## Problem statement

Freelancers and independent business professionals often arrange client appointments over email or messaging. Each booking can require several exchanges to agree on a time, resolve time-zone differences, and confirm the details. As schedules change, an offered time can become stale or get booked twice. SlotWindow gives hosts one place to manage bookable hours and gives clients a way to reserve an available time on their own.

## Target users

- **Primary users** — Business professionals and freelancers aged 25–50 who manage their own schedules. Typical users include consultants, coaches, designers, and other independent service providers who take one-to-one client appointments.
- **Secondary users** — Clients and prospects who receive a booking link. They need to see available times in a time zone they recognize and complete a booking on desktop or mobile without creating an account.

## V1 scope and assumptions

V1 is a responsive web app for one host per account, one public booking link, and one active appointment type with a configurable duration. Hosts manage availability in SlotWindow and manually block commitments from other calendars. The host provides meeting instructions such as a call link or address. V1 assumes a 60-day booking window that starts at the current time.

**Primary flow** — The host signs in, sets availability and appointment details, then shares a link. A client chooses a time, enters their name and email, and books. Both parties are notified by email, and the booking appears in the host’s calendar.

## Core features and user stories

### 1. Host setup and shareable booking page

**User story** — As a host, I want to publish a booking link with the meeting duration and instructions so clients can schedule with me directly.

- A host can sign in, set their display name and time zone, and configure one appointment title, duration, and set of meeting instructions.
- A host can publish a unique booking link after configuring appointment details and at least one weekly availability window. They can copy or unpublish the link from the dashboard. Unpublishing stops new bookings and preserves existing appointments.
- The public page displays the host name, appointment title, duration, and available times. Meeting instructions are included after booking.

### 2. Availability management

**User story** — As a host, I want to set regular working hours and block specific times so clients can book only when I’m free.

- The host can set weekly hours in their own time zone, including multiple windows on the same day, and can add one-off blocks for part or all of a day.
- Available slots must fit the full appointment duration inside a working window, start in the future within the 60-day booking window, and avoid blocked times and confirmed appointments.
- Updates change future booking options. Existing appointments keep their original times and remain visible to the host.

### 3. Client booking

**User story** — As a client, I want to choose a time in my own time zone and book without an account so I can reserve an appointment in one visit.

- The booking page defaults to the browser’s time zone, labels it clearly, and lets the client switch zones without changing the underlying appointment times.
- The client selects a slot, reviews the time, and submits a name and email address. A successful booking immediately shows the appointment details on screen.
- The server rechecks availability when the client submits. If the slot was taken or removed, the client keeps their form entries and can choose a fresh slot. Retrying the same submission returns its existing booking.

### 4. Host calendar and cancellation

**User story** — As a host, I want to see my upcoming appointments and cancel one when plans change so I can keep my schedule accurate.

- The signed-in host can navigate a weekly calendar in their own time zone and switch to an agenda view on smaller screens. Selecting an appointment shows the client name, email, time, and status.
- The host can cancel a future appointment after confirming the action. The time becomes bookable again if it still meets the availability rules, and the cancellation queues an email to the client. Cancelled bookings remain in appointment history.

### 5. Email confirmations

**User story** — As a client or host, I want the appointment details by email so I can refer back to them later.

- A successful booking queues a confirmation for the client and a notification for the host. Each includes the appointment title, date, time, time zone, and meeting instructions.
- Email failures leave the booking intact. The system retries temporary failures and records the outcome for support. Duplicate processing is suppressed for each booking event and recipient.

## Explicitly out of scope

- Google Calendar, Outlook, and Apple Calendar sync or importing external events.
- Client accounts, client self-service cancellation, and rescheduling. In v1, the host cancels and the client can book a new slot.
- Team scheduling, shared resources, group appointments, and multiple appointment types.
- Payments, automated reminders, SMS, and automatic video meeting creation.
- Native mobile apps and recurring appointments.

## Recommended tech stack

| Layer | Choice | Why it fits v1 |
| --- | --- | --- |
| Web app and server | Next.js App Router with TypeScript | One codebase for the booking page, host dashboard, and server-side form handling. [Next.js App Router](https://nextjs.org/docs/app) |
| Auth and data | Supabase Auth with email sign-in, plus Supabase Postgres | Managed host authentication and a relational database for bookings and availability. Row-level security scopes host data to its owner, and a Postgres exclusion constraint prevents overlapping confirmed appointments for one host. [Supabase Auth](https://supabase.com/docs/guides/auth) · [Row-level security](https://supabase.com/docs/guides/database/postgres/row-level-security) · [Postgres range constraints](https://www.postgresql.org/docs/current/rangetypes.html#RANGETYPES-CONSTRAINT) |
| Calendar UI | FullCalendar with React | Provides the weekly time grid and list view. The booking server owns slot calculation and reservation rules. [FullCalendar TimeGrid](https://fullcalendar.io/docs/timegrid-view) · [FullCalendar List View](https://fullcalendar.io/docs/list-view) |
| Transactional email | Resend with a Postgres outbox processed on a schedule via Supabase Cron | A database transaction records the booking and its pending emails together. A scheduled worker retries temporary errors using stable, per-message idempotency keys within Resend’s 24-hour window. [Supabase Cron](https://supabase.com/docs/guides/cron) · [Resend idempotency keys](https://resend.com/docs/dashboard/emails/idempotency-keys) |
| Hosting | Vercel for Next.js, Supabase for the database and scheduled jobs | Managed deployment with preview environments for testing and a separate production configuration. [Next.js on Vercel](https://vercel.com/docs/frameworks/full-stack/nextjs) |

### Implementation requirements

- Store appointment start and end as UTC instants. Store recurring hours as local wall-clock times with the host’s IANA time-zone identifier. Generate slots using the rules for each date and skip nonexistent local times during daylight-saving transitions.
- Use half-open appointment intervals so adjacent bookings are allowed. Serialize booking and availability mutations for a host, recheck the slot inside the booking transaction, and enforce the overlap rule in Postgres. Keep a booking idempotency key so repeat submissions can recover the original result.
- Limit the public booking endpoints to published profile details and available slots. Validate and rate-limit public submissions. Keep contact details out of analytics and restrict dashboard and calendar data to the owning host.
- Record email status separately from booking status. Surface terminal failures to support and flag uncertain sends after the provider’s deduplication window for review.

## Definition of done

- [ ] A new host can sign in, set availability, publish a link, and see a guest booking in their weekly calendar and agenda.
- [ ] A guest can book on desktop and mobile using only a name and email. The booking flow works with a keyboard, and validation errors are announced to assistive technology.
- [ ] Availability tests cover blocked time, adjacent bookings, one slot in two zones, and a daylight-saving transition. When two clients compete for an overlapping time, only one reservation is confirmed.
- [ ] A repeated submission returns the same booking. A stale slot produces a clear recovery path. An availability edit preserves existing bookings, and host cancellation frees eligible time and queues the client notice.
- [ ] Starting a booking sends both confirmation emails from a verified domain in a staging smoke test. Simulated provider failures preserve the booking, retry without duplicates, and expose terminal failures for support.
- [ ] Access tests verify that one host cannot read or change another host’s appointments and that anonymous visitors cannot retrieve client contact details.
- [ ] The five feature sections pass their acceptance checks in staging. Production migrations, environment settings, and logs for booking and email failures are in place, and a production test booking completes end to end.

## Pilot success measures

Use the first pilot to establish baselines for the share of hosts who publish a link and receive a booking within seven days, the share of clients who complete booking after selecting a slot, and the share of confirmation emails accepted by the email provider within five minutes. Track confirmed overlaps as a release-blocking defect with a target of zero.
