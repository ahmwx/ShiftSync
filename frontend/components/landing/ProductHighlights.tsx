"use client";

import { motion } from "framer-motion";
import {
  AlertTriangle,
  CalendarRange,
  CheckCircle2,
  FileSpreadsheet,
  FileText,
  Layers,
  ShieldCheck,
} from "lucide-react";
import { usePrefersReducedMotion } from "@/hooks/use-reduced-motion";

function IisPreview({ reduceMotion }: { readonly reduceMotion: boolean }) {
  const rows = [
    { label: "Faculty window conflict", tag: "Shift", tone: "bg-destructive" },
    { label: "Lab tag mismatch", tag: "Room", tone: "bg-amber-500" },
    { label: "Minimal core extracted", tag: "IIS", tone: "bg-emerald-500" },
  ];

  return (
    <div className="mt-5 space-y-1.5 rounded-lg border border-border/80 bg-muted/35 p-3">
      {rows.map((row, idx) => (
        <motion.div
          key={row.label}
          initial={reduceMotion ? false : { opacity: 0, x: -6 }}
          whileInView={{ opacity: 1, x: 0 }}
          viewport={{ once: true, amount: "some" }}
          transition={{ delay: idx * 0.06, duration: 0.25 }}
          className="flex items-center justify-between gap-2 rounded-md border border-border/60 bg-background/90 px-2.5 py-1.5 text-[11px]"
        >
          <span className="flex min-w-0 items-center gap-2">
            <span className={`size-1.5 shrink-0 rounded-full ${row.tone}`} />
            <span className="truncate font-medium text-foreground">{row.label}</span>
          </span>
          <span className="shrink-0 rounded bg-muted px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-wider text-muted-foreground">
            {row.tag}
          </span>
        </motion.div>
      ))}
    </div>
  );
}

function GhostPreview({ reduceMotion }: { readonly reduceMotion: boolean }) {
  const slots = [
    { code: "CS-301", room: "Room 204", ghost: false },
    { code: "OS-204", room: "Lab B", ghost: false },
    { code: "ML-LAB", room: "TBD · Ghost", ghost: true },
  ];

  return (
    <div className="mt-5 space-y-1.5 rounded-lg border border-border/80 bg-muted/35 p-3">
      {slots.map((slot, idx) => (
        <motion.div
          key={slot.code}
          initial={reduceMotion ? false : { opacity: 0, y: 6 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: "some" }}
          transition={{ delay: idx * 0.06, duration: 0.25 }}
          className={`flex items-center justify-between gap-2 rounded-md border px-2.5 py-1.5 text-[11px] ${
            slot.ghost
              ? "border-dashed border-amber-500/45 bg-amber-500/10"
              : "border-border/60 bg-background/90"
          }`}
        >
          <span className="font-semibold text-foreground">{slot.code}</span>
          <span
            className={`inline-flex items-center gap-1 text-[10px] font-medium ${
              slot.ghost
                ? "text-amber-700 dark:text-amber-300"
                : "text-muted-foreground"
            }`}
          >
            {slot.ghost ? (
              <AlertTriangle className="size-3 shrink-0" />
            ) : (
              <CheckCircle2 className="size-3 shrink-0 text-emerald-600 dark:text-emerald-400" />
            )}
            {slot.room}
          </span>
        </motion.div>
      ))}
    </div>
  );
}

function ExportPreview({ reduceMotion }: { readonly reduceMotion: boolean }) {
  const items = [
    { icon: FileSpreadsheet, label: "Excel", sub: ".xlsx", tint: "bg-emerald-500/12 text-emerald-600 dark:text-emerald-400" },
    { icon: FileText, label: "PDF", sub: "Print", tint: "bg-primary/12 text-primary" },
    { icon: CalendarRange, label: "iCal", sub: ".ics", tint: "bg-primary/12 text-primary" },
    { icon: CalendarRange, label: "Google Cal", sub: "OAuth", tint: "bg-amber-500/12 text-amber-600 dark:text-amber-400" },
  ];

  return (
    <div className="mt-5 grid grid-cols-2 gap-1.5 rounded-lg border border-border/80 bg-muted/35 p-3">
      {items.map(({ icon: Icon, label, sub, tint }, idx) => (
        <motion.div
          key={label}
          initial={reduceMotion ? false : { opacity: 0, scale: 0.94 }}
          whileInView={{ opacity: 1, scale: 1 }}
          viewport={{ once: true, amount: "some" }}
          transition={{ delay: idx * 0.05, duration: 0.24 }}
          className="flex items-center gap-2 rounded-md border border-border/60 bg-background/90 px-2 py-2"
        >
          <span className={`flex size-6 shrink-0 items-center justify-center rounded ${tint}`}>
            <Icon className="size-3.5" />
          </span>
          <div className="min-w-0 leading-tight">
            <p className="truncate text-[10px] font-semibold text-foreground">{label}</p>
            <p className="text-[9px] text-muted-foreground">{sub}</p>
          </div>
        </motion.div>
      ))}
    </div>
  );
}

