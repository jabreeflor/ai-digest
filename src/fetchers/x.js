import { httpGetText, httpGetJson } from '../util/http.js';
import { parseRss } from '../util/xml.js';
import { normalizeItem, isWithinWindow } from '../normalize.js';

const SYNDICATION_BASE = 'https://cdn.syndication.twimg.com/timeline/profile';
// nitter.net is the most reliable zero-key X RSS source as of 2026
const NITTER_BASE = 'https://nitter.net';

export async function fetch(handle, since) {
  const items = await fetchViaSyndication(handle, since)
    .catch(() => fetchViaNitter(handle, since))
    .catch(err => {
      console.warn(`[x] All strategies failed for @${handle}: ${err.message}`);
      return [];
    });

  return items;
}

async function fetchViaSyndication(handle, since) {
  const url = `${SYNDICATION_BASE}?screen_name=${handle}&with_replies=false&count=20`;
  const data = await httpGetJson(url);

  const tweets = data?.timeline?.entries ?? data?.entries ?? [];
  if (!tweets.length) throw new Error('Empty syndication response');

  return tweets
    .filter(t => {
      const ts = t.tweet?.created_at ?? t.created_at;
      return ts && isWithinWindow(ts, since);
    })
    .map(t => {
      const tweet = t.tweet ?? t;
      const text = tweet.full_text ?? tweet.text ?? '';
      const id = tweet.id_str ?? tweet.id ?? String(Math.random());
      const createdAt = tweet.created_at ?? new Date().toISOString();
      return normalizeItem({
        id,
        source: handle,
        sourceType: 'x',
        author: `@${handle}`,
        title: text.slice(0, 120),
        url: `https://x.com/${handle}/status/${id}`,
        published_at: new Date(createdAt).toISOString(),
        raw_text: text,
      });
    });
}

async function fetchViaNitter(handle, since) {
  const url = `${NITTER_BASE}/${handle}/rss`;
  const xml = await httpGetText(url);
  const items = parseRss(xml);

  return items
    .filter(item => isWithinWindow(item.pubDate, since))
    .map(item => {
      const id = item.guid?.split('/').pop() ?? item.link?.split('/').pop() ?? String(Math.random());
      return normalizeItem({
        id,
        source: handle,
        sourceType: 'x',
        author: `@${handle}`,
        title: (item.title ?? '').slice(0, 120),
        url: item.link ?? `https://x.com/${handle}`,
        published_at: item.pubDate ? new Date(item.pubDate).toISOString() : new Date().toISOString(),
        raw_text: item.description?.replace(/<[^>]+>/g, '') ?? item.title ?? '',
      });
    });
}
