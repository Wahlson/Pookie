import type { Firm, Job, Profile } from "./types";

function firstLine(cv: string): string {
  const m = cv.split(/\n/).map((l) => l.trim()).find((l) => l.length > 0);
  return m ?? "";
}

function nameFromCv(cv: string): string {
  const first = firstLine(cv);
  if (first && first.length < 60 && !/[@:]/.test(first)) return first;
  return "[Your Name]";
}

function topSkills(p: Profile, n = 4): string {
  const list = p.skills.length ? p.skills : p.industries;
  return list.slice(0, n).join(", ") || "the things I care about";
}

function rolePhrase(p: Profile): string {
  if (p.roles.length === 0) return "a role";
  if (p.roles.length === 1) return `a ${p.roles[0]} role`;
  return `${p.roles.slice(0, -1).join(", ")} or ${p.roles.slice(-1)} roles`;
}

export function draftColdEmail(firm: Firm, p: Profile): string {
  const me = nameFromCv(p.cvText);
  const skills = topSkills(p);
  const role = rolePhrase(p);
  const contact = firm.contact?.name?.split(" ")[0] ?? "team";
  const where = p.locations[0] ? ` (based in ${p.locations[0]})` : "";

  return `Subject: ${role.charAt(0).toUpperCase() + role.slice(1)} at ${firm.name} — speculative

Hi ${contact},

I have been following ${firm.name} closely — ${firm.why.toLowerCase()}

I'm ${me}${where}, and over the last few years I've been deep in ${skills}. I'm not applying to a posted role; I'm reaching out because I think the next 12 months at ${firm.name} are exactly the kind of problem I want to be in the room for.

Three quick reasons I'd be useful:
  1. ${p.industries[0] ? `Direct context in ${p.industries[0]}.` : "Strong commercial instinct paired with technical depth."}
  2. ${p.skills[0] ? `Hands-on with ${p.skills.slice(0, 3).join(", ")}.` : "Comfortable going from strategy to shipped product."}
  3. ${p.notes ? p.notes.split(/[.\n]/)[0].trim() : "I move fast and like ambiguity."}

Happy to send across a CV and a one-pager on where I think ${firm.name} could compound faster. If now isn't the right time, no pressure — would still love to stay on your radar.

Best,
${me}
`;
}

export function draftApplication(job: Job, p: Profile): string {
  const me = nameFromCv(p.cvText);
  const skills = topSkills(p, 5);
  return `Subject: Application — ${job.title} at ${job.company}

Hi ${job.company} team,

I'm applying for the ${job.title} role (${job.location}). Quick note before the formal CV:

Why I'm a fit:
  • ${p.skills[0] ? `Direct experience with ${p.skills.slice(0, 4).join(", ")}.` : "Track record of shipping in similar environments."}
  • ${p.industries[0] ? `${p.industries[0]} domain context.` : "Commercial instinct paired with operational rigour."}
  • ${p.notes ? p.notes.split(/[.\n]/)[0].trim() : "I move quickly, and I close loops."}

Why ${job.company}: ${job.description.split(/[.\n]/)[0].trim()}. The intersection with my background (${skills}) is exactly where I want to spend the next chapter.

CV attached. Available to chat at short notice.

Best,
${me}
`;
}
