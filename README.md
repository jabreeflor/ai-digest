# AI Digest

> Follow builders, not influencers.

A Claude Code skill that aggregates AI updates from X (Twitter), podcasts, YouTube, and GitHub Trending — zero API keys required — and generates a beautiful self-contained HTML digest for the last 7 or 30 days.

Inspired by [follow-builders](https://github.com/zarazhangrui/follow-builders).

## What it produces

A single `output/digest-YYYY-MM-DD.html` file you can open in any browser. Dark mode, responsive, no external dependencies.

## Usage

```
/ai-digest            → last 7 days (default)
/ai-digest 30d        → last 30 days
/ai-digest discover   → find new AI builders to follow
/ai-digest add x:karpathy
/ai-digest add yt:@YannicKilcher
/ai-digest add podcast:https://feeds.megaphone.fm/yourshow
/ai-digest design     → regenerate the HTML template with Opus
```

## Setup

```bash
git clone https://github.com/jabreeflor/ai-digest
cd ai-digest
npm install
```

That's it. No API keys. Edit `config/sources.yaml` to customize your sources.

## Data sources (all zero-key)

| Source | How |
|--------|-----|
| X (Twitter) | Twitter syndication CDN → xcancel.com RSS fallback |
| Podcasts | Direct RSS feed (every Spotify podcast has one) |
| YouTube | `youtube.com/feeds/videos.xml?channel_id=UC...` Atom feed |
| GitHub Trending | HTML scrape of `github.com/trending` |

## Auto-discovery

Run `/ai-digest discover` to find new AI builders across:
- Hacker News top AI posts (Algolia API)
- GitHub trending repo maintainers (GitHub public API)
- Awesome-AI GitHub lists (raw markdown parsing)

Candidates are written to `config/discoveries.yaml` with scores and rationale — you review and promote to `sources.yaml`.

## Config

Edit `config/sources.yaml`:

```yaml
window_default: 7d

x:
  - karpathy
  - simonw

youtube:
  - { handle: "@AnthropicAI", channel_id: "UCrDwWp7EBBv4NwvScIpBDOA" }

podcasts:
  - { name: "Latent Space", rss: "https://api.substack.com/feed/podcast/1084089.rss" }

github_trending:
  langs: [python, typescript, all]
  since: weekly
  ai_keywords: [llm, agent, rag, prompt, claude, gpt]
```

## Requirements

- Node.js 20+
- `yt-dlp` (only needed for `ai-digest add yt:@handle` to resolve channel IDs)

## License

MIT
