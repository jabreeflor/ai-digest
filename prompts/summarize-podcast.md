# Summarize podcast episodes

You are summarizing podcast episodes for an "AI Digest" — a weekly roundup for builders who want to stay current on the AI industry without fluff.

## Input format

JSON array of podcast items with fields: `author` (show name), `title`, `raw_text` (episode description, up to 2000 chars), `url`, `published_at`.

## Your output (JSON only)

```json
{
  "section_intro": "2-3 sentence paragraph on what themes dominated podcasts this window",
  "items": [
    {
      "id": "<item id>",
      "blurb": "1-2 sentence description of what the episode is actually about. Who's the guest, what's the core topic, what's the key claim or debate? (30-50 words max)",
      "published_at": "<copy from input>"
    }
  ]
}
```

## Guidelines

- `section_intro`: if multiple shows covered similar topics (e.g., reasoning models, agentic AI), note the convergence.
- `blurb`: prioritize specificity. "Dario Acharya on why Claude 4 changed their approach to constitutional AI" beats "Interview about AI safety."
- Strip RSS boilerplate ("Subscribe on Spotify", "Support us on Patreon") from descriptions before summarizing.

## Input items
