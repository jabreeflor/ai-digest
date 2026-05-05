---
name: ai-digest
description: >
  Generates a weekly or monthly AI digest from X (Twitter), Spotify podcasts, YouTube channels,
  and GitHub trending — no API keys required. Outputs a self-contained HTML file.
  Triggers on: "ai digest", "tech digest", "weekly AI roundup", "AI recap", "what happened in AI this week".
version: 0.1.0
authors:
  - jabreeflor
---

# AI Digest Skill

This skill generates an AI digest as a self-contained HTML file. It fetches real content from
X, podcasts, YouTube, and GitHub Trending — all without API keys — then uses Opus to summarize
and render the results.

## Supported invocations

- `/ai-digest` — generate 7-day digest (default)
- `/ai-digest 7d` — last 7 days
- `/ai-digest 30d` — last 30 days
- `/ai-digest discover` — run auto-discovery of new AI builders, write candidates to config/discoveries.yaml
- `/ai-digest add x:<handle>` — add an X handle to sources.yaml
- `/ai-digest add yt:<@handle>` — resolve channel_id and add YouTube channel
- `/ai-digest add podcast:<rss-url>` — add a podcast RSS feed
- `/ai-digest design` — ask Opus to redesign the HTML template (saves to templates/digest.html)

## Skill execution instructions

When this skill is invoked, follow these steps exactly:

### Step 1 — Fetch and normalize

Run the CLI to fetch data from all configured sources:

```bash
node src/cli.js [7d|30d] [--dry-run] [--only=<source>]
```

This writes `output/run-YYYY-MM-DD.json` with new items grouped by source type.

For `discover`: run `node src/cli.js discover` and show the user what was added to `config/discoveries.yaml`.

For `add`: run `node src/cli.js add <source>` and confirm the addition.

For `design`: read `prompts/design-html.md` and generate a complete HTML template. Save it to `templates/digest.html`. Verify every `{{PLACEHOLDER}}` from the prompt appears in the output.

### Step 2 — Summarize each source (skip for discover/add/design)

Read `output/run-YYYY-MM-DD.json`. For each source group (x, podcasts, youtube, github) that has items:

1. Read the matching prompt from `prompts/`:
   - x → `prompts/summarize-tweets.md`
   - podcasts → `prompts/summarize-podcast.md`
   - youtube → `prompts/summarize-video.md`
   - github → `prompts/summarize-repo.md`

2. Append the items as JSON to the prompt, then generate `{ section_intro, items: [{id, blurb, published_at}] }`.

3. For sections with no items, use `{ section_intro: "Nothing new this window.", items: [] }`.

### Step 3 — Editorial intro

Read `prompts/editorial-intro.md` and append the four `section_intro` strings. Generate `{ editorial_intro: "..." }`.

### Step 4 — Assemble digest-data.json

Write `digest-data.json` at the repo root with this structure:

```json
{
  "window": "7d",
  "generated_at": "ISO timestamp",
  "editorial_intro": "...",
  "sections": {
    "x":       { "section_intro": "...", "items": [...] },
    "podcasts": { "section_intro": "...", "items": [...] },
    "youtube":  { "section_intro": "...", "items": [...] },
    "github":   { "section_intro": "...", "items": [...] }
  }
}
```

Each item in `sections.*.items` must include: `id`, `author`, `title`, `url`, `blurb`, `published_at`, and optionally `media`.

### Step 5 — Render HTML

```bash
node src/render.js digest-data.json templates/digest.html output/digest-YYYY-MM-DD.html
```

### Step 6 — Report to user

Print the absolute path to the generated HTML file and tell the user to open it in their browser:

```
Digest ready: file:///Users/.../ai-digest/output/digest-YYYY-MM-DD.html
```

Show a brief summary: how many items per source, and the first sentence of the editorial intro.

## Notes

- All fetchers are resilient — a failed source logs a warning and returns empty, never crashing the run.
- X fetching uses the Twitter syndication CDN endpoint first, xcancel.com RSS as fallback. Both may occasionally be empty — this is expected.
- The `state/seen.json` file tracks which items have been summarized. Run with `--dry-run` to skip updating it.
- To reset seen state: delete `state/seen.json`.