export function ProductHighlights() {
  const reduceMotion = usePrefersReducedMotion();

  const highlights = [
    {
      code: "01",
      tag: "Solver Engine",
      title: "Feasibility Diagnostics & IIS Cores",
      body: "When constraints collide, ShiftSync extracts the minimal unsatisfiable core (IIS) and surfaces exact faculty, room, or shift bottlenecks instead of a blank error.",
      icon: ShieldCheck,
      Preview: IisPreview,
    },
    {
      code: "02",
      tag: "Resilience",
      title: "Ghost-Room Overflow Fallback",
      body: "If a class lacks a matching room tag or capacity slot, it is isolated transparently as an amber TBD slot so the rest of your timetable stays intact.",
      icon: Layers,
      Preview: GhostPreview,
    },
    {
      code: "03",
      tag: "Distribution",
      title: "Multi-Format Exports & OAuth Sync",
      body: "Download Excel (.xlsx), printable PDF, or timezone-aware iCal (.ics) feeds. Link Google Calendar via OAuth for idempotent sync with opt-in alerts.",
      icon: CalendarRange,
      Preview: ExportPreview,
    },
  ];

  return (
    <section id="highlights" className="mt-28 scroll-mt-24">
      <div className="mb-12 text-center max-w-2xl mx-auto">
        <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-primary mb-2">
          Platform Guarantees
        </p>
        <motion.h2
          initial={reduceMotion ? false : { opacity: 0, y: 14 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: "some" }}
          className="text-3xl md:text-4xl font-semibold mb-3 tracking-tight text-foreground"
        >
          Engineered for real academic constraints
        </motion.h2>
        <motion.p
          initial={reduceMotion ? false : { opacity: 0 }}
          whileInView={{ opacity: 1 }}
          viewport={{ once: true, amount: "some" }}
          transition={{ delay: 0.08 }}
          className="text-sm md:text-base text-muted-foreground"
        >
          Verified capabilities built directly into every generated schedule.
        </motion.p>
      </div>

      <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
        {highlights.map(({ code, tag, title, body, icon: Icon, Preview }, idx) => (
          <motion.div
            key={title}
            initial={reduceMotion ? false : { opacity: 0, y: 16 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: "some" }}
            transition={{ delay: idx * 0.07, duration: 0.4, ease: "easeOut" }}
            className="group relative flex flex-col overflow-hidden rounded-2xl border border-border bg-card p-6 transition-all duration-300 hover:border-primary/40 hover:shadow-md hover:shadow-primary/[0.05]"
          >
            {/* Subtle dot-grid accent across top edge */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-0 top-0 h-20 opacity-30 [background-image:radial-gradient(var(--border)_0.75px,transparent_0.75px)] [background-size:14px_14px] [mask-image:linear-gradient(to_bottom,black,transparent)]"
            />

            <div className="relative z-10 mb-5 flex items-center justify-between gap-2">
              <div className="flex size-10 items-center justify-center rounded-xl border border-primary/20 bg-primary/10 text-primary">
                <Icon className="size-5" />
              </div>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-border bg-background/85 px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground tabular-nums">
                <span className="text-primary">{code}</span>
                <span>·</span>
                <span>{tag}</span>
              </span>
            </div>

            <h3 className="relative z-10 text-base font-semibold tracking-tight text-foreground">
              {title}
            </h3>
            <p className="relative z-10 mt-2 text-xs sm:text-[13px] leading-relaxed text-muted-foreground">
              {body}
            </p>

            <div className="relative z-10 mt-auto">
              <Preview reduceMotion={reduceMotion} />
            </div>
          </motion.div>
        ))}
      </div>
    </section>
  );
}
