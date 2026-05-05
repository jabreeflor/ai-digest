import { httpGetText } from '../util/http.js';
import { parseRss } from '../util/xml.js';
import { normalizeItem, isWithinWindow } from '../normalize.js';

export async function fetch(source, since) {
  const { name, rss } = source;

  if (!rss) {
    console.warn(`[podcasts] No RSS URL for "${name}"`);
    return [];
  }

  try {
    const xml = await httpGetText(rss);
    const items = parseRss(xml);

    return items
      .filter(item => isWithinWindow(item.pubDate, since))
      .map(item => normalizeItem({
        id: item.guid || item.link,
        source: name,
        sourceType: 'podcast',
        author: name,
        title: item.title,
        url: item.link || item.enclosureUrl,
        published_at: item.pubDate ? new Date(item.pubDate).toISOString() : new Date().toISOString(),
        raw_text: item.description?.replace(/<[^>]+>/g, '').slice(0, 2000) || item.title,
        media: item.enclosureUrl ? { type: 'audio', url: item.enclosureUrl } : null,
      }));
  } catch (err) {
    console.warn(`[podcasts] Failed for "${name}": ${err.message}`);
    return [];
  }
}
