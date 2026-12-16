# SlotWindow

SlotWindow is an appointment scheduler for independent professionals. The scaffold includes a Next.js demo that connects the host calendar, availability settings, and guest booking page using data saved in the current browser.

## Run locally

Requires Node.js 20.9 or later.

```sh
npm ci
npm run dev
```

Open [localhost:3000](http://localhost:3000). Use sample data and test addresses in the demo.

| Route | Demo workflow |
| --- | --- |
| `/` | Navigate the weekly calendar or agenda, open an appointment, and cancel a future booking. Open appointment details to see email previews after a booking or cancellation. |
| `/availability` | Add and remove weekly windows and one-off blocks in the host time zone. |
| `/settings` | Update the host profile and appointment details, and publish or unpublish the booking page. |
| `/book/avery` | Select an available time in the browser time zone or a chosen zone, then book with a name and email. Return to the calendar in the same browser to see it. |

The demo uses a sample host and browser storage. The booking URL shares the route, and each browser has its own demo data. The confirmation and cancellation messages appear as previews in appointment details. Clear this site's storage to reset the demo.

## Project structure

- `app/` and `components/` contain the App Router routes and their UI.
- `lib/scheduling.ts` calculates slots with an IANA time zone, UTC instants, half-open intervals, and a rolling 60-day window. The demo uses appointment-duration steps from the start of each weekly window. During a fall-back, an ambiguous local start uses its earlier occurrence.
- `lib/demo-store.ts` owns browser storage, reservation and cancellation transitions, and email previews.
- `supabase/migrations/` contains the initial Postgres schema for hosts, availability, appointments, and the email outbox. It includes owner-only selection policies, a booking request uniqueness constraint, and an exclusion constraint for overlapping confirmed appointments.

## Live integration work

1. Wire Supabase email sign-in and authenticated dashboard reads to the migration. Use privileged server-side transaction functions for writes and check the current host in each authenticated operation.
2. Add public reads for published booking details and computed slots, plus a validated and rate-limited booking endpoint. Inside the booking transaction, lock the host row, recover by request ID, recheck availability, and write both the booking and its email jobs. Use the same host lock for availability, publishing, and cancellation updates.
3. Add the scheduled outbox worker and configure a verified sender. Claim due jobs with a lease, retry temporary errors using the outbox ID as the Resend idempotency key, and route uncertain sends outside the provider's deduplication window to support review.
4. Run the PRD's authorization, concurrency, email and end-to-end checks in staging before deploying.

[Next.js App Router](https://nextjs.org/docs/app) · [Supabase Auth for Next.js](https://supabase.com/docs/guides/auth/server-side/nextjs) · [FullCalendar TimeGrid](https://fullcalendar.io/docs/timegrid-view) · [Resend idempotency keys](https://resend.com/docs/dashboard/emails/idempotency-keys)

## Checks

```sh
npm run typecheck
npm test
npm run build
```
