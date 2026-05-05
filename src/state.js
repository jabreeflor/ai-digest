import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'fs';
import { join } from 'path';
import { fileURLToPath } from 'url';
import { dirname } from 'path';

const __dir = dirname(fileURLToPath(import.meta.url));
const STATE_DIR = join(__dir, '..', 'state');
const SEEN_FILE = join(STATE_DIR, 'seen.json');
const PRUNE_DAYS = 35;

function ensureStateDir() {
  if (!existsSync(STATE_DIR)) mkdirSync(STATE_DIR, { recursive: true });
}

function loadSeen() {
  ensureStateDir();
  if (!existsSync(SEEN_FILE)) return {};
  try {
    return JSON.parse(readFileSync(SEEN_FILE, 'utf8'));
  } catch {
    return {};
  }
}

function saveSeen(seen) {
  ensureStateDir();
  const tmp = SEEN_FILE + '.tmp';
  writeFileSync(tmp, JSON.stringify(seen, null, 2), 'utf8');
  writeFileSync(SEEN_FILE, readFileSync(tmp), 'utf8');
}

function pruneOld(seen) {
  const cutoff = Date.now() - PRUNE_DAYS * 86400 * 1000;
  return Object.fromEntries(
    Object.entries(seen).filter(([, ts]) => new Date(ts).getTime() > cutoff)
  );
}

export function filterNewItems(items, { dryRun = false } = {}) {
  const seen = loadSeen();
  const now = new Date().toISOString();

  const newItems = items.filter(item => {
    const key = `${item.sourceType}:${item.id}`;
    return !seen[key];
  });

  if (!dryRun && newItems.length > 0) {
    for (const item of newItems) {
      seen[`${item.sourceType}:${item.id}`] = now;
    }
    saveSeen(pruneOld(seen));
  }

  return newItems;
}

export function markSeen(items) {
  const seen = loadSeen();
  const now = new Date().toISOString();
  for (const item of items) {
    seen[`${item.sourceType}:${item.id}`] = now;
  }
  saveSeen(pruneOld(seen));
}
