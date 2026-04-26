"use client";

import { useEffect, useRef, useState } from "react";
import { useCockpit } from "@/lib/store";
import { extractSkillsFromCv } from "@/lib/scoring";

export function ProfilePanel() {
  const { profile, chat, intakeStep, setCv, sendChat, setProfile, resetIntake } =
    useCockpit();
  const [draft, setDraft] = useState("");
  const [dragging, setDragging] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: "smooth" });
  }, [chat.length]);

  async function readFile(f: File) {
    const text = await f.text();
    setCv(text, f.name);
    const skills = extractSkillsFromCv(text);
    if (skills.length) setProfile({ skills });
  }

  function onDrop(e: React.DragEvent) {
    e.preventDefault();
    setDragging(false);
    const f = e.dataTransfer.files?.[0];
    if (f) readFile(f);
  }

  function submit() {
    const t = draft.trim();
    if (!t) return;
    sendChat(t);
    setDraft("");
  }

  return (
    <section className="panel flex flex-col h-full min-h-0">
      <header className="panel-header">
        <div className="flex items-center gap-2">
          <span className="panel-title">01 · Profile</span>
          <span className="chip">CV + intake</span>
        </div>
        <button className="btn" onClick={resetIntake} title="Reset intake">
          Reset
        </button>
      </header>

      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={onDrop}
        onClick={() => fileRef.current?.click()}
        className={`m-3 cursor-pointer rounded-xl border-2 border-dashed p-4 text-center text-sm transition ${
          dragging
            ? "border-accent-500 bg-accent-600/10 text-accent-400"
            : profile.cvText
            ? "border-ink-600 bg-ink-800/40 text-ink-500"
            : "border-ink-600 bg-ink-800/40 text-ink-500 hover:border-accent-500/60 hover:text-accent-400"
        }`}
      >
        {profile.cvText ? (
          <div>
            <div className="text-gray-200 font-medium">
              {profile.cvFileName || "CV uploaded"}
            </div>
            <div className="text-xs text-ink-500 mt-1">
              {profile.cvText.length.toLocaleString()} chars · click to replace
            </div>
          </div>
        ) : (
          <div>
            <div className="text-gray-200 font-medium">Drop your CV here</div>
            <div className="text-xs text-ink-500 mt-1">
              .txt / .md / paste — or click to browse
            </div>
          </div>
        )}
        <input
          ref={fileRef}
          type="file"
          accept=".txt,.md,.markdown,.text,text/*"
          className="hidden"
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) readFile(f);
          }}
        />
      </div>

      <div className="px-3 grid grid-cols-2 gap-2">
        <Field
          label="Roles"
          value={profile.roles.join(", ")}
          onChange={(v) =>
            setProfile({ roles: v.split(",").map((s) => s.trim()).filter(Boolean) })
          }
          placeholder="Product, Strategy"
        />
        <Field
          label="Locations"
          value={profile.locations.join(", ")}
          onChange={(v) =>
            setProfile({ locations: v.split(",").map((s) => s.trim()).filter(Boolean) })
          }
          placeholder="London, Remote EU"
        />
        <div>
          <label className="text-[10px] uppercase tracking-wider text-ink-500">Remote</label>
          <select
            className="select mt-1"
            value={profile.remote}
            onChange={(e) =>
              setProfile({ remote: e.target.value as typeof profile.remote })
            }
          >
            <option value="any">any</option>
            <option value="remote">remote</option>
            <option value="hybrid">hybrid</option>
            <option value="onsite">onsite</option>
          </select>
        </div>
        <div>
          <label className="text-[10px] uppercase tracking-wider text-ink-500">Min salary</label>
          <input
            className="input mt-1"
            inputMode="numeric"
            value={profile.minSalary || ""}
            onChange={(e) =>
              setProfile({ minSalary: parseInt(e.target.value.replace(/\D/g, ""), 10) || 0 })
            }
            placeholder="95000"
          />
        </div>
      </div>

      <div className="mt-3 flex-1 min-h-0 flex flex-col border-t border-ink-700">
        <div ref={scrollRef} className="scroll-y flex-1 px-3 py-3 space-y-2">
          {chat.map((m) => (
            <div
              key={m.id}
              className={`max-w-[90%] rounded-2xl px-3 py-2 text-sm ${
                m.role === "assistant"
                  ? "bg-ink-800/80 text-gray-200"
                  : "ml-auto bg-accent-600/20 text-accent-400 border border-accent-500/30"
              }`}
            >
              {m.text}
            </div>
          ))}
        </div>
        <div className="border-t border-ink-700 p-2 flex gap-2">
          <input
            className="input"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") submit();
            }}
            placeholder={
              intakeStep === "done"
                ? "Profile locked. Type to chat anyway…"
                : "Type your answer…"
            }
          />
          <button className="btn-primary" onClick={submit}>
            Send
          </button>
        </div>
      </div>
    </section>
  );
}

function Field({
  label,
  value,
  onChange,
  placeholder,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
}) {
  return (
    <div>
      <label className="text-[10px] uppercase tracking-wider text-ink-500">{label}</label>
      <input
        className="input mt-1"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
      />
    </div>
  );
}
