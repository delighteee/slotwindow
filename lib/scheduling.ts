import { Temporal } from "@js-temporal/polyfill";

export type Interval = { start: string; end: string };
export type WeeklyWindow = { id: string; day: number; start: string; end: string };
export type Booking = Interval & {
  id: string; requestId: string; name: string; email: string; timeZone: string;
  title: string; instructions: string; status: "confirmed" | "cancelled";
};
export type Schedule = {
  timeZone: string; duration: number; windows: WeeklyWindow[];
  blocks: Interval[]; bookings: Booking[];
};

export function toInstant(date: Temporal.PlainDate, time: string, zone: string) {
  const local = date.toPlainDateTime(Temporal.PlainTime.from(time));
  const zoned = local.toZonedDateTime(zone, { disambiguation: "earlier" });
  return zoned.toPlainDateTime().equals(local) ? zoned.toInstant() : null;
}

export function localInterval(day: string, start: string, endDay: string, end: string, zone: string): Interval | null {
  const from = toInstant(Temporal.PlainDate.from(day), start, zone);
  const until = toInstant(Temporal.PlainDate.from(endDay), end, zone);
  return from && until && Temporal.Instant.compare(from, until) < 0
    ? { start: from.toString(), end: until.toString() }
    : null;
}

export function getSlots(schedule: Schedule, now: Temporal.Instant = Temporal.Now.instant()): Interval[] {
  if (!Number.isInteger(schedule.duration) || schedule.duration <= 0) return [];
  const firstDay = now.toZonedDateTimeISO(schedule.timeZone).toPlainDate();
  const cutoff = now.add({ hours: 60 * 24 }).epochMilliseconds;
  const lastDay = Temporal.Instant.fromEpochMilliseconds(cutoff).toZonedDateTimeISO(schedule.timeZone).toPlainDate();
  const busy = [...schedule.blocks, ...schedule.bookings.filter(({ status }) => status === "confirmed")]
    .map(({ start, end }) => [Date.parse(start), Date.parse(end)]);
  const slots = new Map<string, Interval>();
  for (let day = firstDay; Temporal.PlainDate.compare(day, lastDay) <= 0; day = day.add({ days: 1 })) {
    for (const window of schedule.windows.filter(({ day: weekday }) => weekday === day.dayOfWeek)) {
      const closingWallTime = day.toPlainDateTime(Temporal.PlainTime.from(window.end));
      const closing = closingWallTime.toZonedDateTime(schedule.timeZone, { disambiguation: "earlier" });
      const closingTime = closing.toPlainDateTime().equals(closingWallTime)
        ? closing.toInstant()
        : closing.getTimeZoneTransition("next")?.toInstant();
      if (!closingTime) continue;
      let local = day.toPlainDateTime(Temporal.PlainTime.from(window.start));
      while (Temporal.PlainDateTime.compare(local, closingWallTime) < 0) {
        const instant = toInstant(day, local.toPlainTime().toString(), schedule.timeZone);
        local = local.add({ minutes: schedule.duration });
        if (!instant) continue;
        const end = instant.add({ minutes: schedule.duration });
        const from = instant.epochMilliseconds;
        const until = end.epochMilliseconds;
        if (from <= now.epochMilliseconds || from >= cutoff || until > closingTime.epochMilliseconds) continue;
        if (busy.some(([busyStart, busyEnd]) => from < busyEnd && busyStart < until)) continue;
        slots.set(instant.toString(), { start: instant.toString(), end: end.toString() });
      }
    }
  }
  return Array.from(slots.values()).sort((a, b) => Date.parse(a.start) - Date.parse(b.start));
}

export function formatInZone(instant: string, timeZone: string, options: Intl.DateTimeFormatOptions) {
  return new Intl.DateTimeFormat("en-US", { ...options, timeZone }).format(new Date(instant));
}

export function dateKey(instant: string, timeZone: string) {
  return Temporal.Instant.from(instant).toZonedDateTimeISO(timeZone).toPlainDate().toString();
}
