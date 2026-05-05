import { discoverFromHn } from './hn.js';
import { discoverFromGithubMaintainers } from './github-maintainers.js';
import { discoverFromAwesomeLists } from './awesome-lists.js';
import { loadYaml, saveYaml } from '../util/yaml.js';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';
import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'fs';

const __dir = dirname(fileURLToPath(import.meta.url));
const ROOT = join(__dir, '..', '..');
const DISCOVERIES_FILE = join(ROOT, 'config', 'discoveries.yaml');
const HISTORY_FILE = join(ROOT, 'state', 'discoveries-history.json');

const MIN_SCORE = 3;

// ─── SCORING ────────────────────────────────────────────────────────────────
// TODO: Implement this function.
// candidate = { kind, handle, score, signals: string[], rationale }
// signal types: 'hn_top_post' | 'hn_author' | 'github_maintainer' | 'awesome_list'
//
// Considerations:
//   - Appearing in 3+ signal sources is a stronger signal than one viral post
//   - YouTube candidates are rarer/higher quality — maybe lower threshold needed?
//   - The base score is accumulated by modules (log10 of points/followers)
//   - Return a number; candidates below MIN_SCORE (3) are filtered out
function scoreCandidate(candidate) {
  // Implement your scoring logic here (5-10 lines)
  // Example starter:
  const uniqueSignals = new Set(candidate.signals).size;
  return candidate.score + uniqueSignals * 1.5;
}

// ─── DEDUP HELPERS ──────────────────────────────────────────────────────────
function loadHistory() {
  if (!existsSync(HISTORY_FILE)) return { accepted: [], rejected: [], suggested: [] };
  try {
    return JSON.parse(readFileSync(HISTORY_FILE, 'utf8'));
  } catch {
    return { accepted: [], rejected: [], suggested: [] };
  }
}

function saveHistory(history) {
  const stateDir = join(ROOT, 'state');
  if (!existsSync(stateDir)) mkdirSync(stateDir, { recursive: true });
  writeFileSync(HISTORY_FILE, JSON.stringify(history, null, 2), 'utf8');
}

function existingHandles(sources) {
  const handles = new Set();
  for (const h of sources.x ?? []) handles.add(`x:${String(h).toLowerCase()}`);
  for (const ch of sources.youtube ?? []) handles.add(`yt:${ch.handle?.toLowerCase()}`);
  for (const p of sources.podcasts ?? []) handles.add(`podcast:${p.name?.toLowerCase()}`);
  return handles;
}

// ─── MAIN ORCHESTRATOR ──────────────────────────────────────────────────────
export async function runDiscovery() {
  console.log('[discover] Pulling signals from HN, GitHub trending, awesome-lists...');

  const [hnCandidates, ghCandidates, awCandidates] = await Promise.allSettled([
    discoverFromHn(30),
    discoverFromGithubMaintainers(),
    discoverFromAwesomeLists(),
  ]).then(results => results.map(r => r.status === 'fulfilled' ? r.value : []));

  // Merge all candidates by key (kind:handle), accumulating scores and signals
  const merged = new Map();
  for (const candidate of [...hnCandidates, ...ghCandidates, ...awCandidates]) {
    const key = `${candidate.kind}:${candidate.handle.toLowerCase()}`;
    const existing = merged.get(key);
    if (existing) {
      existing.score += candidate.score;
      existing.signals.push(...candidate.signals);
      if (candidate.rationale) existing.rationale += ` | ${candidate.rationale}`;
    } else {
      merged.set(key, { ...candidate, signals: [...candidate.signals] });
    }
  }

  // Apply scoring, dedup, and filter
  const sources = loadYaml(join(ROOT, 'config', 'sources.yaml')) ?? {};
  const existing = existingHandles(sources);
  const history = loadHistory();
  const alreadySeen = new Set([...history.accepted, ...history.rejected, ...history.suggested]);

  const surfaced = [...merged.entries()]
    .map(([key, c]) => {
      c.signals = [...new Set(c.signals)];
      c.finalScore = parseFloat(scoreCandidate(c).toFixed(2));
      c.first_seen = new Date().toISOString().split('T')[0];
      return { key, candidate: c };
    })
    .filter(({ key, candidate }) =>
      !existing.has(key) &&
      !alreadySeen.has(key) &&
      candidate.finalScore >= MIN_SCORE
    )
    .sort((a, b) => b.candidate.finalScore - a.candidate.finalScore)
    .map(({ key, candidate }) => {
      const { finalScore, ...rest } = candidate;
      return { ...rest, score: finalScore };
    });

  // Save to discoveries.yaml
  const current = loadYaml(DISCOVERIES_FILE) ?? {};
  current.candidates = surfaced;
  current.last_discovery_run = new Date().toISOString();
  saveYaml(DISCOVERIES_FILE, current);

  // Update history
  history.suggested.push(...surfaced.map(c => `${c.kind}:${c.handle.toLowerCase()}`));
  saveHistory(history);

  console.log(`[discover] Found ${surfaced.length} new candidates. Review config/discoveries.yaml`);
  return surfaced;
}
