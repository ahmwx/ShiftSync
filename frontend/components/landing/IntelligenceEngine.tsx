"use client";

import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  ArrowRight,
  CalendarRange,
  CheckCircle2,
  Cpu,
  Database,
  Download,
  Lock,
  ShieldCheck,
  SlidersHorizontal,
  Workflow,
  type LucideIcon,
} from "lucide-react";
import { usePrefersReducedMotion } from "@/hooks/use-reduced-motion";

interface PipelineStage {
  readonly id: "ingest" | "solve" | "deliver";
  readonly number: string;
  readonly tag: string;
  readonly title: string;
  readonly description: string;
  readonly chips: readonly string[];
  readonly icon: LucideIcon;
}

const STAGES: readonly PipelineStage[] = [
  {
    id: "ingest",
    number: "01",
    tag: "INPUT",
    title: "Ingestion Matrix",
    description:
      "Rooms, faculty windows, batch hierarchies, and lab requirements are normalized into typed decision variables.",
    chips: ["CSV & Forms", "Tag Matching", "Schema Check"],
    icon: Database,
  },
  {
    id: "solve",
    number: "02",
    tag: "SOLVE",
    title: "Constraint Resolution",
    description:
      "Google OR-Tools CP-SAT enforces every hard rule simultaneously while optimizing soft scheduling preferences.",
    chips: ["CDCL + LP", "IIS Diagnostics", "Ghost Fallback"],
    icon: Cpu,
  },
  {
    id: "deliver",
    number: "03",
    tag: "OUTPUT",
    title: "Verified Delivery",
    description:
      "Solved schedules persist inside tenant-isolated storage and distribute cleanly across exports and calendars.",
    chips: ["Tenant RLS", "XLSX / PDF / iCal", "Calendar Sync"],
    icon: ShieldCheck,
  },
];

function IngestInspector({ reduceMotion }: { readonly reduceMotion: boolean }) {
  const inputs = [
    { label: "Rooms & Tags", detail: "Capacity · Equipment · Lab flags" },
    { label: "Faculty Shifts", detail: "Arrival windows · Max load · Blocked slots" },
    { label: "Workloads", detail: "Theory · Tutorial · Contiguous lab blocks" },
    { label: "Batch Hierarchy", detail: "Groups · Subgroups · Overlap graph" },
  ];

  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-[1.5fr_auto_1fr] items-center">
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        {inputs.map((item, idx) => (
          <motion.div
            key={item.label}
            initial={reduceMotion ? false : { opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: idx * 0.05, duration: 0.25 }}
            className="rounded-lg border border-border bg-background/90 p-3"
          >
            <p className="text-xs font-semibold text-foreground">{item.label}</p>
            <p className="mt-0.5 text-[11px] text-muted-foreground">{item.detail}</p>
          </motion.div>
        ))}
      </div>

      <ArrowRight aria-hidden="true" className="hidden lg:block size-5 text-primary/70" />

      <div className="rounded-lg border border-primary/30 bg-primary/[0.06] p-4 text-center">
        <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-primary">
          Encoded Model
        </p>
        <p className="mt-1.5 text-lg font-semibold tracking-tight text-foreground tabular-nums">
          x[f, w, r, d, s] ∈ &#123;0, 1&#125;
        </p>
        <p className="mt-1 text-[11px] text-muted-foreground">
          Pruned boolean assignments across faculty, workload, room, day, and slot.
        </p>
      </div>
    </div>
  );
}

