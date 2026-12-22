import type { RecommendationItem } from '../types.ts';

const INVALID_DURATION_TOKENS = new Set([
  '',
  'n/a',
  'na',
  'none',
  'null',
  'unknown',
  'varies',
  'various',
  'tbd',
  'unavailable',
  'not available',
  'no audiobook',
]);

function formatHoursAndMinutes(totalMinutes: number): string | null {
  const rounded = Math.round(totalMinutes);
  if (!Number.isFinite(rounded) || rounded <= 0 || rounded > 60_000) {
    return null;
  }
  const hours = Math.floor(rounded / 60);
  const minutes = rounded % 60;
  if (hours > 0 && minutes > 0) {
    return `${hours}h ${minutes}m`;
  }
  if (hours > 0) {
    return `${hours}h`;
  }
  return `${minutes}m`;
}

/**
 * Normalizes a movie or audiobook runtime into a concise editorial string such as "1h 58m" or "11h 24m".
 * Accepts numeric minutes (e.g. 118) or common duration strings ("118 min", "11 hrs 24 mins", "10.5 hours", "2:08").
 */
export function normalizeRuntime(raw: unknown): string | null {
  if (typeof raw === 'number') {
    if (!Number.isFinite(raw) || raw <= 0) return null;
    return formatHoursAndMinutes(raw);
  }

  if (typeof raw !== 'string') return null;

  const trimmed = raw
    .trim()
    .replace(/^(?:approx\.?|approximately|about|~)\s*/i, '')
    .replace(/\s*\((?:unabridged|abridged|theatrical|audiobook)\)\s*$/i, '')
    .replace(/\s+/g, ' ');

  if (!trimmed || INVALID_DURATION_TOKENS.has(trimmed.toLowerCase())) {
    return null;
  }

  // Pattern 1: "10h 42m", "10 hrs and 42 mins", "1 hour, 5 minutes"
  const hmMatch = trimmed.match(
    /^(\d+(?:\.\d+)?)\s*(?:h|hr|hrs|hour|hours)\b(?:[\s,&]+(?:and\s+)?(\d+)\s*(?:m|min|mins|minute|minutes)\b)?$/i
  );
  if (hmMatch) {
    const hoursNum = Number(hmMatch[1]);
    const minsNum = hmMatch[2] ? Number(hmMatch[2]) : 0;
    if (Number.isFinite(hoursNum) && Number.isFinite(minsNum)) {
      return formatHoursAndMinutes(hoursNum * 60 + minsNum);
    }
  }

  // Pattern 2: Minutes only, e.g. "114 min", "95 minutes", "122m"
  const minOnlyMatch = trimmed.match(/^(\d+)\s*(?:m|min|mins|minute|minutes)$/i);
  if (minOnlyMatch) {
    return formatHoursAndMinutes(Number(minOnlyMatch[1]));
  }

  // Pattern 3: Colon format "2:14" or "11:05" (H:MM)
  const colonMatch = trimmed.match(/^(\d{1,2}):(\d{2})$/);
  if (colonMatch) {
    const hours = Number(colonMatch[1]);
    const minutes = Number(colonMatch[2]);
    if (minutes < 60) {
      return formatHoursAndMinutes(hours * 60 + minutes);
    }
  }

  // Pattern 4: Pure numeric string representing minutes, e.g. "118"
  if (/^\d{2,4}$/.test(trimmed)) {
    return formatHoursAndMinutes(Number(trimmed));
  }

  // Fallback: if string contains at least one digit and a duration unit, preserve a clean bounded copy
  if (/\d/.test(trimmed) && /(?:h|hr|hour|m|min)/i.test(trimmed)) {
    return trimmed.slice(0, 32);
  }

  return null;
}

/**
 * Normalizes a positive integer count (e.g. TV episodes or seasons).
 */
export function normalizePositiveInt(raw: unknown, max = 5000): number | null {
  if (typeof raw === 'number') {
    if (!Number.isFinite(raw)) return null;
    const rounded = Math.round(raw);
    return rounded >= 1 && rounded <= max ? rounded : null;
  }

  if (typeof raw === 'string') {
    const trimmed = raw.trim();
    if (!trimmed || INVALID_DURATION_TOKENS.has(trimmed.toLowerCase())) {
      return null;
    }
    const match = trimmed.match(/\b(\d{1,5})\b/);
    if (!match) return null;
    const parsed = Number(match[1]);
    return Number.isFinite(parsed) && parsed >= 1 && parsed <= max ? parsed : null;
  }

  return null;
}

export interface FormattedMediaLength {
  kind: 'movie' | 'audiobook' | 'tv';
  prefix?: string;
  value: string;
  secondary?: string;
  ariaLabel: string;
}

type MediaLengthFields = Pick<
  RecommendationItem,
  'format' | 'runtime' | 'audiobookRuntime' | 'episodeCount' | 'seasonCount'
>;

/**
 * Builds the display metadata for movie runtime, audiobook runtime, or TV episode count.
 * Returns null if no valid length information is present for the item's format.
 */
export function formatMediaLength(item: MediaLengthFields): FormattedMediaLength | null {
  if (item.format === 'Movie') {
    const runtime = normalizeRuntime(item.runtime);
    if (!runtime) return null;
    return {
      kind: 'movie',
      prefix: 'Runtime',
      value: runtime,
      ariaLabel: `Movie runtime: ${runtime}`,
    };
  }

  if (item.format === 'Book') {
    const audioRuntime = normalizeRuntime(item.audiobookRuntime ?? item.runtime);
    if (!audioRuntime) return null;
    return {
      kind: 'audiobook',
      prefix: 'Audiobook',
      value: audioRuntime,
      ariaLabel: `Audiobook runtime: ${audioRuntime}`,
    };
  }

  if (item.format === 'TV Show') {
    const episodes = normalizePositiveInt(item.episodeCount, 10_000);
    if (!episodes) return null;
    const seasons = normalizePositiveInt(item.seasonCount, 100);
    const episodeLabel = `${episodes} ${episodes === 1 ? 'episode' : 'episodes'}`;
    const seasonLabel = seasons
      ? `${seasons} ${seasons === 1 ? 'season' : 'seasons'}`
      : undefined;

    return {
      kind: 'tv',
      value: episodeLabel,
      secondary: seasonLabel ? `(${seasonLabel})` : undefined,
      ariaLabel: seasonLabel
        ? `TV series length: ${episodeLabel} across ${seasonLabel}`
        : `TV series length: ${episodeLabel}`,
    };
  }

  return null;
}
