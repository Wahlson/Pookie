"use client";

import { useMemo, useState } from "react";
import { useCockpit } from "@/lib/store";
import { SEED_FIRMS } from "@/lib/mockFirms";
import { draftColdEmail } from "@/lib/drafter";

export function OutreachPanel() {
  const { profile, drafts, setDraft, addApplication, applications } = useCockpit();
  const [openId, setOpenId] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [copied, setCopied] = useState<string | null>(null);

  const firms = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return SEED_FIRMS;
    return SEED_FIRMS.filter(
      (f) =>
        f.name.toLowerCase().includes(q) ||
        f.industry.toLowerCase().includes(q) ||
        f.hq.toLowerCase().includes(q)
    );
  }, [query]);

  const trackedNames = new Set(applications.map((a) => a.company.toLowerCase()));

  function ensureDraft(firmId: string): string {
    if (drafts[firmId]) return drafts[firmId];
    const firm = SEED_FIRMS.find((f) => f.id === firmId)!;
    const text = draftColdEmail(firm, profile);
    setDraft(firmId, text);
    return text;
  }

  function startDraft(firmId: string) {
    setOpenId(firmId);
    ensureDraft(firmId);
  }

  function copy(text: string, key: string) {
    navigator.clipboard?.writeText(text);
    setCopied(key);
    setTimeout(() => setCopied(null), 1200);
  }

  function trackFirm(firmId: string) {
    const firm = SEED_FIRMS.find((f) => f.id === firmId)!;
    if (trackedNames.has(firm.name.toLowerCase())) return;
    addApplication({
      company: firm.name,
      title: "Speculative outreach",
      location: firm.hq,
      source: "outreach",
      stage: "drafting",
      notes: firm.why,
      url: firm.website,
      draft: ensureDraft(firmId),
    });
  }

  return (
    <section className="panel flex flex-col h-full min-h-0">
      <header className="panel-header">
        <div className="flex items-center gap-2">
          <span className="panel-title">03 · Cold outreach</span>
          <span className="chip">no open role · draft on click</span>
        </div>
        <input
          className="input !py-1 !text-xs w-44"
          placeholder="filter firms…"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
      </header>

      <div className="scroll-y flex-1 p-3 space-y-2">
        {firms.map((f) => {
          const isOpen = openId === f.id;
          const tracked = trackedNames.has(f.name.toLowerCase());
          return (
            <div
              key={f.id}
              className="rounded-xl border border-ink-700 bg-ink-800/40 hover:border-ink-600 transition"
            >
              <div className="p-3 flex items-start gap-3">
                <div className="h-10 w-10 shrink-0 rounded-lg border border-ink-600 bg-ink-900 flex items-center justify-center font-semibold text-accent-400">
                  {f.name.slice(0, 2).toUpperCase()}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-baseline gap-2 flex-wrap">
                    <div className="font-semibold text-gray-100">{f.name}</div>
                    <span className="text-xs text-ink-500">{f.industry}</span>
                  </div>
                  <div className="text-xs text-ink-500 mt-0.5">{f.hq}</div>
                  <div className="text-xs text-ink-500 mt-1">
                    <span className="text-accent-400">angle:</span> {f.why}
                  </div>
                  {f.contact && (
                    <div className="text-xs text-ink-500 mt-1">
                      target: <span className="text-gray-200">{f.contact.name}</span>{" "}
                      <span className="text-ink-500">· {f.contact.role}</span>
                    </div>
                  )}
                </div>
                <div className="flex flex-col items-end gap-1.5">
                  <a
                    className="btn !py-1 !text-xs"
                    href={f.website}
                    target="_blank"
                    rel="noreferrer"
                  >
                    Site ↗
                  </a>
                  <button
                    className="btn-primary !py-1 !text-xs"
                    onClick={() => startDraft(f.id)}
                  >
                    {drafts[f.id] ? "Edit draft" : "Draft email"}
                  </button>
                  <button
                    className={tracked ? "btn !py-1 !text-xs opacity-60" : "btn !py-1 !text-xs"}
                    disabled={tracked}
                    onClick={() => trackFirm(f.id)}
                  >
                    {tracked ? "Tracked" : "Track"}
                  </button>
                </div>
              </div>

              {isOpen && (
                <div className="border-t border-ink-700 p-3 space-y-2">
                  <div className="flex items-center justify-between">
                    <div className="text-[10px] uppercase tracking-wider text-ink-500">
                      Draft · personalised from your CV + intake
                    </div>
                    <div className="flex gap-2">
                      <button
                        className="btn !py-1 !text-xs"
                        onClick={() => {
                          const firm = SEED_FIRMS.find((x) => x.id === f.id)!;
                          setDraft(f.id, draftColdEmail(firm, profile));
                        }}
                      >
                        Regenerate
                      </button>
                      <button
                        className="btn !py-1 !text-xs"
                        onClick={() => copy(drafts[f.id] ?? "", f.id)}
                      >
                        {copied === f.id ? "Copied" : "Copy"}
                      </button>
                    </div>
                  </div>
                  <textarea
                    className="textarea h-64"
                    value={drafts[f.id] ?? ""}
                    onChange={(e) => setDraft(f.id, e.target.value)}
                  />
                </div>
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
}
