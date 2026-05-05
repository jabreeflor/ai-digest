import { httpGetJson, httpGetText } from '../util/http.js';
import { parseDoc, select, innerText } from '../util/html.js';

const TRENDING_URL = 'https://github.com/trending';
const GITHUB_API = 'https://api.github.com/users';
const AI_KEYWORDS = ['llm', 'agent', 'rag', 'prompt', 'claude', 'gpt', 'transformer', 'embedding', 'mcp', 'ai'];

export async function discoverFromGithubMaintainers() {
  const candidates = new Map();

  for (const lang of ['python', 'typescript']) {
    try {
      const html = await httpGetText(`${TRENDING_URL}/${lang}?since=weekly`);
      const doc = parseDoc(html);
      const rows = select(doc, 'article.Box-row');

      const aiRepos = rows
        .map(row => {
          const repoLink = row.querySelector('h2 a');
          const description = innerText(row.querySelector('p'));
          const repoPath = repoLink?.getAttribute('href')?.replace(/^\//, '') ?? '';
          return { repoPath, description };
        })
        .filter(({ description, repoPath }) =>
          AI_KEYWORDS.some(kw => (description + repoPath).toLowerCase().includes(kw))
        )
        .slice(0, 15);

      for (const { repoPath } of aiRepos) {
        const login = repoPath.split('/')[0];
        if (!login || candidates.has(`github:${login}`)) continue;

        try {
          const user = await httpGetJson(`${GITHUB_API}/${login}`, {
            headers: { 'Accept': 'application/vnd.github.v3+json' },
          });

          const twitterHandle = user.twitter_username;
          const blog = user.blog;
          const followers = user.followers ?? 0;

          if (twitterHandle) {
            const key = `x:${twitterHandle.toLowerCase()}`;
            candidates.set(key, {
              kind: 'x',
              handle: twitterHandle,
              score: Math.log10(Math.max(followers, 10)),
              signals: ['github_maintainer'],
              rationale: `Maintainer of AI repo ${repoPath}; ${followers} GitHub followers`,
            });
          }

          if (blog && blog.startsWith('http')) {
            const domain = new URL(blog).hostname.replace(/^www\./, '');
            const key = `blog:${domain}`;
            if (!candidates.has(key)) {
              candidates.set(key, {
                kind: 'blog',
                handle: domain,
                score: Math.log10(Math.max(followers, 10)),
                signals: ['github_maintainer'],
                rationale: `Blog of AI repo maintainer ${login}`,
              });
            }
          }

          // Rate-limit: GitHub unauthenticated is 60/hr
          await new Promise(r => setTimeout(r, 200));
        } catch {
          // skip users that fail (404, rate limit, etc.)
        }
      }
    } catch (err) {
      console.warn(`[discover/github-maintainers] Failed for ${lang}: ${err.message}`);
    }
  }

  return [...candidates.values()];
}
