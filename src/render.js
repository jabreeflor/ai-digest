#!/usr/bin/env node
import { readFileSync, writeFileSync, existsSync, symlinkSync, unlinkSync, readdirSync } from 'fs';
import { join, dirname, basename } from 'path';
import { fileURLToPath } from 'url';

const __dir = dirname(fileURLToPath(import.meta.url));
const ROOT = join(__dir, '..');

const [, , dataFile, templateFile, outputFile] = process.argv;

if (!dataFile || !templateFile || !outputFile) {
  console.error('Usage: node src/render.js <digest-data.json> <templates/digest.html> <output/file.html>');
  process.exit(1);
}

const data = JSON.parse(readFileSync(dataFile, 'utf8'));
let template = readFileSync(templateFile, 'utf8');

// ─── SECTION RENDERERS ──────────────────────────────────────────────────────

function renderXItems(items) {
  if (!items?.length) return '<p class="empty">No new tweets in this window.</p>';
  return items.map(item => `
    <article class="item item--x">
      <div class="item__author"><a href="https://x.com/${item.author.replace('@', '')}" target="_blank">${escHtml(item.author)}</a></div>
      <p class="item__blurb">${escHtml(item.blurb)}</p>
      <a class="item__link" href="${item.url}" target="_blank">View tweet →</a>
      <time class="item__time">${formatDate(item.published_at)}</time>
    </article>`).join('\n');
}

function renderPodcastItems(items) {
  if (!items?.length) return '<p class="empty">No new episodes in this window.</p>';
  return items.map(item => `
    <article class="item item--podcast">
      <div class="item__show">${escHtml(item.author)}</div>
      <h3 class="item__title"><a href="${item.url}" target="_blank">${escHtml(item.title)}</a></h3>
      <p class="item__blurb">${escHtml(item.blurb)}</p>
      <time class="item__time">${formatDate(item.published_at)}</time>
    </article>`).join('\n');
}

function renderYouTubeItems(items) {
  if (!items?.length) return '<p class="empty">No new videos in this window.</p>';
  return items.map(item => `
    <article class="item item--youtube">
      <div class="item__channel">${escHtml(item.author)}</div>
      <h3 class="item__title"><a href="${item.url}" target="_blank">${escHtml(item.title)}</a></h3>
      <p class="item__blurb">${escHtml(item.blurb)}</p>
      <time class="item__time">${formatDate(item.published_at)}</time>
    </article>`).join('\n');
}

function renderGitHubItems(items) {
  if (!items?.length) return '<p class="empty">No new AI repos trending this week.</p>';
  return items.map(item => `
    <article class="item item--github">
      <h3 class="item__title"><a href="${item.url}" target="_blank">${escHtml(item.title)}</a></h3>
      <p class="item__blurb">${escHtml(item.blurb || item.raw_text)}</p>
      ${item.media ? `<div class="item__meta">
        ${item.media.language ? `<span class="item__lang">${escHtml(item.media.language)}</span>` : ''}
        ${item.media.stars ? `<span class="item__stars">★ ${item.media.stars}</span>` : ''}
        ${item.media.starsToday ? `<span class="item__stars-today">${escHtml(item.media.starsToday)}</span>` : ''}
      </div>` : ''}
    </article>`).join('\n');
}

// ─── REPLACE PLACEHOLDERS ───────────────────────────────────────────────────

const today = new Date().toLocaleDateString('en-US', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' });

template = template
  .replaceAll('{{DATE}}', escHtml(today))
  .replaceAll('{{WINDOW}}', escHtml(data.window || '7d'))
  .replaceAll('{{EDITORIAL_INTRO}}', data.editorial_intro || '')
  .replaceAll('{{X_SECTION_INTRO}}', data.sections?.x?.section_intro || '')
  .replaceAll('{{X_ITEMS}}', renderXItems(data.sections?.x?.items))
  .replaceAll('{{PODCASTS_SECTION_INTRO}}', data.sections?.podcasts?.section_intro || '')
  .replaceAll('{{PODCASTS_ITEMS}}', renderPodcastItems(data.sections?.podcasts?.items))
  .replaceAll('{{YOUTUBE_SECTION_INTRO}}', data.sections?.youtube?.section_intro || '')
  .replaceAll('{{YOUTUBE_ITEMS}}', renderYouTubeItems(data.sections?.youtube?.items))
  .replaceAll('{{GITHUB_SECTION_INTRO}}', data.sections?.github?.section_intro || '')
  .replace('{{GITHUB_ITEMS}}', renderGitHubItems(data.sections?.github?.items));

writeFileSync(outputFile, template, 'utf8');

// Update latest.html symlink
const outputDir = join(ROOT, 'output');
const latestPath = join(outputDir, 'latest.html');
if (existsSync(latestPath)) unlinkSync(latestPath);
symlinkSync(basename(outputFile), latestPath);

regenerateIndex(outputDir);

console.log(`[render] Written: ${outputFile}`);
console.log(`[render] Open:    file://${outputFile}`);

// ─── INDEX ───────────────────────────────────────────────────────────────────

function regenerateIndex(dir) {
  let files;
  try {
    files = readdirSync(dir);
  } catch {
    return;
  }

  const digests = files
    .filter(f => f.startsWith('digest-') && f.endsWith('.html'))
    .sort()
    .reverse();

  const links = digests
    .map(f => `<li><a href="${f}">${f.replace('digest-', '').replace('.html', '')}</a></li>`)
    .join('\n');

  const indexHtml = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <title>AI Digest — Archive</title>
  <style>
    body { font-family: system-ui, sans-serif; max-width: 600px; margin: 3rem auto; padding: 1rem; line-height: 1.6; }
    h1 { font-size: 1.5rem; }
    a { color: #0070f3; }
    li { margin: .4rem 0; }
    @media (prefers-color-scheme: dark) {
      body { background: #0d1117; color: #e6edf3; }
      a { color: #58a6ff; }
    }
  </style>
</head>
<body>
  <h1>AI Digest — Archive</h1>
  <ul>${links}</ul>
</body>
</html>`;

  writeFileSync(join(dir, 'index.html'), indexHtml, 'utf8');
}

// ─── HELPERS ─────────────────────────────────────────────────────────────────

function escHtml(str) {
  if (!str) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function formatDate(isoStr) {
  try {
    return new Date(isoStr).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
  } catch {
    return '';
  }
}
