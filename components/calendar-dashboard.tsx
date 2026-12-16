"use client";

import { useEffect, useRef, useState } from "react";
import FullCalendar from "@fullcalendar/react";
import timeGridPlugin from "@fullcalendar/timegrid";
import listPlugin from "@fullcalendar/list";
import luxonPlugin from "@fullcalendar/luxon3";
import { ArrowUpRight, CalendarDays, ChevronLeft, ChevronRight, CircleCheck, Clock3, Globe2, Link2, List, Mail, X } from "lucide-react";
import Link from "next/link";
import { cancelBooking, demoSlug, useDemo } from "@/lib/demo-store";
import { formatInZone } from "@/lib/scheduling";
import { Temporal } from "@js-temporal/polyfill";
import { PageHeader } from "./shell";

const plugins = [timeGridPlugin, listPlugin, luxonPlugin];
const publicPath = "/book/" + demoSlug;

export function CalendarDashboard() {
  const demo = useDemo();
  const calendar = useRef<FullCalendar>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const [appointmentId, setAppointmentId] = useState<string>();
  const [confirming, setConfirming] = useState(false);
  const [title, setTitle] = useState("");
  const [view, setView] = useState("timeGridWeek");
  const [copyFeedback, setCopyFeedback] = useState("");
  const [message, setMessage] = useState("");
  const selected = demo?.bookings.find(booking => booking.id === appointmentId);
  const upcoming = demo?.bookings.filter(item => item.status === "confirmed" && Date.parse(item.start) > Date.now()).length ?? 0;
  const pendingEmails = demo?.outbox.filter(email => email.bookingId === appointmentId) ?? [];
  let firstHour = 8;
  let lastHour = 19;
  if (demo) {
    for (const booking of demo.bookings) {
      const from = Temporal.Instant.from(booking.start).toZonedDateTimeISO(demo.timeZone);
      const until = Temporal.Instant.from(booking.end).toZonedDateTimeISO(demo.timeZone);
      if (from.toPlainDate().equals(until.toPlainDate())) {
        firstHour = Math.min(firstHour, from.hour);
        lastHour = Math.max(lastHour, until.hour + (until.minute > 0 ? 1 : 0));
      } else {
        firstHour = 0;
        lastHour = 24;
      }
    }
  }

  useEffect(() => {
    if (window.matchMedia("(max-width: 700px)").matches) setView("listWeek");
  }, []);
  useEffect(() => {
    calendar.current?.getApi().changeView(view);
  }, [view]);

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(new URL(publicPath, window.location.origin).href);
      setCopyFeedback("Link copied");
    } catch {
      setCopyFeedback("Open the booking page to copy its URL.");
    }
  }

  return <>
    <PageHeader title="Calendar" description="View and manage your client appointments."
      actions={<Link className="button primary" href={publicPath}>Booking page <ArrowUpRight size={16} /></Link>} />
    <section className="overview" aria-label="Booking overview">
      <div className="stat card"><span className="stat-icon lavender"><CalendarDays size={19} /></span><div><p>Upcoming appointments</p><strong>{upcoming}</strong></div></div>
      <div className="stat card"><span className="stat-icon blue"><Clock3 size={19} /></span><div><p>Appointment duration</p><strong>{demo?.duration ?? 30} min</strong></div></div>
      <div className="stat card"><span className="stat-icon green"><Link2 size={19} /></span><div><p>Booking link</p><strong className="link-state"><span className={demo?.published ? "status-dot" : "status-dot offline"} />{demo?.published ? "Published" : "Unpublished"}</strong></div>
        {demo?.published && <button className="button small" type="button" onClick={copyLink}>Copy link</button>}
      </div>
    </section>
    <p className="sr-only" role="status">{copyFeedback}</p>
    {copyFeedback && <p className="feedback">{copyFeedback}</p>}
    <section className="card calendar-card" aria-label="Appointments calendar">
      <div className="calendar-toolbar">
        <div className="week-nav">
          <button className="button small" onClick={() => calendar.current?.getApi().today()}>Today</button>
          <button className="icon-button" aria-label="Previous week" onClick={() => calendar.current?.getApi().prev()}><ChevronLeft size={19} /></button>
          <button className="icon-button" aria-label="Next week" onClick={() => calendar.current?.getApi().next()}><ChevronRight size={19} /></button>
          <h2>{title || "This week"}</h2>
        </div>
        <div className="toggle" aria-label="Calendar view">
          <button aria-pressed={view === "timeGridWeek"} onClick={() => setView("timeGridWeek")}><CalendarDays size={15} />Week</button>
          <button aria-pressed={view === "listWeek"} onClick={() => setView("listWeek")}><List size={16} />Agenda</button>
        </div>
      </div>
      <div className="calendar-body">
        {demo && <FullCalendar ref={calendar} plugins={plugins} initialView={view} headerToolbar={false}
          timeZone={demo.timeZone} firstDay={1} allDaySlot={false} nowIndicator height="auto"
          slotMinTime={String(firstHour).padStart(2, "0") + ":00:00"} scrollTime="08:00:00"
          slotMaxTime={String(lastHour).padStart(2, "0") + ":00:00"} slotDuration="01:00:00"
          dayHeaderFormat={{ weekday: "short", day: "numeric" }}
          eventTimeFormat={{ hour: "numeric", minute: "2-digit", meridiem: "short" }}
          datesSet={({ view: activeView }) => setTitle(activeView.title)}
          events={demo.bookings.map(booking => ({
            id: booking.id, title: booking.name, start: booking.start, end: booking.end,
            classNames: [booking.status, Number(booking.id.slice(-1)) % 2 === 0 ? "teal-event" : "violet-event"],
            interactive: true,
          }))}
          eventClick={({ event }) => {
            setAppointmentId(event.id);
            setConfirming(false);
            setMessage("");
            dialog.current?.showModal();
          }}
        />}
      </div>
      <footer className="calendar-footer"><span><Globe2 size={15} /> {demo?.timeZone.replaceAll("_", " ")}</span><span><i className="status-dot calendar-dot" /> Appointments</span></footer>
    </section>
    <dialog ref={dialog} aria-labelledby="appointment-heading">
      {selected && <>
        <div className="dialog-header"><h2 id="appointment-heading">Appointment details</h2><button className="icon-button" aria-label="Close" onClick={() => dialog.current?.close()}><X size={20} /></button></div>
        <p className="appointment-name">{selected.name}</p>
        <p className="subtle">{selected.email}</p>
        <dl className="details-list">
          <div><dt>Appointment</dt><dd>{selected.title}</dd></div>
          <div><dt>Time</dt><dd>{formatInZone(selected.start, demo!.timeZone, { dateStyle: "medium", timeStyle: "short" })} · {demo!.timeZone}</dd></div>
          <div><dt>Status</dt><dd className="capitalize">{selected.status}</dd></div>
        </dl>
        {pendingEmails.length > 0 && <div className="email-preview"><p><Mail size={16} /> Email previews</p><ul>{pendingEmails.map(email => <li key={email.id}>{email.kind} to {email.to}</li>)}</ul></div>}
        {selected.status === "confirmed" && Date.parse(selected.start) > Date.now() && (
          confirming ? <div className="confirm-actions"><p>Cancel this appointment and queue a client email preview?</p>
            <button className="button" onClick={() => setConfirming(false)}>Keep appointment</button>
            <button className="button danger" onClick={async () => {
              await cancelBooking(selected.id);
              setConfirming(false);
              setMessage("Appointment cancelled.");
            }}>Confirm cancellation</button></div>
            : <button className="button danger-text" onClick={() => setConfirming(true)}>Cancel appointment</button>
        )}
        {message && <p className="success feedback" role="status"><CircleCheck size={16} /> {message}</p>}
      </>}
    </dialog>
  </>;
}
