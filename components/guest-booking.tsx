"use client";

import { useMemo, useRef, useState, type FormEvent } from "react";
import { ArrowLeft, ArrowRight, CalendarDays, Check, Clock3, Globe2 } from "lucide-react";
import { reserve, timeZones, useDemo } from "@/lib/demo-store";
import { dateKey, formatInZone, getSlots, type Booking } from "@/lib/scheduling";
import { Brand } from "./shell";

export function GuestBooking() {
  const demo = useDemo();
  const [zone, setZone] = useState(() => Intl.DateTimeFormat().resolvedOptions().timeZone);
  const [day, setDay] = useState("");
  const [start, setStart] = useState("");
  const [booked, setBooked] = useState<Booking>();
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const request = useRef<{ key: string; id: string } | null>(null);
  const grouped = useMemo(() => {
    const days = new Map<string, ReturnType<typeof getSlots>>();
    if (demo?.published) {
      for (const slot of getSlots(demo)) {
        const key = dateKey(slot.start, zone);
        const existing = days.get(key);
        if (existing) existing.push(slot);
        else days.set(key, [slot]);
      }
    }
    return days;
  }, [demo, zone]);
  const days = Array.from(grouped.keys());
  const activeDay = grouped.has(day) ? day : days[0];
  const selected = start && grouped.get(dateKey(start, zone))?.find(slot => slot.start === start);
  const formError = error || (start && !selected ? "That time is no longer available. Choose another time." : "");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selected || submitting) return;
    const form = new FormData(event.currentTarget);
    const name = String(form.get("name")).trim();
    const email = String(form.get("email")).trim();
    if (!name) { setError("Enter your name."); return; }
    const key = JSON.stringify([selected.start, name, email, zone]);
    if (request.current?.key !== key) request.current = { key, id: crypto.randomUUID() };
    setError("");
    setSubmitting(true);
    try {
      const booking = await reserve({ start: selected.start, requestId: request.current.id, name, email, timeZone: zone });
      if (booking) setBooked(booking);
      else {
        setStart("");
        setError("That time is no longer available. Choose another time and submit again.");
      }
    } catch {
      setError("The booking could not be saved. Try submitting again.");
    } finally {
      setSubmitting(false);
    }
  }

  return <main className="guest-page">
    <header className="guest-header"><Brand /></header>
    {demo && <article className="card guest-card">
      <aside className="guest-summary">
        <span className="stat-icon lavender"><CalendarDays size={21} /></span>
        <p className="guest-host">{demo.name}</p>
        <h1>{booked?.title ?? demo.title}</h1>
        <p className="zone-label"><Clock3 size={17} />{booked ? (Date.parse(booked.end) - Date.parse(booked.start)) / 60000 : demo.duration} min</p>
        <p className="demo-notice">This demo saves appointments and email previews in this browser.</p>
      </aside>
      <section className="guest-workflow">
        {booked ? <div className="booking-success">
          <span className="stat-icon green"><Check size={23} /></span>
          <h2>Appointment confirmed</h2>
          <p>{formatInZone(booked.start, booked.timeZone, { dateStyle: "full", timeStyle: "short" })} · {booked.timeZone}</p>
          <h3>Meeting instructions</h3>
          <p className="meeting-instructions">{booked.instructions}</p>
          <button className="button" onClick={() => { setBooked(undefined); setStart(""); setError(""); }}>Book another time</button>
        </div> : !demo.published ? <><h2>Booking is closed</h2><p className="subtle">This page is currently unavailable for new appointments.</p></> : <>
          <h2>Book an appointment</h2>
          <label className="zone-select"><Globe2 size={17} />Time zone
            <select value={zone} onChange={event => {
              const newZone = event.target.value;
              setZone(newZone);
              if (start) setDay(dateKey(start, newZone));
            }}>{Array.from(new Set(["UTC", zone, ...timeZones])).map(value => <option key={value} value={value}>{value.replaceAll("_", " ")}</option>)}</select>
          </label>
          {activeDay ? <>
            <label>Available dates<select value={activeDay} onChange={event => { setDay(event.target.value); setStart(""); }}>
              {days.map(date => <option key={date} value={date}>{formatInZone(grouped.get(date)![0].start, zone, { weekday: "long", month: "long", day: "numeric" })}</option>)}
            </select></label>
            <div className="slot-grid" role="group" aria-label="Available times">
              {grouped.get(activeDay)?.map(slot => <button className="button slot" type="button" key={slot.start} aria-pressed={start === slot.start}
                onClick={() => { setStart(slot.start); setError(""); }}>{formatInZone(slot.start, zone, { timeStyle: "short" })}</button>)}
            </div>
          </> : <p className="empty-inline">There are no available times in the next 60 days.</p>}
          <form className="stack-form guest-form" onSubmit={submit}>
            <h3>Your details</h3>
            {selected && <p className="selected-time">{formatInZone(selected.start, zone, { dateStyle: "medium", timeStyle: "short" })} · {zone}</p>}
            <div className="field-pair"><label>Name<input name="name" autoComplete="name" required maxLength={120} /></label>
              <label>Email<input name="email" type="email" autoComplete="email" required maxLength={254} /></label></div>
            {formError && <p className="feedback error" role="alert">{formError}</p>}
            <button className="button primary" disabled={!selected || submitting}>{submitting ? "Booking…" : "Confirm booking"}<ArrowRight size={17} /></button>
          </form>
        </>}
      </section>
    </article>}
    <a className="back-link" href="/"><ArrowLeft size={16} /> Back to demo calendar</a>
  </main>;
}
