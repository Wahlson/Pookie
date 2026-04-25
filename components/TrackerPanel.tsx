"use client";

import { useState } from "react";
import { useCockpit } from "@/lib/store";
import type { Application, ApplicationStage } from "@/lib/types";

const STAGES: { key: ApplicationStage; label: string; tone: string }[] = [
  { key: "saved", label: "Saved", tone: "border-ink-600 text-ink-500" },
  { key: "drafting", label: "Drafting", tone: "border-accent-500/40 text-accent-400" },
  { key: "applied", label: "Applied", tone: "border-accent-500/60 text-accent-400" },
  { key: "interview", label: "Interview", tone: "border-signal-amber/50 text-signal-amber" },
  { key: "offer", label: "Offer", tone: "border-signal-green/60 text-signal-green" },
  { key: "rejected", label: "Rejected", tone: "border-signal-red/40 text-signal-red" },
];

export function TrackerPanel() {
  const { applications, moveApplication, removeApplication, upsertApplication, addApplication } =
    useCockpit();
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const [dropTarget, setDropTarget] = useState<ApplicationStage | null>(null);
  const [openId, setOpenId] = useState<string | null>(null);

  function onDrop(stage: ApplicationStage) {
    if (draggingId) {
      moveApplication(draggingId, stage);
    }
    setDraggingId(null);
    setDropTarget(null);
  }

  const counts = STAGES.reduce<Record<string, number>>((acc, s) => {
    acc[s.key] = applications.filter((a) => a.stage === s.key).length;
    return acc;
  }, {});

  return (
    <section className="panel flex flex-col h-full min-h-0">
      <header className="panel-header">
        <div className="flex items-center gap-2">
          <span className="panel-title">04 · Application board</span>
          <span className="chip">{applications.length} total</span>
          <span className="chip">drag between columns</span>
        </div>
        <button
          className="btn !text-xs"
          onClick={() =>
            addApplication({
              company: "New target",
              title: "Untitled role",
              location: "",
              source: "manual",
              stage: "saved",
              notes: "",
            })
          }
        >
          + Manual
        </button>
      </header>

      <div className="flex-1 min-h-0 grid grid-cols-6 gap-2 p-2 scroll-y">
        {STAGES.map((s) => {
          const items = applications.filter((a) => a.stage === s.key);
          const isTarget = dropTarget === s.key;
          return (
            <div
              key={s.key}
              onDragOver={(e) => {
                e.preventDefault();
                setDropTarget(s.key);
              }}
              onDragLeave={() => setDropTarget((t) => (t === s.key ? null : t))}
              onDrop={() => onDrop(s.key)}
              className={`flex flex-col rounded-xl border ${s.tone} bg-ink-800/30 p-2 min-h-0 ${
                isTarget ? "ring-2 ring-accent-500" : ""
              }`}
            >
              <div className="flex items-center justify-between px-1 pb-2 text-[10px] uppercase tracking-wider">
                <span>{s.label}</span>
                <span className="text-ink-500">{counts[s.key]}</span>
              </div>
              <div className="scroll-y flex-1 space-y-1.5">
                {items.length === 0 && (
                  <div className="text-[11px] text-ink-500 text-center py-6 border border-dashed border-ink-700 rounded-lg">
                    drop here
                  </div>
                )}
                {items.map((a) => (
                  <Card
                    key={a.id}
                    app={a}
                    isOpen={openId === a.id}
                    onOpen={() => setOpenId(openId === a.id ? null : a.id)}
                    onDragStart={() => setDraggingId(a.id)}
                    onUpdate={(patch) => upsertApplication({ id: a.id, ...patch })}
                    onRemove={() => removeApplication(a.id)}
                  />
                ))}
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}

function Card({
  app,
  isOpen,
  onOpen,
  onDragStart,
  onUpdate,
  onRemove,
}: {
  app: Application;
  isOpen: boolean;
  onOpen: () => void;
  onDragStart: () => void;
  onUpdate: (patch: Partial<Application>) => void;
  onRemove: () => void;
}) {
  const fitTone =
    app.fit == null
      ? "text-ink-500 border-ink-600"
      : app.fit >= 75
      ? "text-signal-green border-signal-green/40"
      : app.fit >= 50
      ? "text-signal-amber border-signal-amber/40"
      : "text-signal-red border-signal-red/40";

  return (
    <div
      draggable
      onDragStart={onDragStart}
      className={`group rounded-lg border border-ink-700 bg-ink-900/70 p-2 cursor-grab active:cursor-grabbing hover:border-accent-500/50 transition ${
        isOpen ? "border-accent-500/60" : ""
      }`}
    >
      <div className="flex items-start gap-2">
        <div className="flex-1 min-w-0">
          <div className="text-xs font-semibold text-gray-100 truncate">{app.company}</div>
          <div className="text-[11px] text-ink-500 truncate">{app.title}</div>
          <div className="text-[10px] text-ink-500 truncate">{app.location}</div>
        </div>
        {app.fit != null && (
          <div className={`shrink-0 rounded-md border px-1.5 py-0.5 text-[10px] font-mono ${fitTone}`}>
            {app.fit}
          </div>
        )}
      </div>
      <div className="mt-1.5 flex items-center justify-between text-[10px] text-ink-500">
        <span className="capitalize">{app.source}</span>
        <span>{relTime(app.updatedAt)}</span>
      </div>
      <div className="mt-1.5 flex gap-1">
        <button className="btn !py-0.5 !text-[10px] flex-1" onClick={onOpen}>
          {isOpen ? "Hide" : "Open"}
        </button>
        {app.url && (
          <a
            className="btn !py-0.5 !text-[10px]"
            href={app.url}
            target="_blank"
            rel="noreferrer"
            onClick={(e) => e.stopPropagation()}
          >
            ↗
          </a>
        )}
        <button
          className="btn !py-0.5 !text-[10px]"
          onClick={(e) => {
            e.stopPropagation();
            onRemove();
          }}
          title="Remove"
        >
          ✕
        </button>
      </div>

      {isOpen && (
        <div className="mt-2 space-y-1.5">
          <input
            className="input !py-1 !text-xs"
            value={app.company}
            onChange={(e) => onUpdate({ company: e.target.value })}
            placeholder="Company"
          />
          <input
            className="input !py-1 !text-xs"
            value={app.title}
            onChange={(e) => onUpdate({ title: e.target.value })}
            placeholder="Role"
          />
          <input
            className="input !py-1 !text-xs"
            value={app.location}
            onChange={(e) => onUpdate({ location: e.target.value })}
            placeholder="Location"
          />
          <textarea
            className="textarea !text-xs h-20"
            value={app.notes}
            onChange={(e) => onUpdate({ notes: e.target.value })}
            placeholder="Notes — recruiter, dates, follow-ups…"
          />
          {app.draft && (
            <details className="text-[11px]">
              <summary className="cursor-pointer text-accent-400">view draft</summary>
              <textarea
                className="textarea !text-xs h-32 mt-1"
                value={app.draft}
                onChange={(e) => onUpdate({ draft: e.target.value })}
              />
            </details>
          )}
        </div>
      )}
    </div>
  );
}

function relTime(ts: number): string {
  const diff = Date.now() - ts;
  const s = Math.floor(diff / 1000);
  if (s < 60) return `${s}s`;
  const m = Math.floor(s / 60);
  if (m < 60) return `${m}m`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h`;
  const d = Math.floor(h / 24);
  return `${d}d`;
}
