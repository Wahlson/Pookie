"use client";

import { create } from "zustand";
import { persist, createJSONStorage } from "zustand/middleware";
import type {
  Application,
  ApplicationStage,
  ChatMessage,
  Profile,
} from "./types";

const DEFAULT_PROFILE: Profile = {
  cvText: "",
  cvFileName: "",
  roles: [],
  locations: [],
  remote: "any",
  seniority: "any",
  minSalary: 0,
  skills: [],
  industries: [],
  notes: "",
};

type IntakeStep =
  | "roles"
  | "locations"
  | "remote"
  | "salary"
  | "industries"
  | "notes"
  | "done";

const INTAKE_QUESTIONS: Record<Exclude<IntakeStep, "done">, string> = {
  roles:
    "Welcome to the cockpit. Drop your CV above whenever you're ready. First — what kind of roles are you targeting? (e.g. Product Manager, Senior Engineer, Strategy)",
  locations:
    "Got it. Which cities or regions are you open to? (e.g. London, Berlin, Remote EU)",
  remote: "Remote, hybrid, onsite, or any?",
  salary: "Minimum salary you'd seriously consider? Use a number — e.g. 95000.",
  industries:
    "Any industries you want to focus on? (e.g. Fintech, AI, Climate, SaaS) — comma separated, or 'skip'.",
  notes:
    "Last one: anything else I should weight when scoring fit? Mission, stage, must-haves, deal-breakers. Type 'done' to finish.",
};

type Store = {
  profile: Profile;
  intakeStep: IntakeStep;
  chat: ChatMessage[];
  applications: Application[];
  drafts: Record<string, string>; // firmId or jobId -> draft
  liveTickHz: number;

  setCv: (text: string, fileName: string) => void;
  resetIntake: () => void;
  sendChat: (text: string) => void;

  setProfile: (patch: Partial<Profile>) => void;

  upsertApplication: (a: Partial<Application> & { id: string }) => void;
  addApplication: (a: Omit<Application, "id" | "createdAt" | "updatedAt">) => string;
  moveApplication: (id: string, stage: ApplicationStage) => void;
  removeApplication: (id: string) => void;

  setDraft: (key: string, draft: string) => void;
};

function uid(prefix = ""): string {
  return prefix + Math.random().toString(36).slice(2, 10);
}

function pushAssistant(chat: ChatMessage[], text: string): ChatMessage[] {
  return [...chat, { id: uid("m-"), role: "assistant", text, ts: Date.now() }];
}

function nextStep(step: IntakeStep): IntakeStep {
  const order: IntakeStep[] = [
    "roles",
    "locations",
    "remote",
    "salary",
    "industries",
    "notes",
    "done",
  ];
  return order[Math.min(order.indexOf(step) + 1, order.length - 1)];
}

function applyAnswer(profile: Profile, step: IntakeStep, answer: string): Profile {
  const a = answer.trim();
  switch (step) {
    case "roles":
      return { ...profile, roles: a.split(",").map((s) => s.trim()).filter(Boolean) };
    case "locations":
      return { ...profile, locations: a.split(",").map((s) => s.trim()).filter(Boolean) };
    case "remote": {
      const lower = a.toLowerCase();
      const r: Profile["remote"] = (["remote", "hybrid", "onsite", "any"] as const).find(
        (x) => lower.includes(x)
      ) ?? "any";
      return { ...profile, remote: r };
    }
    case "salary": {
      const n = parseInt(a.replace(/[^\d]/g, ""), 10);
      return { ...profile, minSalary: isNaN(n) ? 0 : n };
    }
    case "industries":
      if (a.toLowerCase() === "skip") return profile;
      return { ...profile, industries: a.split(",").map((s) => s.trim()).filter(Boolean) };
    case "notes":
      if (a.toLowerCase() === "done") return profile;
      return { ...profile, notes: a };
    default:
      return profile;
  }
}

