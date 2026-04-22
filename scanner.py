"""Website scanner: scores ICP fit and extracts decision-maker contacts."""
from __future__ import annotations

import re
from dataclasses import dataclass, field, asdict
from typing import Iterable
from urllib.parse import urljoin, urlparse

import requests
from bs4 import BeautifulSoup

USER_AGENT = (
    "Mozilla/5.0 (compatible; PookieLeadFinder/1.0; "
    "+https://github.com/wahlson/pookie)"
)
REQUEST_TIMEOUT = 12
MAX_PAGES_PER_SITE = 6
MAX_HTML_BYTES = 2_000_000

CANDIDATE_SUBPATHS = [
    "/", "/about", "/about-us", "/team", "/our-team", "/leadership",
    "/people", "/company", "/contact", "/contact-us", "/staff",
]

DECISION_TITLES = [
    "ceo", "chief executive officer", "cto", "chief technology officer",
    "cfo", "chief financial officer", "coo", "chief operating officer",
    "cmo", "chief marketing officer", "cpo", "chief product officer",
    "ciso", "chief information security officer", "cio",
    "founder", "co-founder", "cofounder", "owner", "president",
    "vp ", "vice president", "head of", "director of", "director,",
    "managing director", "general manager", "partner",
]

EMAIL_RE = re.compile(r"\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b")
PHONE_RE = re.compile(
    r"(?:\+?\d{1,3}[\s.-]?)?(?:\(?\d{2,4}\)?[\s.-]?)?\d{3,4}[\s.-]?\d{3,4}"
)
LINKEDIN_RE = re.compile(
    r"https?://(?:[a-z]{2,3}\.)?linkedin\.com/(?:in|pub)/[A-Za-z0-9\-_%]+/?",
    re.IGNORECASE,
)
NAME_RE = re.compile(r"\b([A-Z][a-z'’\-]+(?:\s+[A-Z][a-z'’\-]+){1,3})\b")

SKIP_EMAIL_LOCALPARTS = {
    "example", "test", "email", "you", "your", "name", "username",
    "sentry", "wixpress",
}


@dataclass
class Person:
    name: str | None = None
    title: str | None = None
    email: str | None = None
    phone: str | None = None
    linkedin: str | None = None

    def key(self) -> tuple:
        return (
            (self.name or "").lower(),
            (self.title or "").lower(),
            (self.email or "").lower(),
        )


@dataclass
class SiteResult:
    url: str
    score: int = 0
    matched_keywords: list[str] = field(default_factory=list)
    matched_icp_terms: list[str] = field(default_factory=list)
    pages_scanned: list[str] = field(default_factory=list)
    decision_makers: list[Person] = field(default_factory=list)
    general_emails: list[str] = field(default_factory=list)
    general_phones: list[str] = field(default_factory=list)
    error: str | None = None
    snippet: str | None = None

    def to_dict(self) -> dict:
        d = asdict(self)
        return d


def _fetch(url: str) -> str | None:
    try:
        resp = requests.get(
            url,
            headers={"User-Agent": USER_AGENT},
            timeout=REQUEST_TIMEOUT,
            allow_redirects=True,
        )
        if resp.status_code != 200:
            return None
        ctype = resp.headers.get("Content-Type", "")
        if "html" not in ctype and "text" not in ctype:
            return None
        content = resp.content[:MAX_HTML_BYTES]
        return content.decode(resp.encoding or "utf-8", errors="ignore")
    except requests.RequestException:
        return None


def _normalise_url(url: str) -> str:
    url = url.strip()
    if not url:
        return url
    if not urlparse(url).scheme:
        url = "https://" + url
    return url.rstrip("/")


def _same_host(a: str, b: str) -> bool:
    return urlparse(a).netloc.lower() == urlparse(b).netloc.lower()


def _discover_pages(base_url: str, html: str) -> list[str]:
    soup = BeautifulSoup(html, "lxml")
    discovered: list[str] = []
    seen: set[str] = set()
    for a in soup.find_all("a", href=True):
        href = a["href"].strip()
        if not href or href.startswith(("mailto:", "tel:", "#", "javascript:")):
            continue
        full = urljoin(base_url + "/", href).rstrip("/")
        if not _same_host(full, base_url):
            continue
        path = urlparse(full).path.lower()
        if any(k in path for k in ("about", "team", "leadership", "people", "contact", "staff", "company")):
            if full not in seen:
                discovered.append(full)
                seen.add(full)
    return discovered[:MAX_PAGES_PER_SITE]


def _tokenize_terms(raw: str) -> list[str]:
    parts = re.split(r"[,\n;]+", raw or "")
    return [p.strip() for p in parts if p.strip()]


