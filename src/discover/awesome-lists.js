import { httpGetText } from '../util/http.js';

const AWESOME_LISTS = [
  'sindresorhus/awesome/main/readme.md',
  'steven2358/awesome-generative-ai/main/README.md',
  'Hannibal046/Awesome-LLM/main/README.md',
  'e2b-dev/awesome-ai-agents/main/README.md',
];

const RAW_BASE = 'https://raw.githubusercontent.com';

export async function discoverFromAwesomeLists() {
  const candidates = new Map();

  for (const listPath of AWESOME_LISTS) {
    try {
      const md = await httpGetText(`${RAW_BASE}/${listPath}`);

      // Extract X/Twitter handles
      const xMatches = md.matchAll(/(?:twitter\.com|x\.com)\/([A-Za-z0-9_]{1,50})\b/g);
      for (const [, handle] of xMatches) {
        if (handle.length < 3) continue;
        const key = `x:${handle.toLowerCase()}`;
        const existing = candidates.get(key);
        if (existing) {
          existing.score += 1;
          existing.signals.push('awesome_list');
        } else {
          candidates.set(key, {
            kind: 'x',
            handle,
            score: 1,
            signals: ['awesome_list'],
            rationale: `Appears in awesome-AI list: ${listPath.split('/')[1]}`,
          });
        }
      }

      // Extract YouTube channel links
      const ytMatches = md.matchAll(/youtube\.com\/(@[A-Za-z0-9_.-]+|channel\/UC[A-Za-z0-9_-]+)/g);
      for (const [, channelRef] of ytMatches) {
        const key = `yt:${channelRef.toLowerCase()}`;
        const existing = candidates.get(key);
        if (existing) {
          existing.score += 1;
          existing.signals.push('awesome_list');
        } else {
          candidates.set(key, {
            kind: 'youtube',
            handle: channelRef,
            score: 1,
            signals: ['awesome_list'],
            rationale: `YouTube channel in awesome-AI list: ${listPath.split('/')[1]}`,
          });
        }
      }

      // Extract Substack/blog RSS links
      const rssMatches = md.matchAll(/https?:\/\/([a-zA-Z0-9-]+\.substack\.com)\/?/g);
      for (const [url, domain] of rssMatches) {
        const key = `podcast:${domain}`;
        const existing = candidates.get(key);
        if (existing) {
          existing.score += 1;
        } else {
          candidates.set(key, {
            kind: 'podcast',
            handle: domain,
            score: 1,
            signals: ['awesome_list'],
            rationale: `Substack in awesome-AI list: ${listPath.split('/')[1]}`,
            rss_hint: `https://${domain}/feed/podcast`,
          });
        }
      }
    } catch (err) {
      console.warn(`[discover/awesome-lists] Failed for ${listPath}: ${err.message}`);
    }
  }

  return [...candidates.values()].map(c => ({
    ...c,
    signals: [...new Set(c.signals)],
  }));
}
