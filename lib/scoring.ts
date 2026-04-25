import type { Job, Profile } from "./types";

const STOP = new Set([
  "the","a","an","and","or","of","for","in","on","at","to","with","by","from","as","is","are","be","that","this","it","you","we","our","i","me","my","your","their","they","them","he","she","his","her","into","over","under","via","not","no","but","also","than","then","so","if","when","while","per","up","down","about","across","new","work","working","experience","years","year","strong","preferred","plus","etc","using","using","including","include","includes","role","team","company","candidate","candidates","ideal","like","love","passionate","build","building","ship","shipping","skills","skill","good","great","excellent","ability","able","across"
]);

function tokenize(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9+.# ]/g, " ")
    .split(/\s+/)
    .filter((t) => t.length > 2 && !STOP.has(t));
}

function bag(text: string): Map<string, number> {
  const m = new Map<string, number>();
  for (const t of tokenize(text)) m.set(t, (m.get(t) ?? 0) + 1);
  return m;
}

export type FitBreakdown = {
  score: number;
  keyword: number;
  role: number;
  location: number;
  remote: number;
  salary: number;
  matched: string[];
  reasons: string[];
};

function jobText(job: Job): string {
  return [job.title, job.company, job.description, job.tags.join(" ")].join(" ");
}

function profileText(p: Profile): string {
  return [
    p.cvText,
    p.skills.join(" "),
    p.industries.join(" "),
    p.roles.join(" "),
    p.notes,
  ].join(" ");
}

export function scoreFit(job: Job, p: Profile): FitBreakdown {
  const reasons: string[] = [];

  const pBag = bag(profileText(p));
  const jBag = bag(jobText(job));
  const matched: string[] = [];
  let overlap = 0;
  let total = 0;
  for (const [tok, cnt] of jBag) {
    total += cnt;
    if (pBag.has(tok)) {
      overlap += Math.min(cnt, pBag.get(tok)!);
      matched.push(tok);
    }
  }
  const keyword = total === 0 ? 0 : Math.min(1, overlap / Math.max(8, total * 0.25));

  let role = 0;
  if (p.roles.length === 0) role = 0.5;
  else {
    const titleLower = job.title.toLowerCase();
    role = p.roles.some((r) => titleLower.includes(r.toLowerCase())) ? 1 : 0.2;
    if (role === 1) reasons.push(`title matches "${p.roles.find((r) => titleLower.includes(r.toLowerCase()))}"`);
  }

  let location = 0.5;
  if (p.locations.length > 0) {
    const locLower = job.location.toLowerCase();
    location = p.locations.some((l) => locLower.includes(l.toLowerCase())) ? 1 : 0.1;
    if (location === 1) reasons.push(`based in ${job.location}`);
  }

  let remote = 0.7;
  if (p.remote !== "any") {
    if (p.remote === job.remote) {
      remote = 1;
      reasons.push(`${job.remote} matches preference`);
    } else if (p.remote === "hybrid" && job.remote !== "onsite") remote = 0.7;
    else remote = 0.2;
  }

  let salary = 0.6;
  if (p.minSalary > 0 && job.salary) {
    const nums = job.salary.match(/\d[\d,.]*/g)?.map((s) => parseFloat(s.replace(/[,.]/g, ""))) ?? [];
    const top = nums.length ? Math.max(...nums) : 0;
    const normalized = top > 1000 ? top : top * 1000;
    if (normalized >= p.minSalary) {
      salary = 1;
      reasons.push(`salary ≥ £${(p.minSalary / 1000).toFixed(0)}k target`);
    } else if (normalized >= p.minSalary * 0.85) salary = 0.6;
    else salary = 0.2;
  }

  const score = Math.round(
    (keyword * 0.35 + role * 0.25 + location * 0.15 + remote * 0.15 + salary * 0.1) * 100
  );

  if (matched.length > 0) {
    const top = matched
      .filter((m) => m.length > 3)
      .slice(0, 5);
    if (top.length) reasons.unshift(`overlaps on ${top.join(", ")}`);
  }

  return {
    score,
    keyword: Math.round(keyword * 100),
    role: Math.round(role * 100),
    location: Math.round(location * 100),
    remote: Math.round(remote * 100),
    salary: Math.round(salary * 100),
    matched,
    reasons,
  };
}

export function extractSkillsFromCv(cvText: string): string[] {
  const KNOWN = [
    "python","javascript","typescript","react","nextjs","node","java","kotlin","go","rust","sql","postgres","mysql","mongodb","redis","kafka","aws","gcp","azure","docker","kubernetes","terraform","ml","ai","llm","pytorch","tensorflow","jax","figma","product","strategy","operations","sales","marketing","growth","gtm","fintech","saas","crypto","banking","modelling","excel","tableau","looker","snowflake","dbt","airflow","spark","scala","ruby","rails","graphql","rest","grpc"
  ];
  const lower = cvText.toLowerCase();
  return KNOWN.filter((k) => lower.includes(k));
}