def _count_hits(text_lower: str, terms: Iterable[str]) -> dict[str, int]:
    hits: dict[str, int] = {}
    for term in terms:
        t = term.lower().strip()
        if not t:
            continue
        count = text_lower.count(t)
        if count:
            hits[term] = count
    return hits


def _score(
    keyword_hits: dict[str, int],
    icp_hits: dict[str, int],
    total_keywords: int,
    total_icp_terms: int,
) -> int:
    if total_keywords == 0 and total_icp_terms == 0:
        return 0

    # Coverage: fraction of terms that appeared at least once.
    kw_cov = (len(keyword_hits) / total_keywords) if total_keywords else 0
    icp_cov = (len(icp_hits) / total_icp_terms) if total_icp_terms else 0

    # Density bonus: total occurrences, capped.
    total_hits = sum(keyword_hits.values()) + sum(icp_hits.values())
    density_bonus = min(total_hits, 30) / 30  # 0..1

    # Weighted: 55% ICP coverage, 35% keyword coverage, 10% density.
    if total_icp_terms and total_keywords:
        raw = 0.55 * icp_cov + 0.35 * kw_cov + 0.10 * density_bonus
    elif total_icp_terms:
        raw = 0.85 * icp_cov + 0.15 * density_bonus
    else:
        raw = 0.85 * kw_cov + 0.15 * density_bonus

    score = round(raw * 100)
    return max(1, min(100, score)) if (keyword_hits or icp_hits) else 0


def _clean_phone(raw: str) -> str | None:
    digits = re.sub(r"\D", "", raw)
    if len(digits) < 7 or len(digits) > 15:
        return None
    return raw.strip()


def _find_decision_makers(soup: BeautifulSoup) -> list[Person]:
    """Walk text blocks looking for title + nearby name, email, linkedin."""
    people: dict[str, Person] = {}
    ordered: list[Person] = []

    for tag in soup.find_all(["p", "li", "div", "span", "h1", "h2", "h3", "h4", "section", "article"]):
        text = tag.get_text(" ", strip=True)
        if not text or len(text) > 600:
            continue
        low = text.lower()
        title_idx = -1
        matched_title = None
        for title in DECISION_TITLES:
            i = low.find(title)
            if i != -1 and (title_idx == -1 or i < title_idx):
                title_idx = i
                matched_title = title.strip().rstrip(",")
        if not matched_title:
            continue

        person = Person(title=_pretty_title(text, matched_title, title_idx))

        person.name = _extract_name(text, title_idx, matched_title)

        em = EMAIL_RE.search(text)
        if em and _accept_email(em.group(0)):
            person.email = em.group(0)

        li = LINKEDIN_RE.search(str(tag))
        if li:
            person.linkedin = li.group(0)

        ph = PHONE_RE.search(text)
        if ph:
            cleaned = _clean_phone(ph.group(0))
            if cleaned:
                person.phone = cleaned

        if not any([person.name, person.email, person.linkedin]):
            continue

        dedupe_key = (person.email or "").lower() or (person.name or "").lower() or text[:80]
        if dedupe_key in people:
            existing = people[dedupe_key]
            existing.name = existing.name or person.name
            existing.title = existing.title or person.title
            existing.email = existing.email or person.email
            existing.phone = existing.phone or person.phone
            existing.linkedin = existing.linkedin or person.linkedin
            continue
        people[dedupe_key] = person
        ordered.append(person)
        if len(ordered) >= 25:
            break

    return ordered


def _extract_name(text: str, title_idx: int, matched_title: str) -> str | None:
    """Look for a name before the title; otherwise scan the whole block."""
    title_words = set(re.findall(r"[a-z]+", matched_title.lower()))
    title_words.update({"chief", "officer", "vice", "president", "head",
                        "director", "founder", "owner", "partner", "of", "at", "the"})

    def trim(candidate: str) -> str | None:
        words = candidate.split()
        clean: list[str] = []
        for w in words:
            if w.lower().strip(",.") in title_words:
                break
            clean.append(w)
        if 2 <= len(clean) <= 4:
            return " ".join(clean)
        return None

    if title_idx > 0:
        before = text[:title_idx].rstrip(" ,:-—•|")
        m = re.search(r"([A-Z][a-z'’\-]+(?:\s+[A-Z][a-z'’\-]+){1,3})\s*$", before)
        if m:
            trimmed = trim(m.group(1))
            if trimmed:
                return trimmed

    for m in NAME_RE.finditer(text):
        trimmed = trim(m.group(1))
        if trimmed:
            return trimmed
    return None


