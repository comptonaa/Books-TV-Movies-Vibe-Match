import type { MediaFormat } from '../types.ts';

export interface MoreInfoItem {
  title: string;
  format: MediaFormat;
  creator?: string;
  year?: number | string;
  moreInfoUrl?: string | null;
}

function getSafeExternalUrl(raw: string | null | undefined): string | null {
  if (!raw || typeof raw !== 'string') return null;
  try {
    const parsed = new URL(raw.trim());
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
    return null;
  } catch {
    return null;
  }
}

export function buildMoreInfoUrl(item: MoreInfoItem): string {
  const direct = getSafeExternalUrl(item.moreInfoUrl);
  if (direct) return direct;

  const title = item.title.trim();
  const creator =
    item.creator && item.creator.trim().toLowerCase() !== 'various' ? item.creator.trim() : '';
  const rawYear = item.year !== undefined && item.year !== null ? String(item.year).trim() : '';
  const year = /^\d{4}/.test(rawYear) ? rawYear.slice(0, 4) : '';

  const parts: string[] = [title];

  if (item.format === 'Book') {
    if (creator) parts.push(creator);
    parts.push('book');
  } else if (item.format === 'Movie') {
    if (year) parts.push(year);
    parts.push('movie');
  } else {
    if (year) parts.push(year);
    parts.push('TV show');
  }

  const query = parts.filter(Boolean).join(' ');
  return `https://www.google.com/search?q=${encodeURIComponent(query)}`;
}