export const useCockpit = create<Store>()(
  persist(
    (set, get) => ({
      profile: DEFAULT_PROFILE,
      intakeStep: "roles",
      chat: [
        {
          id: uid("m-"),
          role: "assistant",
          text: INTAKE_QUESTIONS.roles,
          ts: Date.now(),
        },
      ],
      applications: [],
      drafts: {},
      liveTickHz: 1,

      setCv: (text, fileName) =>
        set((s) => ({
          profile: { ...s.profile, cvText: text, cvFileName: fileName },
          chat: pushAssistant(
            s.chat,
            `Got your CV (${fileName}, ${text.length.toLocaleString()} chars). Skimming it now — answer the intake questions below and the screener on the right will rank live.`
          ),
        })),

      resetIntake: () =>
        set({
          profile: DEFAULT_PROFILE,
          intakeStep: "roles",
          chat: [
            {
              id: uid("m-"),
              role: "assistant",
              text: INTAKE_QUESTIONS.roles,
              ts: Date.now(),
            },
          ],
        }),

      sendChat: (text) => {
        const { intakeStep, chat, profile } = get();
        const userMsg: ChatMessage = {
          id: uid("m-"),
          role: "user",
          text,
          ts: Date.now(),
        };
        if (intakeStep === "done") {
          set({
            chat: pushAssistant(
              [...chat, userMsg],
              "Profile is locked in. Edit fields directly above if you want to refine — the screener re-ranks instantly."
            ),
          });
          return;
        }
        const nextProfile = applyAnswer(profile, intakeStep, text);
        const step = nextStep(intakeStep);
        const followUp =
          step === "done"
            ? "Locked in. The Live Screener and Outreach panels are now using your profile. Drag jobs into the tracker on the right."
            : INTAKE_QUESTIONS[step];
        set({
          profile: nextProfile,
          intakeStep: step,
          chat: pushAssistant([...chat, userMsg], followUp),
        });
      },

      setProfile: (patch) => set((s) => ({ profile: { ...s.profile, ...patch } })),

      upsertApplication: (a) =>
        set((s) => {
          const existing = s.applications.find((x) => x.id === a.id);
          const now = Date.now();
          if (existing) {
            return {
              applications: s.applications.map((x) =>
                x.id === a.id ? { ...x, ...a, updatedAt: now } : x
              ),
            };
          }
          const fresh: Application = {
            id: a.id,
            company: a.company ?? "",
            title: a.title ?? "",
            location: a.location ?? "",
            source: a.source ?? "manual",
            stage: a.stage ?? "saved",
            fit: a.fit,
            url: a.url,
            notes: a.notes ?? "",
            draft: a.draft,
            createdAt: now,
            updatedAt: now,
          };
          return { applications: [fresh, ...s.applications] };
        }),

      addApplication: (a) => {
        const id = uid("app-");
        const now = Date.now();
        set((s) => ({
          applications: [{ ...a, id, createdAt: now, updatedAt: now }, ...s.applications],
        }));
        return id;
      },

      moveApplication: (id, stage) =>
        set((s) => ({
          applications: s.applications.map((a) =>
            a.id === id ? { ...a, stage, updatedAt: Date.now() } : a
          ),
        })),

      removeApplication: (id) =>
        set((s) => ({ applications: s.applications.filter((a) => a.id !== id) })),

      setDraft: (key, draft) =>
        set((s) => ({ drafts: { ...s.drafts, [key]: draft } })),
    }),
    {
      name: "pookie-cockpit",
      storage: createJSONStorage(() =>
        typeof window === "undefined" ? memoryStorage : window.localStorage
      ),
      partialize: (s) => ({
        profile: s.profile,
        intakeStep: s.intakeStep,
        chat: s.chat,
        applications: s.applications,
        drafts: s.drafts,
      }),
    }
  )
);

const memoryStorage: Storage = {
  length: 0,
  clear: () => {},
  getItem: () => null,
  key: () => null,
  removeItem: () => {},
  setItem: () => {},
};