def _pretty_title(text: str, matched: str, idx: int) -> str:
    if idx == -1:
        idx = text.lower().find(matched)
        if idx == -1:
            return matched.title()
    end = min(len(text), idx + len(matched) + 40)
    chunk = text[idx:end]
    chunk = EMAIL_RE.split(chunk)[0]
    chunk = re.split(r"[.|\n]", chunk)[0]
    chunk = re.split(r"\s+(?:—|-|·|\||,)\s+", chunk)[0]
    chunk = re.sub(r"\s+(?:\+?\d[\d\s().-]{6,})", "", chunk)
    return chunk.strip(" ,.-–—@").strip()


def _accept_email(email: str) -> bool:
    local = email.split("@", 1)[0].lower()
    if local in SKIP_EMAIL_LOCALPARTS:
        return False
    if email.lower().endswith((".png", ".jpg", ".jpeg", ".gif", ".svg", ".webp")):
        return False
    return True


def scan_site(url: str, keywords: list[str], icp_terms: list[str]) -> SiteResult:
    base = _normalise_url(url)
    result = SiteResult(url=base)
    if not base:
        result.error = "empty url"
        return result

    landing_html = _fetch(base)
    if landing_html is None:
        result.error = "could not fetch landing page"
        return result

    pages: list[tuple[str, str]] = [(base, landing_html)]
    result.pages_scanned.append(base)

    # Try canonical subpaths
    tried: set[str] = {base}
    for sub in CANDIDATE_SUBPATHS:
        if len(pages) >= MAX_PAGES_PER_SITE:
            break
        candidate = (base + sub).rstrip("/")
        if candidate in tried:
            continue
        tried.add(candidate)
        html = _fetch(candidate)
        if html:
            pages.append((candidate, html))
            result.pages_scanned.append(candidate)

    # Discover links from landing if we still have budget
    if len(pages) < MAX_PAGES_PER_SITE:
        for extra in _discover_pages(base, landing_html):
            if len(pages) >= MAX_PAGES_PER_SITE:
                break
            if extra in tried:
                continue
            tried.add(extra)
            html = _fetch(extra)
            if html:
                pages.append((extra, html))
                result.pages_scanned.append(extra)

    combined_text_parts: list[str] = []
    all_people: dict[tuple, Person] = {}
    all_emails: set[str] = set()
    all_phones: set[str] = set()

    for page_url, html in pages:
        soup = BeautifulSoup(html, "lxml")
        for s in soup(["script", "style", "noscript"]):
            s.decompose()
        text = soup.get_text(" ", strip=True)
        combined_text_parts.append(text)

        for p in _find_decision_makers(soup):
            all_people[p.key()] = p

        for em in EMAIL_RE.findall(html):
            if _accept_email(em):
                all_emails.add(em)
        for ph in PHONE_RE.findall(text):
            cleaned = _clean_phone(ph)
            if cleaned:
                all_phones.add(cleaned)

    combined = " ".join(combined_text_parts).lower()
    keyword_hits = _count_hits(combined, keywords)
    icp_hits = _count_hits(combined, icp_terms)

    result.matched_keywords = sorted(keyword_hits, key=keyword_hits.get, reverse=True)
    result.matched_icp_terms = sorted(icp_hits, key=icp_hits.get, reverse=True)
    result.score = _score(keyword_hits, icp_hits, len(keywords), len(icp_terms))
    result.decision_makers = list(all_people.values())

    dm_emails = {p.email for p in all_people.values() if p.email}
    dm_phones = {p.phone for p in all_people.values() if p.phone}
    result.general_emails = sorted(all_emails - dm_emails)[:10]
    result.general_phones = sorted(all_phones - dm_phones)[:10]

    # Snippet: first matched keyword or ICP term in context.
    first_term = (result.matched_icp_terms + result.matched_keywords + [""])[0]
    if first_term:
        idx = combined.find(first_term.lower())
        if idx != -1:
            s = max(0, idx - 80)
            e = min(len(combined), idx + len(first_term) + 120)
            result.snippet = "…" + combined[s:e].strip() + "…"

    return result


def scan_many(urls: list[str], keywords_raw: str, icp_raw: str) -> list[dict]:
    keywords = _tokenize_terms(keywords_raw)
    icp_terms = _tokenize_terms(icp_raw)
    results: list[dict] = []
    for url in urls:
        if not url.strip():
            continue
        r = scan_site(url, keywords, icp_terms)
        d = r.to_dict()
        d["decision_makers"] = [asdict(p) for p in r.decision_makers]
        results.append(d)
    results.sort(key=lambda x: x.get("score", 0), reverse=True)
    return results
