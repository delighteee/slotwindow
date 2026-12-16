"use client";

import { useSyncExternalStore } from "react";
import { Temporal } from "@js-temporal/polyfill";
import { getSlots, localInterval, type Booking, type Interval, type Schedule } from "./scheduling";

export type EmailPreview = {
  id: string; bookingId: string; kind: "confirmation" | "host notification" | "cancellation"; to: string;
};
export type Demo = Omit<Schedule, "blocks"> & {
  name: string; email: string; title: string; instructions: string; published: boolean;
  blocks: (Interval & { id: string; label: string })[]; outbox: EmailPreview[];
};

export const weekdays = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
export { demoSlug } from "./constants";
export const timeZones = Intl.supportedValuesOf("timeZone");
const storageKey = "slotwindow:demo:v1";
const changedEvent = "slotwindow:demo-change";

function seed(): Demo {
  const zone = "America/New_York";
  const today = Temporal.Now.plainDateISO(zone);
  const monday = today.subtract({ days: today.dayOfWeek - 1 });
  const title = "Intro consultation";
  const instructions = "Join using the meeting link shared directly by your host.";
  const appointments = [
    { day: 0, from: "09:30", to: "10:00", name: "Jamie Chen" },
    { day: 1, from: "11:00", to: "11:30", name: "Morgan Ellis" },
    { day: 2, from: "10:00", to: "10:30", name: "Sam Rivera" },
    { day: 2, from: "14:00", to: "14:30", name: "Jordan Lee" },
    { day: 4, from: "13:00", to: "13:30", name: "Taylor Brooks" },
  ];
  return {
    name: "Avery Morgan", email: "avery@example.com", timeZone: zone, title, instructions, duration: 30,
    published: true,
    windows: weekdays.slice(0, 5).map((_, index) => ({
      id: "window-" + index, day: index + 1, start: "09:00", end: "17:00",
    })),
    blocks: [], outbox: [],
    bookings: appointments.map(({ day, from, to, name }, index) => {
      const date = monday.add({ days: day }).toString();
      return {
        ...localInterval(date, from, date, to, zone)!,
        id: "sample-" + index, requestId: "sample-" + index, name,
        email: name.toLowerCase().replace(" ", ".") + "@example.com",
        timeZone: zone, title, instructions, status: "confirmed",
      };
    }),
  };
}

let cachedRaw: string | null | undefined;
let cachedDemo: Demo;
function snapshot() {
  const raw = localStorage.getItem(storageKey);
  if (cachedRaw !== raw) {
    cachedDemo = raw ? JSON.parse(raw) as Demo : seed();
    cachedRaw = raw;
  }
  return cachedDemo;
}

function subscribe(callback: () => void) {
  window.addEventListener("storage", callback);
  window.addEventListener(changedEvent, callback);
  return () => {
    window.removeEventListener("storage", callback);
    window.removeEventListener(changedEvent, callback);
  };
}

export function useDemo() {
  return useSyncExternalStore(subscribe, snapshot, () => null);
}

export async function updateDemo<T>(update: (current: Demo) => { state: Demo; result: T }): Promise<T> {
  function commit() {
    const { state, result } = update(snapshot());
    localStorage.setItem(storageKey, JSON.stringify(state));
    window.dispatchEvent(new Event(changedEvent));
    return result;
  }
  return navigator.locks ? navigator.locks.request(storageKey, commit) : commit();
}

export function changeDemo(update: (current: Demo) => Demo) {
  return updateDemo(current => ({ state: update(current), result: undefined }));
}

type Reservation = { start: string; requestId: string; name: string; email: string; timeZone: string };

export function reserve(input: Reservation) {
  return updateDemo<Booking | null>(state => {
    const existing = state.bookings.find(booking => booking.requestId === input.requestId);
    if (existing) return { state, result: existing };
    const slot = state.published && getSlots(state).find(({ start }) => start === input.start);
    if (!slot) return { state, result: null };

    const booking: Booking = {
      ...input, ...slot, id: crypto.randomUUID(), status: "confirmed",
      title: state.title, instructions: state.instructions,
    };
    const emails: EmailPreview[] = [
      { id: booking.id + "/client-confirmed", bookingId: booking.id, kind: "confirmation", to: booking.email },
      { id: booking.id + "/host-confirmed", bookingId: booking.id, kind: "host notification", to: state.email },
    ];
    return { state: { ...state, bookings: [...state.bookings, booking], outbox: [...state.outbox, ...emails] }, result: booking };
  });
}

export function cancelBooking(id: string) {
  return changeDemo(state => {
    const booking = state.bookings.find(item => item.id === id);
    if (!booking || booking.status !== "confirmed" || Date.parse(booking.start) <= Date.now()) return state;
    return {
      ...state,
      bookings: state.bookings.map(item => item.id === id ? { ...item, status: "cancelled" } : item),
      outbox: [...state.outbox, { id: id + "/cancelled", bookingId: id, kind: "cancellation", to: booking.email }],
    };
  });
}
