export function normalizeItem(partial) {
  return {
    id: partial.id ?? '',
    source: partial.source ?? 'unknown',
    sourceType: partial.sourceType ?? 'unknown', // 'x' | 'youtube' | 'podcast' | 'github'
    author: partial.author ?? '',
    title: partial.title ?? '',
    url: partial.url ?? '',
    published_at: partial.published_at ?? new Date().toISOString(),
    raw_text: partial.raw_text ?? '',
    media: partial.media ?? null,
  };
}

export function sinceDate(window) {
  const days = window === '30d' ? 30 : 7;
  const d = new Date();
  d.setDate(d.getDate() - days);
  return d;
}

export function isWithinWindow(isoStr, since) {
  try {
    return new Date(isoStr) >= since;
  } catch {
    return false;
  }
}
