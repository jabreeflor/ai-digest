# Design the AI Digest HTML template

You are designing a beautiful, self-contained HTML page for the AI Digest — a weekly roundup for builders who follow real AI builders, not influencers.

## What you're designing

A single HTML file with embedded CSS (no external dependencies, no JS required) that serves as a reusable template. The template uses `{{PLACEHOLDER}}` markers where dynamic content gets injected.

## Required placeholders (do not remove or rename these)

| Placeholder | Content |
|---|---|
| `{{DATE}}` | Human-readable date (e.g., "Sunday, May 4, 2026") |
| `{{WINDOW}}` | Time window (e.g., "7d" or "30d") |
| `{{EDITORIAL_INTRO}}` | Editorial paragraph (already HTML-safe text) |
| `{{X_SECTION_INTRO}}` | 2-3 sentence intro for the X section |
| `{{X_ITEMS}}` | HTML-rendered tweet cards (pre-built by render.js) |
| `{{PODCASTS_SECTION_INTRO}}` | 2-3 sentence intro for podcasts |
| `{{PODCASTS_ITEMS}}` | HTML-rendered podcast cards |
| `{{YOUTUBE_SECTION_INTRO}}` | 2-3 sentence intro for YouTube |
| `{{YOUTUBE_ITEMS}}` | HTML-rendered video cards |
| `{{GITHUB_SECTION_INTRO}}` | 2-3 sentence intro for GitHub trending |
| `{{GITHUB_ITEMS}}` | HTML-rendered repo cards |

## Item card HTML structure (render.js generates this)

Your CSS must style these item classes:
- `.item` — card wrapper
- `.item--x`, `.item--podcast`, `.item--youtube`, `.item--github` — source variants
- `.item__author` / `.item__show` / `.item__channel` — byline
- `.item__title` — article title with `<a>` link
- `.item__blurb` — summary text
- `.item__link` — "View tweet →" link
- `.item__time` — `<time>` element
- `.item__meta` — GitHub stars/language row
- `.item__lang`, `.item__stars`, `.item__stars-today` — meta chips
- `.empty` — "No new items" fallback text

## Design requirements

- Self-contained: all CSS inline in `<style>`, no external fonts, no CDN links
- Dark mode: use `@media (prefers-color-scheme: dark)` with CSS custom properties
- Responsive: single column layout, max-width 700px, works at 375px mobile
- Typography: system font stack — no webfonts needed
- "Follow builders, not influencers" aesthetic: clean, minimal, editorial, not flashy or marketingy
- Section headers should visually distinguish the four sources (X, Podcast, YouTube, GitHub)
- Good use of whitespace — this is a reading experience, not a dashboard
- Openable directly via `file://` URL — everything must be embedded

## Output

Output ONLY the complete HTML file, starting with `<!DOCTYPE html>`. No commentary before or after.
After generating, verify (by inspection) that every placeholder from the table above appears exactly once in the output.
