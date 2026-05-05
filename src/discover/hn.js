import { httpGetJson } from '../util/http.js';

const HN_API = 'https://hn.algolia.com/api/v1/search';
const AI_TAGS = ['llm', 'gpt', 'claude', 'ai', 'ml', 'openai', 'anthropic', 'agent'];

export async function discoverFromHn(daysBack = 30) {
  const since = Math.floor((Date.now() - daysBack * 86400 * 1000) / 1000);
  const url = `${HN_API}?query=AI+LLM&tags=story&numericFilters=points>100,created_at_i>${since}&hitsPerPage=50`;

  try {
    const data = await httpGetJson(url);
    const hits = data?.hits ?? [];

    const candidates = new Map();

    for (const hit of hits) {
      const storyUrl = hit.url ?? '';
      const author = hit.author ?? '';
      const points = hit.points ?? 0;

      // Extract domain for blog tracking
      if (storyUrl && isAiRelated(hit.title + ' ' + storyUrl)) {
        const domain = extractDomain(storyUrl);
        if (domain && !isNoiseDomain(domain)) {
          const key = `blog:${domain}`;
          const existing = candidates.get(key) ?? { kind: 'blog', handle: domain, score: 0, signals: [], points: 0 };
          existing.score += Math.log10(Math.max(points, 1));
          existing.signals.push('hn_top_post');
          existing.points = Math.max(existing.points, points);
          candidates.set(key, existing);
        }
      }

      // Track HN authors with multiple top posts
      if (author && points > 200) {
        const key = `hn:${author}`;
        const existing = candidates.get(key) ?? { kind: 'hn_user', handle: author, score: 0, signals: [], points: 0 };
        existing.score += Math.log10(points);
        existing.signals.push('hn_author');
        existing.points = Math.max(existing.points, points);
        candidates.set(key, existing);
      }
    }

    return [...candidates.values()].map(c => ({
      ...c,
      signals: [...new Set(c.signals)],
      rationale: `HN top AI story; max ${c.points} points`,
    }));
  } catch (err) {
    console.warn(`[discover/hn] Failed: ${err.message}`);
    return [];
  }
}

function isAiRelated(text) {
  const lower = text.toLowerCase();
  return AI_TAGS.some(tag => lower.includes(tag));
}

function extractDomain(url) {
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return null;
  }
}

function isNoiseDomain(domain) {
  const noise = ['github.com', 'arxiv.org', 'youtube.com', 'twitter.com', 'x.com',
    'reddit.com', 'news.ycombinator.com', 'medium.com', 'huggingface.co'];
  return noise.some(n => domain.includes(n));
}
