"use client";

import { ArrowUpRight, CalendarDays, Clock3, PanelTop, Settings2 } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { demoSlug, useDemo } from "@/lib/demo-store";

export function Brand() {
  return <Link className="brand" href="/" aria-label="SlotWindow home">
    <span className="brand-icon"><PanelTop size={19} strokeWidth={2.2} /></span>
    SlotWindow<span className="brand-period">.</span>
  </Link>;
}

export function Shell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const demo = useDemo();
  const nav = [
    { href: "/", title: "Calendar", icon: CalendarDays },
    { href: "/availability", title: "Availability", icon: Clock3 },
    { href: "/settings", title: "Booking settings", icon: Settings2 },
  ];
  return <div className="shell">
    <aside className="sidebar">
      <Brand />
      <nav aria-label="Workspace">
        <div className="nav-label">Workspace</div>
        {nav.map(({ href, title, icon: Icon }) =>
          <Link key={href} className={pathname === href ? "selected" : ""} href={href} aria-current={pathname === href ? "page" : undefined}>
            <Icon size={18} />{title}
          </Link>)}
      </nav>
      <div className="sidebar-footer">
        <Link className="public-link" href={`/book/${demoSlug}`}><span>Public booking page</span><ArrowUpRight size={16} /></Link>
        <div className="profile"><span className="avatar">{(demo?.name || "Avery Morgan").split(/\s+/).slice(0, 2).map(word => word[0]).join("")}</span>
          <div><strong>{demo?.name || "Avery Morgan"}</strong><small>Demo workspace</small></div>
        </div>
      </div>
    </aside>
    <main className="main-content">{children}</main>
  </div>;
}

export function PageHeader({ title, description, actions }: { title: string; description: string; actions?: React.ReactNode }) {
  return <header className="page-header"><div><h1>{title}</h1><p>{description}</p></div>{actions}</header>;
}
