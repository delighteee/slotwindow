import assert from "node:assert/strict";
import { test } from "node:test";
import { Temporal } from "@js-temporal/polyfill";
import { formatInZone, getSlots, type Booking, type Schedule } from "../lib/scheduling";

const now = Temporal.Instant.from("2026-12-14T08:00Z");
const base: Schedule = {
  duration: 30, timeZone: "UTC",
  windows: [{ id: "monday", day: 1, start: "09:00", end: "11:00" }],
  blocks: [], bookings: [],
};
const firstDay = (schedule: Schedule) => getSlots(schedule, now)
  .filter(slot => slot.start.startsWith("2026-12-14")).map(slot => slot.start.slice(11, 16));

test("excludes blocked time and admits adjacent appointments", () => {
  const booking: Booking = {
    id: "test", requestId: "test", name: "Client", email: "client@example.com",
    start: "2026-12-14T09:30Z", end: "2026-12-14T10:00Z", status: "confirmed",
    title: "Consultation", instructions: "Call the host", timeZone: "UTC",
  };
  const schedule = { ...base, bookings: [booking], blocks: [{ start: "2026-12-14T10:45Z", end: "2026-12-14T11:00Z" }] };
  assert.deepEqual(firstDay(schedule), ["09:00", "10:00"]);
  assert.deepEqual(firstDay({ ...schedule, bookings: [{ ...booking, status: "cancelled" }] }), ["09:00", "09:30", "10:00"]);
});

test("shows one instant in two time zones", () => {
  const [{ start }] = getSlots(base, now);
  assert.equal(formatInZone(start, "America/New_York", { hourCycle: "h23", hour: "2-digit", minute: "2-digit" }), "04:00");
  assert.equal(formatInZone(start, "Africa/Lagos", { hourCycle: "h23", hour: "2-digit", minute: "2-digit" }), "10:00");
});

test("skips nonexistent local starts during spring-forward", () => {
  const slots = getSlots({
    ...base, timeZone: "America/New_York",
    windows: [{ id: "sunday", day: 7, start: "01:00", end: "04:00" }],
  }, Temporal.Instant.from("2026-03-08T00:00Z"));
  assert.deepEqual(slots.filter(slot => slot.start.startsWith("2026-03-08")).map(slot => slot.start.slice(11, 16)),
    ["06:00", "06:30", "07:00", "07:30"]);
});

test("keeps valid starts when spring-forward skips the closing wall time", () => {
  const slots = getSlots({
    ...base, timeZone: "America/New_York",
    windows: [{ id: "sunday", day: 7, start: "01:00", end: "02:30" }],
  }, Temporal.Instant.from("2026-03-08T00:00Z"));
  assert.deepEqual(slots.filter(slot => slot.start.startsWith("2026-03-08")).map(slot => slot.start.slice(11, 16)),
    ["06:00", "06:30"]);
});

test("requires the full duration to fit and a start strictly in the future", () => {
  const slots = getSlots({ ...base, duration: 45 }, Temporal.Instant.from("2026-12-14T09:00Z"));
  assert.deepEqual(slots.filter(slot => slot.start.startsWith("2026-12-14")).map(slot => slot.start.slice(11, 16)), ["09:45"]);
});
