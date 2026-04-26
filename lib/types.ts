export type Profile = {
  cvText: string;
  cvFileName: string;
  roles: string[];
  locations: string[];
  remote: "remote" | "hybrid" | "onsite" | "any";
  seniority: "intern" | "junior" | "mid" | "senior" | "lead" | "exec" | "any";
  minSalary: number;
  skills: string[];
  industries: string[];
  notes: string;
};

export type Job = {
  id: string;
  company: string;
  title: string;
  location: string;
  remote: "remote" | "hybrid" | "onsite";
  salary?: string;
  postedHoursAgo: number;
  description: string;
  tags: string[];
  url: string;
  source: string;
};

export type Firm = {
  id: string;
  name: string;
  industry: string;
  hq: string;
  why: string;
  contact?: { name: string; role: string; email?: string };
  website: string;
};

export type ApplicationStage =
  | "saved"
  | "drafting"
  | "applied"
  | "interview"
  | "offer"
  | "rejected";

export type Application = {
  id: string;
  company: string;
  title: string;
  location: string;
  source: "screener" | "outreach" | "manual";
  stage: ApplicationStage;
  fit?: number;
  url?: string;
  notes: string;
  createdAt: number;
  updatedAt: number;
  draft?: string;
};

export type ChatMessage = {
  id: string;
  role: "assistant" | "user";
  text: string;
  ts: number;
};
