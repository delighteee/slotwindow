"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { ArrowUpRight, Link2 } from "lucide-react";
import { changeDemo, demoSlug, timeZones, useDemo } from "@/lib/demo-store";
import { PageHeader } from "./shell";

export function BookingSettings() {
  const demo = useDemo();
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const publicPath = "/book/" + demoSlug;

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const name = String(form.get("name")).trim();
    const title = String(form.get("title")).trim();
    const instructions = String(form.get("instructions")).trim();
    setError("");
    setMessage("");
    if (!name || !title || !instructions) {
      setError("Enter a display name, appointment title and meeting instructions.");
      return;
    }
    await changeDemo(state => ({
      ...state, name, title, instructions, email: String(form.get("email")).trim(),
      timeZone: String(form.get("timeZone")), duration: Number(form.get("duration")),
    }));
    setMessage("Booking settings saved.");
  }

  async function togglePublish() {
    setError("");
    setMessage("");
    await changeDemo(state => {
      if (!state.published && (!state.name || !state.title || !state.instructions || !state.windows.length)) {
        setError("Save your appointment details and add weekly hours before publishing.");
        return state;
      }
      setMessage(state.published ? "Booking link unpublished." : "Booking link published.");
      return { ...state, published: !state.published };
    });
  }

  return <>
    <PageHeader title="Booking settings" description="Manage what clients see when they book with you." />
    {demo && <div className="settings-grid">
      <section className="card form-card">
        <h2>Appointment details</h2>
        <form className="stack-form" onSubmit={save}>
          <label>Display name<input name="name" defaultValue={demo.name} maxLength={80} required /></label>
          <label>Host email<input name="email" type="email" defaultValue={demo.email} maxLength={254} required /></label>
          <label>Host time zone<select name="timeZone" defaultValue={demo.timeZone}>{Array.from(new Set(["UTC", demo.timeZone, ...timeZones])).map(zone => <option key={zone}>{zone}</option>)}</select></label>
          <div className="field-pair"><label>Appointment title<input name="title" defaultValue={demo.title} maxLength={120} required /></label>
            <label>Duration (minutes)<input name="duration" type="number" min={5} max={480} defaultValue={demo.duration} required /></label></div>
          <label>Meeting instructions<textarea name="instructions" rows={4} defaultValue={demo.instructions} maxLength={2000} required /></label>
          <button className="button primary" type="submit">Save settings</button>
        </form>
      </section>
      <section className="card form-card">
        <h2><Link2 size={19} /> Booking link</h2>
        <p className="subtle">{demo.published ? "Clients can open this page to book an appointment." : "Publish your page to accept new appointments."}</p>
        <div className="link-preview"><Link href={publicPath}>{publicPath} <ArrowUpRight size={16} /></Link></div>
        <button className="button" onClick={togglePublish}>{demo.published ? "Unpublish link" : "Publish link"}</button>
        <p className="demo-notice">Demo changes and bookings are saved in this browser.</p>
      </section>
    </div>}
    {error && <p className="feedback error" role="alert">{error}</p>}
    <p className={message ? "feedback success" : "sr-only"} role="status">{message}</p>
  </>;
}
