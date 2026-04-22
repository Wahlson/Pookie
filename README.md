# Pookie — ICP Lead Finder

Web app that takes a list of websites plus your keywords and ideal customer
profile (ICP), then for each site:

1. Fetches the landing page and common sub-pages (`/about`, `/team`,
   `/leadership`, `/contact`, etc., plus any in-page links that look like
   them).
2. Scores the ICP fit from **1-100** based on keyword coverage, ICP-term
   coverage, and match density.
3. Extracts likely **decision makers** (CEO, CTO, Founder, VP, Head of X, …)
   and their contact info — email, phone, LinkedIn — plus any general
   company emails/phones it finds.

## Run locally

```bash
pip install -r requirements.txt
python app.py
```

Then open <http://localhost:5000>.

## Inputs

- **Keywords** — comma or newline separated, e.g.
  `crm, pipeline management, sales automation`
- **Ideal customer profile** — free-form; the scanner tokenises on commas /
  newlines, so you can list traits:
  `B2B SaaS, 50-500 employees, North America, outbound sales team`
- **Websites** — one per line (up to 30 per scan). Missing `https://` is
  filled in automatically.

## Scoring

Each site gets a 1-100 score:

- 55% ICP-term coverage
- 35% keyword coverage
- 10% match-density bonus (capped)

If you supply only keywords or only ICP terms, the weights collapse onto
whichever is present.

## Notes / limitations

- Pure HTML scraping — JS-rendered single-page apps will only expose what is
  in the initial HTML.
- Polite defaults: per-site page cap (6), per-response byte cap (~2 MB),
  12 s timeout, descriptive `User-Agent`. Respect each site's ToS /
  robots.txt when scanning at scale.
- Decision-maker detection is heuristic (title patterns + nearby name/email
  / LinkedIn). Always double-check before outreach.