function SolveInspector({ reduceMotion }: { readonly reduceMotion: boolean }) {
  const hardRules = [
    "Zero room, faculty, or batch clashes",
    "Contiguous multi-hour lab locking",
    "Per-day excluded lunch channel",
    "Individual shift & availability bounds",
  ];
  const softGoals = [
    { label: "Compact student days", weight: 78 },
    { label: "Balanced daily faculty load", weight: 64 },
    { label: "Preferred period bias", weight: 52 },
  ];

  return (
    <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
      <div className="rounded-lg border border-border bg-background/90 p-3.5 space-y-2">
        <p className="inline-flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.14em] text-emerald-700 dark:text-emerald-400">
          <CheckCircle2 className="size-3.5" />
          Hard Constraints (Strictly Enforced)
        </p>
        <ul className="space-y-1.5">
          {hardRules.map((rule, idx) => (
            <motion.li
              key={rule}
              initial={reduceMotion ? false : { opacity: 0, x: -6 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: idx * 0.05, duration: 0.24 }}
              className="flex items-center gap-2 text-xs text-foreground"
            >
              <span className="size-1.5 shrink-0 rounded-full bg-emerald-500" />
              {rule}
            </motion.li>
          ))}
        </ul>
      </div>

      <div className="rounded-lg border border-border bg-background/90 p-3.5 space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <p className="inline-flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.14em] text-primary">
            <SlidersHorizontal className="size-3.5" />
            Soft Objectives (Weighted)
          </p>
          <span className="rounded bg-amber-500/12 px-1.5 py-0.5 text-[9px] font-semibold text-amber-700 dark:text-amber-300">
            Ghost Fallback
          </span>
        </div>
        <div className="space-y-2">
          {softGoals.map((goal, idx) => (
            <div key={goal.label} className="space-y-1">
              <div className="flex items-center justify-between text-[11px]">
                <span className="font-medium text-foreground">{goal.label}</span>
                <span className="text-muted-foreground">Configurable</span>
              </div>
              <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
                <motion.div
                  initial={reduceMotion ? false : { width: 0 }}
                  animate={{ width: `${goal.weight}%` }}
                  transition={{ delay: 0.1 + idx * 0.07, duration: 0.45, ease: "easeOut" }}
                  className="h-full rounded-full bg-primary"
                />
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

function DeliverInspector({ reduceMotion }: { readonly reduceMotion: boolean }) {
  const outputs = [
    {
      icon: Lock,
      title: "Row-Level Persistence",
      detail: "Scoped per institution with version history snapshots",
      tone: "bg-primary/12 text-primary",
    },
    {
      icon: Download,
      title: "Multi-Format Exports",
      detail: "Excel workbooks, printable PDFs, and CSV sheets",
      tone: "bg-emerald-500/12 text-emerald-600 dark:text-emerald-400",
    },
    {
      icon: CalendarRange,
      title: "Calendar Distribution",
      detail: "Universal iCal (.ics) feeds and Google Calendar sync",
      tone: "bg-amber-500/12 text-amber-600 dark:text-amber-400",
    },
  ];

  return (
    <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
      {outputs.map(({ icon: Icon, title, detail, tone }, idx) => (
        <motion.div
          key={title}
          initial={reduceMotion ? false : { opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: idx * 0.06, duration: 0.25 }}
          className="flex items-start gap-3 rounded-lg border border-border bg-background/90 p-3.5"
        >
          <span className={`flex size-8 shrink-0 items-center justify-center rounded-lg ${tone}`}>
            <Icon className="size-4" />
          </span>
          <div className="min-w-0 leading-tight">
            <p className="text-xs font-semibold text-foreground">{title}</p>
            <p className="mt-1 text-[11px] leading-snug text-muted-foreground">{detail}</p>
          </div>
        </motion.div>
      ))}
    </div>
  );
}

function StageBorderTrace({
  active,
  paused,
}: {
  readonly active: boolean;
  readonly paused: boolean;
}) {
  if (!active) return null;
  return (
    <>
      {/* Razor-sharp 1.5px perimeter conic beam (pure GPU mask, zero SVG stretch) */}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 rounded-xl overflow-hidden"
        style={{
          padding: "1.5px",
          WebkitMask:
            "linear-gradient(#000 0 0) content-box, linear-gradient(#000 0 0)",
          WebkitMaskComposite: "xor",
          mask: "linear-gradient(#000 0 0) content-box, linear-gradient(#000 0 0)",
          maskComposite: "exclude",
        }}
      >
        <motion.span
          className="absolute -inset-[100%]"
          style={{
            background:
              "conic-gradient(from 0deg, transparent 0deg, transparent 58deg, var(--primary) 88deg, transparent 118deg, transparent 238deg, color-mix(in oklch, var(--primary) 75%, transparent) 268deg, transparent 298deg, transparent 360deg)",
          }}
          animate={paused ? undefined : { rotate: 360 }}
          transition={{ duration: 4.4, repeat: Infinity, ease: "linear" }}
        />
      </span>

      {/* Precision machined corner reticle brackets */}
      {(
        [
          "top-1.5 left-1.5 border-t border-l rounded-tl-[3px]",
          "top-1.5 right-1.5 border-t border-r rounded-tr-[3px]",
          "bottom-1.5 left-1.5 border-b border-l rounded-bl-[3px]",
          "bottom-1.5 right-1.5 border-b border-r rounded-br-[3px]",
        ] as const
      ).map((pos) => (
        <motion.span
          key={pos}
          aria-hidden="true"
          initial={{ opacity: 0, scale: 0.8 }}
          animate={{ opacity: 0.85, scale: 1 }}
          transition={{ duration: 0.25, ease: "easeOut" }}
          className={`pointer-events-none absolute size-2 border-primary ${pos}`}
        />
      ))}

      {/* Subtle auto-advance timer hairline across the bottom inner edge */}
      {!paused && (
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-3 bottom-0 h-[2px] overflow-hidden rounded-full"
        >
          <motion.span
            className="block h-full origin-left bg-primary/55"
            initial={{ scaleX: 0 }}
            animate={{ scaleX: 1 }}
            transition={{ duration: 3.4, ease: "linear" }}
          />
        </span>
      )}
    </>
  );
}

export function IntelligenceEngine() {
  const reduceMotion = usePrefersReducedMotion();
  const [activeIdx, setActiveIdx] = useState(0);
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    if (reduceMotion || paused) return;
    const id = window.setInterval(() => {
      setActiveIdx((prev) => (prev + 1) % STAGES.length);
    }, 3400);
    return () => window.clearInterval(id);
  }, [reduceMotion, paused]);

  const activeStage = STAGES[activeIdx];

  return (
    <section id="intelligence-engine" className="mt-28 scroll-mt-24 relative">
      <div className="text-center mb-12 px-4 max-w-2xl mx-auto">
        <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-primary mb-2">
          Solver Pipeline
        </p>
        <h2 className="text-3xl md:text-4xl font-semibold mb-3 tracking-tight text-foreground">
          The CP-SAT Intelligence Engine
        </h2>
        <p className="text-sm md:text-base text-muted-foreground">
          How ShiftSync transforms institutional rules into conflict-free weekly schedules.
        </p>
      </div>

      <div
        onMouseEnter={() => setPaused(true)}
        onMouseLeave={() => setPaused(false)}
        className="relative mx-auto max-w-6xl overflow-hidden rounded-2xl border border-border bg-card shadow-xs"
      >
        {/* Subtle technical dot-grid backdrop */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 opacity-35 [background-image:radial-gradient(var(--border)_0.85px,transparent_0.85px)] [background-size:16px_16px]"
        />

        {/* Top plate bar */}
        <div className="relative z-10 flex flex-wrap items-center justify-between gap-2 border-b border-border bg-background/80 px-5 py-3 backdrop-blur-xs">
          <div className="flex items-center gap-2 text-xs font-semibold text-foreground">
            <Workflow className="size-3.5 text-primary" />
            <span>Execution Architecture</span>
          </div>
          <span className="text-[11px] font-medium text-muted-foreground">
            Select any stage to inspect details
          </span>
        </div>

        {/* 3-stage interactive pipeline cards + aligned cobalt connector rails */}
        <div className="relative z-10 p-5 sm:p-7">
          <div className="grid grid-cols-1 gap-4 md:grid-cols-[1fr_auto_1fr_auto_1fr] md:items-stretch">
            {STAGES.map((stage, idx) => {
              const Icon = stage.icon;
              const isActive = idx === activeIdx;
              const isPassed = idx < activeIdx;

              return (
                <div key={stage.id} className="contents">
                  <button
                    type="button"
                    onClick={() => setActiveIdx(idx)}
                    onFocus={() => {
                      setPaused(true);
                      setActiveIdx(idx);
                    }}
                    onBlur={() => setPaused(false)}
                    aria-pressed={isActive}
                    className={`relative group flex flex-col rounded-xl border p-5 text-left transition-all duration-300 outline-none focus-visible:ring-2 focus-visible:ring-ring/50 ${
                      isActive
                        ? "border-primary/45 bg-background shadow-sm ring-1 ring-primary/15"
                        : isPassed
                          ? "border-primary/20 bg-background/70 hover:border-primary/35"
                          : "border-border bg-background/60 hover:border-primary/30 hover:bg-background/85"
                    }`}
                  >
                    <StageBorderTrace active={isActive && !reduceMotion} paused={paused} />
                    <div className="mb-4 flex items-center justify-between gap-2">
                      <span
                        className={`flex size-11 items-center justify-center rounded-xl border transition-all duration-300 ${
                          isActive
                            ? "border-primary bg-primary text-primary-foreground shadow-sm shadow-primary/20"
                            : isPassed
                              ? "border-primary/40 bg-primary/12 text-primary"
                              : "border-border bg-card text-muted-foreground group-hover:text-foreground"
                        }`}
                      >
                        <Icon className="size-5" />
                      </span>
                      <span
                        className={`rounded-md px-2 py-0.5 text-[10px] font-semibold tracking-wider tabular-nums ${
                          isActive
                            ? "bg-primary/10 text-primary"
                            : "bg-muted text-muted-foreground"
                        }`}
                      >
                        {stage.number} · {stage.tag}
                      </span>
                    </div>

                    <h3 className="text-base font-semibold tracking-tight text-foreground">
                      {stage.title}
                    </h3>
                    <p className="mt-1.5 text-xs leading-relaxed text-muted-foreground">
                      {stage.description}
                    </p>

                    <div className="mt-auto flex flex-wrap gap-1.5 pt-4">
                      {stage.chips.map((chip) => (
                        <span
                          key={chip}
                          className={`rounded border px-2 py-0.5 text-[10px] font-medium transition-colors ${
                            isActive
                              ? "border-primary/25 bg-accent/60 text-accent-foreground"
                              : "border-border bg-muted/40 text-muted-foreground"
                          }`}
                        >
                          {chip}
                        </span>
                      ))}
                    </div>
                  </button>

                  {/* Sub-pixel centered horizontal connector between stages (desktop) */}
                  {idx < STAGES.length - 1 && (
                    <div
                      aria-hidden="true"
                      className="hidden md:flex w-8 items-center justify-center"
                    >
                      <div className="relative h-[2px] w-full overflow-hidden rounded-full bg-border">
                        <motion.div
                          className="h-full origin-left bg-primary"
                          initial={false}
                          animate={{ scaleX: idx < activeIdx ? 1 : 0 }}
                          transition={{ duration: 0.35, ease: "easeOut" }}
                        />
                        {!reduceMotion && idx === activeIdx && (
                          <motion.span
                            className="absolute top-0 bottom-0 w-5 rounded-full bg-gradient-to-r from-transparent via-primary to-transparent"
                            initial={{ left: "-40%", opacity: 0 }}
                            animate={{ left: ["-40%", "115%"], opacity: [0, 1, 0] }}
                            transition={{ duration: 1.35, repeat: Infinity, ease: "easeInOut" }}
                          />
                        )}
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {/* Fixed-height stage detail inspector (zero layout jump) */}
          <div className="mt-6 rounded-xl border border-border bg-muted/35 p-4 sm:p-5">
            <div className="mb-3 flex items-center justify-between gap-2">
              <span className="text-[11px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
                Inside Stage {activeStage.number} · {activeStage.title}
              </span>
              <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-primary">
                <span className="size-1.5 rounded-full bg-primary" />
                {paused ? "Paused" : "Interactive Loop"}
              </span>
            </div>

            <div className="min-h-[176px] md:h-[158px] flex items-center">
              <AnimatePresence mode="wait">
                <motion.div
                  key={activeStage.id}
                  initial={reduceMotion ? false : { opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={reduceMotion ? undefined : { opacity: 0, y: -6 }}
                  transition={{ duration: 0.22, ease: "easeOut" }}
                  className="w-full"
                >
                  {activeIdx === 0 && <IngestInspector reduceMotion={reduceMotion} />}
                  {activeIdx === 1 && <SolveInspector reduceMotion={reduceMotion} />}
                  {activeIdx === 2 && <DeliverInspector reduceMotion={reduceMotion} />}
                </motion.div>
              </AnimatePresence>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
