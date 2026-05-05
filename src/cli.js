#!/usr/bin/env node
import { writeFileSync, mkdirSync, existsSync } from 'fs';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';
import { loadYaml, saveYaml } from './util/yaml.js';
import { filterNewItems } from './state.js';
import { sinceDate } from './normalize.js';
import { fetch as fetchX } from './fetchers/x.js';
import { fetch as fetchYouTube, resolveChannelId } from './fetchers/youtube.js';
import { fetch as fetchPodcasts } from './fetchers/podcasts.js';
import { fetch as fetchGithub } from './fetchers/github-trending.js';
import { runDiscovery } from './discover/index.js';

const __dir = dirname(fileURLToPath(import.meta.url));
const ROOT = join(__dir, '..');
const SOURCES = join(ROOT, 'config', 'sources.yaml');
const OUTPUT_DIR = join(ROOT, 'output');

const args = process.argv.slice(2);
const window = args.find(a => a === '7d' || a === '30d') ?? '7d';
const isDryRun = args.includes('--dry-run');
const onlyFlag = args.find(a => a.startsWith('--only='))?.split('=')[1];
const command = args.find(a => !a.startsWith('-') && a !== '7d' && a !== '30d');

async function main() {
  if (command === 'discover') {
    return runDiscovery();
  }

  if (command === 'add') {
    return handleAdd(args);
  }

  await runFetch();
}

async function runFetch() {
  const sources = loadYaml(SOURCES);
  if (!sources) {
    console.error('config/sources.yaml not found. Is this an ai-digest repo?');
    process.exit(1);
  }

  const since = sinceDate(window);
  console.log(`[cli] Fetching ${window} digest since ${since.toDateString()}${isDryRun ? ' (dry-run)' : ''}`);

  const allItems = { x: [], podcasts: [], youtube: [], github: [] };
  const tasks = [];

  // X / Twitter
  if (!onlyFlag || onlyFlag.startsWith('x:')) {
    const handles = onlyFlag
      ? [onlyFlag.replace('x:', '')]
      : (sources.x ?? []);
    for (const handle of handles) {
      tasks.push(
        fetchX(handle, since)
          .then(items => allItems.x.push(...items))
          .catch(err => console.warn(`[x] ${handle}: ${err.message}`))
      );
    }
  }

  // YouTube
  if (!onlyFlag || onlyFlag.startsWith('youtube:')) {
    const channels = onlyFlag
      ? sources.youtube?.filter(ch => ch.handle === onlyFlag.replace('youtube:', '')) ?? []
      : (sources.youtube ?? []);
    for (const ch of channels) {
      tasks.push(
        fetchYouTube(ch, since)
          .then(items => allItems.youtube.push(...items))
          .catch(err => console.warn(`[youtube] ${ch.handle}: ${err.message}`))
      );
    }
  }

  // Podcasts
  if (!onlyFlag || onlyFlag.startsWith('podcast:')) {
    const podcasts = onlyFlag
      ? sources.podcasts?.filter(p => p.name === onlyFlag.replace('podcast:', '')) ?? []
      : (sources.podcasts ?? []);
    for (const p of podcasts) {
      tasks.push(
        fetchPodcasts(p, since)
          .then(items => allItems.podcasts.push(...items))
          .catch(err => console.warn(`[podcasts] ${p.name}: ${err.message}`))
      );
    }
  }

  // GitHub Trending
  if (!onlyFlag || onlyFlag === 'github') {
    tasks.push(
      fetchGithub(sources.github_trending ?? {}, window)
        .then(items => allItems.github.push(...items))
        .catch(err => console.warn(`[github-trending]: ${err.message}`))
    );
  }

  await Promise.allSettled(tasks);

  // Filter seen items
  const allFlat = [...allItems.x, ...allItems.youtube, ...allItems.podcasts, ...allItems.github];
  const newFlat = filterNewItems(allFlat, { dryRun: isDryRun });

  // Rebuild grouped structure with only new items
  const newIds = new Set(newFlat.map(i => i.id));
  const newItems = {
    x: allItems.x.filter(i => newIds.has(i.id)),
    youtube: allItems.youtube.filter(i => newIds.has(i.id)),
    podcasts: allItems.podcasts.filter(i => newIds.has(i.id)),
    github: allItems.github.filter(i => newIds.has(i.id)),
  };

  const summary = Object.entries(newItems).map(([k, v]) => `${k}: ${v.length}`).join(', ');
  console.log(`[cli] New items — ${summary}`);

  // Write run file
  if (!existsSync(OUTPUT_DIR)) mkdirSync(OUTPUT_DIR, { recursive: true });
  const runFile = join(OUTPUT_DIR, `run-${today()}.json`);
  const runData = { window, since: since.toISOString(), generated_at: new Date().toISOString(), items: newItems };

  writeFileSync(runFile, JSON.stringify(runData, null, 2), 'utf8');
  console.log(`[cli] Run data written to ${runFile}`);

  return runData;
}

async function handleAdd([, , , source]) {
  if (!source) {
    console.error('Usage: ai-digest add x:<handle> | yt:<@handle> | podcast:<rss-url>');
    process.exit(1);
  }

  const sources = loadYaml(SOURCES) ?? {};

  if (source.startsWith('x:')) {
    const handle = source.replace('x:', '');
    sources.x = [...new Set([...(sources.x ?? []), handle])];
    saveYaml(SOURCES, sources);
    console.log(`[add] Added X handle @${handle} to sources.yaml`);

  } else if (source.startsWith('yt:')) {
    const handle = source.replace('yt:', '');
    console.log(`[add] Resolving channel_id for ${handle}...`);
    const channelId = await resolveChannelId(handle);
    if (!channelId) {
      console.error(`[add] Could not resolve channel_id for ${handle}. Check the handle and try again.`);
      process.exit(1);
    }
    const normalizedHandle = handle.startsWith('@') ? handle : `@${handle}`;
    sources.youtube = [...(sources.youtube ?? []), { handle: normalizedHandle, channel_id: channelId }];
    saveYaml(SOURCES, sources);
    console.log(`[add] Added ${normalizedHandle} (${channelId}) to sources.yaml`);

  } else if (source.startsWith('podcast:')) {
    const rss = source.replace('podcast:', '');
    const name = new URL(rss).hostname.replace(/^www\./, '');
    sources.podcasts = [...(sources.podcasts ?? []), { name, rss }];
    saveYaml(SOURCES, sources);
    console.log(`[add] Added podcast "${name}" (${rss}) to sources.yaml`);

  } else {
    console.error(`[add] Unknown source type. Use: x:<handle>, yt:<@handle>, podcast:<rss-url>`);
    process.exit(1);
  }
}

function today() {
  return new Date().toISOString().split('T')[0];
}

main().catch(err => {
  console.error(err);
  process.exit(1);
});
