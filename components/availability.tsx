"use client";

import { useState, type FormEvent } from "react";
import { Clock3, Globe2, Plus, Trash2 } from "lucide-react";
import { changeDemo, useDemo, weekdays } from "@/lib/demo-store";
import { formatInZone, localInterval } from "@/lib/scheduling";
import { PageHeader } from "./shell";

export function Availability() {
  const demo = useDemo();
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  async function addWindow(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const day = Number(data.get("day"));
    const start = String(data.get("start"));
    const end = String(data.get("end"));
    setMessage("");
    setError("");
    if (end <= start) { setError("Weekly hours must end after they start."); return; }
    let added = false;
    await changeDemo(state => {
      if (state.windows.some(window => window.day === day && start < window.end && window.start < end)) return state;
      added = true;
      return { ...state, windows: [...state.windows, { id: crypto.randomUUID(), day, start, end }] };
    });
    if (added) setMessage("Availability window added.");
    else setError("Choose weekly hours that do not overlap an existing window.");
  }

  async function addBlock(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    setMessage("");
    setError("");
    let added = false;
    await changeDemo(state => {
      const interval = localInterval(String(data.get("startDate")), String(data.get("startTime")),
        String(data.get("endDate")), String(data.get("endTime")), state.timeZone);
      if (!interval) return state;
      added = true;
      return { ...state, blocks: [...state.blocks, { ...interval, id: crypto.randomUUID(), label: String(data.get("label")).trim() || "Unavailable" }] };
    });
    if (added) setMessage("Blocked time added.");
    else setError("Enter valid local times with the end after the start.");
  }

  return <>
    <PageHeader title="Availability" description="Set the hours clients can book and block time away." />
    {demo && <>
      <p className="zone-label"><Globe2 size={17} /> {demo.timeZone.replaceAll("_", " ")}</p>
      {error && <p className="feedback error" role="alert">{error}</p>}
      <p className={message ? "feedback success" : "sr-only"} role="status">{message}</p>
      <div className="settings-grid">
        <section className="card form-card">
          <h2>Weekly hours</h2>
          <div className="hours-list">
            {weekdays.map((day, index) => <div className="hours-row" key={day}>
              <strong>{day}</strong>
              <div>{demo.windows.filter(window => window.day === index + 1).sort((a, b) => a.start.localeCompare(b.start)).map(window =>
                <div className="hours-window" key={window.id}><span>{window.start}–{window.end}</span>
                  <button className="icon-button" aria-label={`Remove ${day} ${window.start} to ${window.end}`} onClick={async () => {
                    await changeDemo(state => {
                      const windows = state.windows.filter(item => item.id !== window.id);
                      return { ...state, windows, published: state.published && windows.length > 0 };
                    });
                    setError("");
                    setMessage("Availability window removed.");
                  }}><Trash2 size={15} /></button>
                </div>)}
                {!demo.windows.some(window => window.day === index + 1) && <span className="subtle">Unavailable</span>}
              </div>
            </div>)}
          </div>
          <form onSubmit={addWindow} className="inline-form">
            <label>Day<select name="day">{weekdays.map((day, index) => <option value={index + 1} key={day}>{day}</option>)}</select></label>
            <label>From<input type="time" name="start" required defaultValue="09:00" /></label>
            <label>To<input type="time" name="end" required defaultValue="17:00" /></label>
            <button type="submit" className="button"><Plus size={17} /> Add hours</button>
          </form>
        </section>
        <section className="card form-card">
          <h2>Blocked time</h2>
          <p className="subtle">To block a full day, use midnight to midnight on the following date.</p>
          {demo.blocks.length === 0 && <div className="empty-inline"><Clock3 size={19} /> No blocked times</div>}
          {demo.blocks.map(block => <div className="block-row" key={block.id}>
            <div><strong>{block.label}</strong><p>{formatInZone(block.start, demo.timeZone, { dateStyle: "short", timeStyle: "short" })} – {formatInZone(block.end, demo.timeZone, { dateStyle: "short", timeStyle: "short" })}</p></div>
            <button className="icon-button" aria-label={`Remove block ${block.label}`} onClick={async () => {
              await changeDemo(state => ({ ...state, blocks: state.blocks.filter(item => item.id !== block.id) }));
              setError("");
              setMessage("Blocked time removed.");
            }}><Trash2 size={16} /></button>
          </div>)}
          <form onSubmit={addBlock} className="stack-form">
            <label>Label <input name="label" placeholder="Optional" maxLength={80} /></label>
            <div className="field-pair"><label>Start date<input type="date" name="startDate" required /></label><label>Start time<input type="time" name="startTime" required defaultValue="00:00" /></label></div>
            <div className="field-pair"><label>End date<input type="date" name="endDate" required /></label><label>End time<input type="time" name="endTime" required defaultValue="00:00" /></label></div>
            <button type="submit" className="button primary"><Plus size={17} /> Add block</button>
          </form>
        </section>
      </div>
    </>}
  </>;
}
