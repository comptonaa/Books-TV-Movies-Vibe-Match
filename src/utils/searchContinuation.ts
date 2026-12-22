export function normalizeTitleKey(title: string): string {
  return title
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function sanitizeExcludeTitles(raw: unknown, maxCount = 60): string[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  const cleaned: string[] = [];

  for (const entry of raw) {
    if (typeof entry !== 'string') continue;
    const trimmed = entry.trim().slice(0, 160);
    if (!trimmed) continue;
    const key = normalizeTitleKey(trimmed);
    if (!key || seen.has(key)) continue;
    seen.add(key);
    cleaned.push(trimmed);
    if (cleaned.length >= maxCount) break;
  }

  return cleaned;
}

export function collectExcludedTitles(
  batches: ReadonlyArray<{ recommendations: ReadonlyArray<{ title: string }> }>,
  maxCount = 60
): string[] {
  const seen = new Set<string>();
  const titles: string[] = [];

  for (const batch of batches) {
    for (const item of batch.recommendations) {
      const trimmed = item.title.trim();
      const key = normalizeTitleKey(trimmed);
      if (!key || seen.has(key)) continue;
      seen.add(key);
      titles.push(trimmed);
      if (titles.length >= maxCount) return titles;
    }
  }

  return titles;
}

export function filterOutExcludedRecommendations<T extends { title: string }>(
  items: T[],
  excludeTitles: string[]
): T[] {
  if (excludeTitles.length === 0) return items;
  const excludedKeys = new Set(excludeTitles.map(normalizeTitleKey).filter(Boolean));
  if (excludedKeys.size === 0) return items;
  return items.filter((item) => !excludedKeys.has(normalizeTitleKey(item.title)));
}
