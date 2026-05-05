import { httpGetText } from '../util/http.js';
import { parseDoc, select, innerText } from '../util/html.js';
import { normalizeItem } from '../normalize.js';

const SINCE_MAP = { '7d': 'weekly', '30d': 'monthly', default: 'weekly' };

export async function fetch(config, window) {
  const { langs = ['all'], since: configSince, ai_keywords = [] } = config;
  const since = configSince || SINCE_MAP[window] || 'weekly';

  const allItems = [];

  for (const lang of langs) {
    const langPath = lang === 'all' ? '' : `/${lang}`;
    const url = `https://github.com/trending${langPath}?since=${since}`;

    try {
      const html = await httpGetText(url);
      const doc = parseDoc(html);
      const rows = select(doc, 'article.Box-row');

      for (const row of rows) {
        const repoLink = row.querySelector('h2 a');
        if (!repoLink) continue;

        const repoPath = repoLink.getAttribute('href')?.replace(/^\//, '') ?? '';
        const description = innerText(row.querySelector('p'));
        const language = innerText(row.querySelector('span[itemprop="programmingLanguage"]'));
        const starsEl = row.querySelector('a[href$="/stargazers"]');
        const stars = innerText(starsEl).replace(/,/g, '').trim();
        const starsToday = innerText(row.querySelector('.float-sm-right'));

        if (!matchesAi(description, repoPath, language, ai_keywords)) continue;

        allItems.push(normalizeItem({
          id: `${repoPath}@${since}`,
          source: 'github-trending',
          sourceType: 'github',
          author: repoPath.split('/')[0],
          title: repoPath,
          url: `https://github.com/${repoPath}`,
          published_at: new Date().toISOString(),
          raw_text: description,
          media: { stars, starsToday, language },
        }));
      }
    } catch (err) {
      console.warn(`[github-trending] Failed for lang=${lang}: ${err.message}`);
    }
  }

  // dedup by repo path across langs
  const seen = new Set();
  return allItems.filter(item => {
    if (seen.has(item.id)) return false;
    seen.add(item.id);
    return true;
  });
}

function matchesAi(description, repoPath, language, keywords) {
  if (!keywords.length) return true;
  const haystack = (description + ' ' + repoPath).toLowerCase();
  return keywords.some(k => haystack.includes(k.toLowerCase()));
}
