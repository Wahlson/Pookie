"use client";

import { useEffect, useMemo, useState } from "react";
import { useCockpit } from "@/lib/store";
import { SEED_JOBS } from "@/lib/mockJobs";
import { scoreFit } from "@/lib/scoring";
import { draftApplication } from "@/lib/drafter";
import type { Job } from "@/lib/types";

export function ScreenerPanel() {
  const { profile, applications, addApplication, setDraft } = useCockpit();
  const [jobs, setJobs] = useState<Job[]>(SEED_JOBS);
  const [pulse, setPulse] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [minFit, setMinFit] = useState(0);
  const [openId, setOpenId] = useState<string | null>(null);

  // Live feed: every ~6s nudge "postedHoursAgo" down or inject a new job.
  useEffect(() => {
    const t = setInterval(() => {
      setJobs((prev) => {
        const updated = prev.map((j) => ({
          ...j,
          postedHoursAgo: Math.max(0, j.postedHoursAgo - 1),
        }));
        if (Math.random() < 0.35) {
          const seed = SEED_JOBS[Math.floor(Math.random() * SEED_JOBS.length)];
          const fresh: Job = {
            ...seed,
            id: "live-" + Math.random().toString(36).slice(2, 8),
            postedHoursAgo: 0,
            title: seed.title + (Math.random() < 0.5 ? " (II)" : ""),
          };
          setPulse(fresh.id);
          setTimeout(() => setPulse(null), 1800);
          return [fresh, ...updated].slice(0, 30);
        }
        return updated;
      });
    }, 6000);
    return () => clearInterval(t);
  }, []);

  const ranked = useMemo(() => {
    const q = query.trim().toLowerCase();
    return jobs
      .map((j) => ({ job: j, fit: scoreFit(j, profile) }))
      .filter(({ job, fit }) => {
        if (fit.score < minFit) return false;
        if (!q) return true;
        return (
          job.title.toLowerCase().includes(q) ||
          job.company.toLowerCase().includes(q) ||
          job.location.toLowerCase().includes(q) ||
          job.tags.some((t) => t.includes(q))
        );
      })
      .sort((a, b) => b.fit.score - a.fit.score);
  }, [jobs, profile, query, minFit]);

  const trackedIds = new Set(applications.map((a) => a.url).filter(Boolean));

  function track(j: Job, fit: number) {
    if (trackedIds.has(j.url)) return;
    addApplication({
      company: j.company,
      title: j.title,
      location: j.location,
      source: "screener",
      stage: "saved",
      fit,
      url: j.url,
      notes: "",
      draft: draftApplication(j, profile),
    });
  }

  return (
    <section className="panel flex flex-col h-full min-h-0">
      <header className="panel-header">
        <div className="flex items-center gap-2">
          <span className="panel-title">02 · Live screener</span>
          <span className="chip">
            <span className="live-dot" /> live
          </span>
          <span className="chip">{ranked.length} ranked</span>
        </div>
        <div className="flex items-center gap-2">
          <input
            className="input !py-1 !text-xs w-40"
            placeholder="filter…"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
          <label className="text-[10px] uppercase tracking-wider text-ink-500">
            min fit {minFit}%
          </label>
          <input
            type="range"
            min={0}
            max={100}
            value={minFit}
            onChange={(e) => setMinFit(parseInt(e.target.value))}
            className="accent-accent-500"
          />
        </div>
      </header>

      <div className="scroll-y flex-1 p-3 space-y-2">
        {ranked.length === 0 && (
          <div className="text-center text-sm text-ink-500 py-12">
            No jobs match. Loosen filters or refine your profile.
          </div>
        )}
        {ranked.map(({ job, fit }) => {
          const isOpen = openId === job.id;
          const isPulse = pulse === job.id;
          const tracked = trackedIds.has(job.url);
          return (
            <div
              key={job.id}
              className={`rounded-xl border p-3 transition ${
                isPulse
                  ? "border-signal-green/60 bg-signal-green/5"
                  : "border-ink-700 bg-ink-800/40 hover:border-ink-600"
              }`}
            >
              <div className="flex items-start gap-3">
                <FitDial score={fit.score} />
                <div className="flex-1 min-w-0">
                  <div className="flex items-baseline gap-2 flex-wrap">
                    <div className="font-semibold text-gray-100 truncate">{job.title}</div>
                    <div className="text-sm text-ink-500">@ {job.company}</div>
                  </div>
                  <div className="mt-0.5 text-xs text-ink-500 flex flex-wrap gap-x-2 gap-y-1">
                    <span>{job.location}</span>
                    <span>·</span>
                    <span>{job.remote}</span>
                    {job.salary && <><span>·</span><span>{job.salary}</span></>}
                    <span>·</span>
                    <span>
                      {job.postedHoursAgo === 0 ? "just now" : `${job.postedHoursAgo}h ago`}
                    </span>
                    <span>·</span>
                    <span>{job.source}</span>
                  </div>
                  {fit.reasons.length > 0 && (
                    <div className="mt-1.5 text-xs text-ink-500">
                      <span className="text-accent-400">why fit:</span> {fit.reasons.join(" · ")}
                    </div>
                  )}
                  <div className="mt-2 flex flex-wrap gap-1">
                    {job.tags.map((t) => (
                      <span
                        key={t}
                        className={`text-[10px] uppercase tracking-wide rounded px-1.5 py-0.5 ${
                          fit.matched.includes(t)
                            ? "bg-accent-600/20 text-accent-400 border border-accent-500/40"
                            : "bg-ink-800 text-ink-500 border border-ink-700"
                        }`}
                      >
                        {t}
                      </span>
                    ))}
                  </div>
                </div>
                <div className="flex flex-col items-end gap-1.5">
                  <a className="btn !py-1 !text-xs" href={job.url} target="_blank" rel="noreferrer">
                    Open ↗
                  </a>
                  <button
                    className={tracked ? "btn !py-1 !text-xs opacity-60" : "btn-primary !py-1 !text-xs"}
                    disabled={tracked}
                    onClick={() => track(job, fit.score)}
                  >
                    {tracked ? "Tracked" : "Track"}
                  </button>
                  <button
                    className="btn !py-1 !text-xs"
                    onClick={() => setOpenId(isOpen ? null : job.id)}
                  >
                    {isOpen ? "Hide" : "Details"}
                  </button>
                </div>
              </div>

              {isOpen && (
                <div className="mt-3 border-t border-ink-700 pt-3 grid grid-cols-2 gap-3">
                  <div className="text-sm text-ink-500 leading-relaxed col-span-2">
                    {job.description}
                  </div>
                  <FitBar label="Keywords" v={fit.keyword} />
                  <FitBar label="Role" v={fit.role} />
                  <FitBar label="Location" v={fit.location} />
                  <FitBar label="Remote" v={fit.remote} />
                  <FitBar label="Salary" v={fit.salary} />
                  <FitBar label="Total" v={fit.score} bold />
                </div>
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
}

function FitDial({ score }: { score: number }) {
  const tone =
    score >= 75
      ? "text-signal-green border-signal-green/40 bg-signal-green/10"
      : score >= 50
      ? "text-signal-amber border-signal-amber/40 bg-signal-amber/10"
      : "text-signal-red border-signal-red/40 bg-signal-red/10";
  return (
    <div
      className={`shrink-0 h-12 w-12 rounded-xl border ${tone} flex flex-col items-center justify-center font-semibold`}
    >
      <div className="text-base leading-none">{score}</div>
      <div className="text-[9px] uppercase tracking-widest opacity-70">fit</div>
    </div>
  );
}

function FitBar({ label, v, bold }: { label: string; v: number; bold?: boolean }) {
  return (
    <div>
      <div className="flex justify-between text-[10px] uppercase tracking-wider text-ink-500">
        <span>{label}</span>
        <span className={bold ? "text-accent-400 font-semibold" : ""}>{v}%</span>
      </div>
      <div className="mt-1 h-1.5 rounded fit-bar-bg overflow-hidden">
        <div
          className={`h-full ${bold ? "bg-accent-500" : "bg-accent-600/60"}`}
          style={{ width: `${v}%` }}
        />
      </div>
    </div>
  );
}
