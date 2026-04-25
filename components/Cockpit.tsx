"use client";

import { useEffect, useState } from "react";
import { ProfilePanel } from "./ProfilePanel";
import { ScreenerPanel } from "./ScreenerPanel";
import { OutreachPanel } from "./OutreachPanel";
import { TrackerPanel } from "./TrackerPanel";
import { useCockpit } from "@/lib/store";

export function Cockpit() {
  const { applications, profile } = useCockpit();
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);

  return (
    <main className="h-screen w-screen p-3 flex flex-col gap-3">
      <header className="flex items-center justify-between px-2">
        <div className="flex items-center gap-3">
          <div className="h-8 w-8 rounded-lg bg-gradient-to-br from-accent-500 to-purple-500 flex items-center justify-center font-bold text-ink-950">
            P
          </div>
          <div>
            <div className="font-semibold tracking-tight text-gray-100">
              Pookie · Job Search Cockpit
            </div>
            <div className="text-xs text-ink-500">
              {mounted
                ? `${applications.length} applications · ${profile.roles.length || "—"} roles · ${profile.locations.length || "—"} locations`
                : "loading…"}
            </div>
          </div>
        </div>
        <div className="hidden md:flex items-center gap-2 text-xs text-ink-500">
          <span className="chip">
            <span className="live-dot" /> live feed
          </span>
          <span className="kbd">⌘K</span>
          <span>persists locally</span>
        </div>
      </header>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-3 flex-1 min-h-0">
        <div className="min-h-0">
          <ProfilePanel />
        </div>
        <div className="min-h-0">
          <ScreenerPanel />
        </div>
        <div className="min-h-0">
          <OutreachPanel />
        </div>
      </div>

      <div className="h-[36%] min-h-[280px]">
        <TrackerPanel />
      </div>
    </main>
  );
}
