# Pookie · Job Search Cockpit

A four-panel cockpit for an end-to-end job hunt:

1. **Profile** — drop in your CV, then a chat-style intake captures roles, locations, remote preference, salary floor, target industries, and notes. Everything persists in `localStorage`.
2. **Live Screener** — a continuously-refreshing job feed (mocked) ranked by fit %. Each card shows why it scored that way (keyword overlap, role match, location, remote, salary). Click *Track* to send it to the application board with a pre-drafted application letter.
3. **Cold Outreach** — firms with no open roles. Click *Draft email* and a personalised cold pitch is generated from your CV and intake. Edit, copy, or push to the tracker.
4. **Application Board** — kanban (Saved → Drafting → Applied → Interview → Offer → Rejected) with drag-and-drop, inline editing, and per-card draft/notes.

## Run

```bash
npm install
npm run dev
```

Then open <http://localhost:3000>.

## Stack

- Next.js 14 (App Router) · React 18 · TypeScript
- TailwindCSS for styling
- Zustand (with `persist`) for state + localStorage
- No backend required. Mock data lives in `lib/mockJobs.ts` and `lib/mockFirms.ts`.

## Where to plug in real intelligence

The fit scorer (`lib/scoring.ts`) and email drafter (`lib/drafter.ts`) are deterministic so the app runs offline. To upgrade:

- Swap `scoreFit` for a call to the Anthropic / OpenAI API that takes the CV + job description and returns a JSON `{score, reasons}`.
- Swap `draftColdEmail` / `draftApplication` for an LLM call that conditions on the full CV.
- Replace `SEED_JOBS` with a real source (Greenhouse Job Board API per company, LinkedIn scrape, an aggregator, etc.) — the rest of the UI is source-agnostic as long as objects match the `Job` shape in `lib/types.ts`.
