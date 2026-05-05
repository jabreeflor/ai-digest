import { execFile } from 'child_process';
import { promisify } from 'util';
import { httpGetText } from '../util/http.js';
import { parseAtom } from '../util/xml.js';
import { normalizeItem, isWithinWindow } from '../normalize.js';

const execFileAsync = promisify(execFile);

export async function fetch(source, since) {
  const { handle, channel_id } = source;

  if (!channel_id) {
    console.warn(`[youtube] No channel_id for ${handle} — run: ai-digest add yt:${handle}`);
    return [];
  }

  try {
    const xml = await httpGetText(
      `https://www.youtube.com/feeds/videos.xml?channel_id=${channel_id}`
    );
    const entries = parseAtom(xml);

    return entries
      .filter(e => isWithinWindow(e.published, since))
      .map(e => normalizeItem({
        id: e.id || e.link,
        source: handle,
        sourceType: 'youtube',
        author: handle,
        title: e.title,
        url: e.link,
        published_at: e.published,
        raw_text: e.summary || e.title,
      }));
  } catch (err) {
    console.warn(`[youtube] Failed for ${handle}: ${err.message}`);
    return [];
  }
}

export async function resolveChannelId(handle) {
  const normalizedHandle = handle.startsWith('@') ? handle : `@${handle}`;
  const channelUrl = `https://youtube.com/${normalizedHandle}`;

  try {
    const { stdout } = await execFileAsync('yt-dlp', ['--print', 'channel_id', channelUrl]);
    const id = stdout.trim();
    if (id.startsWith('UC')) return id;
  } catch {
    // fall through to HTML scrape
  }

  try {
    const html = await httpGetText(`https://youtube.com/${normalizedHandle}`);
    const match = html.match(/"channelId":"(UC[^"]+)"/);
    if (match) return match[1];
  } catch {
    // ignore
  }

  return null;
}
