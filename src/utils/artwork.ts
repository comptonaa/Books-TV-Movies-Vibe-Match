import type { MediaFormat } from '../types.ts';

export interface ArtworkLookupQuery {
  title: string;
  format: MediaFormat;
  creator?: string;
  year?: number | string;
}

export interface ArtworkCandidate {
  title: string;
  creator?: string;
  year?: number | string;
  imageUrl: string;
}

const FETCH_TIMEOUT_MS = 3500;
const MAX_CACHE_ENTRIES = 300;
const artworkCache = new Map<string, string | null>();

export function normalizeTextForMatch(input: string): string {
  return input
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\b(the|a|an)\b/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function extractYear(value: number | string | undefined | null): number | null {
  if (typeof value === 'number' && Number.isFinite(value)) {
    const rounded = Math.round(value);
    return rounded >= 1800 && rounded <= 2100 ? rounded : null;
  }
  if (typeof value === 'string') {
    const match = value.match(/\b(18\d{2}|19\d{2}|20\d{2})\b/);
    if (match) {
      return Number(match[1]);
    }
  }
  return null;
}

function tokenOverlapRatio(a: string, b: string): number {
  if (!a || !b) return 0;
  const aTokens = new Set(a.split(' ').filter(Boolean));
  const bTokens = new Set(b.split(' ').filter(Boolean));
  if (aTokens.size === 0 || bTokens.size === 0) return 0;
  let shared = 0;
  for (const token of aTokens) {
    if (bTokens.has(token)) shared++;
  }
  return shared / Math.max(aTokens.size, bTokens.size);
}

export function scoreArtworkCandidate(
  query: Pick<ArtworkLookupQuery, 'title' | 'creator' | 'year'>,
  candidate: Pick<ArtworkCandidate, 'title' | 'creator' | 'year'>
): number {
  const qTitle = normalizeTextForMatch(query.title);
  const cTitle = normalizeTextForMatch(candidate.title);
  if (!qTitle || !cTitle) return 0;

  let score = 0;

  if (qTitle === cTitle) {
    score += 70;
  } else if (cTitle.startsWith(`${qTitle} `) || qTitle.startsWith(`${cTitle} `)) {
    score += 52;
  } else {
    const overlap = tokenOverlapRatio(qTitle, cTitle);
    if (overlap < 0.5) {
      return 0;
    }
    score += Math.round(overlap * 55);
  }

  // Year proximity bonus / mismatch penalty
  const qYear = extractYear(query.year);
  const cYear = extractYear(candidate.year);
  if (qYear && cYear) {
    const diff = Math.abs(qYear - cYear);
    if (diff === 0) score += 20;
    else if (diff === 1) score += 14;
    else if (diff <= 3) score += 6;
    else if (diff >= 10) score -= 12;
  }

  // Creator overlap bonus (author, director, showrunner)
  if (query.creator && candidate.creator) {
    const qCreator = normalizeTextForMatch(query.creator);
    const cCreator = normalizeTextForMatch(candidate.creator);
    if (qCreator && cCreator) {
      if (qCreator === cCreator || cCreator.includes(qCreator) || qCreator.includes(cCreator)) {
        score += 20;
      } else {
        const creatorOverlap = tokenOverlapRatio(qCreator, cCreator);
        if (creatorOverlap >= 0.4) {
          score += Math.round(creatorOverlap * 16);
        }
      }
    }
  }

  return score;
}

export function pickBestCandidate(
  query: Pick<ArtworkLookupQuery, 'title' | 'creator' | 'year'>,
  candidates: ArtworkCandidate[],
  minScore = 45
): string | null {
  let bestUrl: string | null = null;
  let bestScore = minScore - 1;

  for (const candidate of candidates) {
    if (!candidate.imageUrl) continue;
    const score = scoreArtworkCandidate(query, candidate);
    if (score > bestScore) {
      bestScore = score;
      bestUrl = candidate.imageUrl;
    }
  }

  return bestUrl;
}

export function upgradeItunesArtworkUrl(rawUrl: string | undefined, format: MediaFormat): string | null {
  if (!rawUrl || typeof rawUrl !== 'string') return null;
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return null;
    parsed.protocol = 'https:';
    const targetSize = format === 'TV Show' ? '400x400bb' : '300x450bb';
    parsed.pathname = parsed.pathname.replace(/\/\d+x\d+bb\.(jpg|jpeg|png|webp)$/i, `/${targetSize}.jpg`);
    return parsed.toString();
  } catch {
    return null;
  }
}

export function upgradeGoogleBooksUrl(rawUrl: string | undefined): string | null {
  if (!rawUrl || typeof rawUrl !== 'string') return null;
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return null;
    parsed.protocol = 'https:';
    parsed.searchParams.delete('edge');
    return parsed.toString();
  } catch {
    return null;
  }
}

async function fetchJsonWithTimeout<T>(
  url: string,
  fetchImpl: typeof fetch,
  timeoutMs = FETCH_TIMEOUT_MS
): Promise<T | null> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetchImpl(url, {
      signal: controller.signal,
      headers: {
        Accept: 'application/json',
        'User-Agent': 'VibeMatch/1.0 (https://vibematch.local)',
      },
    });
    if (!res.ok) return null;
    return (await res.json()) as T;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

interface ItunesResult {
  trackName?: string;
  collectionName?: string;
  artistName?: string;
  releaseDate?: string;
  artworkUrl100?: string;
  artworkUrl60?: string;
}

interface ItunesResponse {
  results?: ItunesResult[];
}

async function lookupItunesArtwork(
  query: ArtworkLookupQuery,
  fetchImpl: typeof fetch
): Promise<string | null> {
  const mediaParam =
    query.format === 'Book'
      ? 'ebook'
      : query.format === 'Movie'
        ? 'movie&entity=movie'
        : 'tvShow&entity=tvSeason';

  const searchTerm =
    query.format === 'Book' && query.creator
      ? `${query.title} ${query.creator.split(/[,&/]/)[0]?.trim() ?? ''}`.trim()
      : query.title;

  const url = `https://itunes.apple.com/search?term=${encodeURIComponent(searchTerm)}&media=${mediaParam}&country=US&limit=8`;
  const data = await fetchJsonWithTimeout<ItunesResponse>(url, fetchImpl);
  if (!data?.results?.length) return null;

  const candidates: ArtworkCandidate[] = [];
  for (const item of data.results) {
    const rawTitle =
      query.format === 'TV Show'
        ? (item.collectionName ?? item.trackName ?? '').replace(/,\s*Season\s+\d+.*$/i, '').trim()
        : (item.trackName ?? item.collectionName ?? '').trim();
    const imageUrl = upgradeItunesArtworkUrl(item.artworkUrl100 ?? item.artworkUrl60, query.format);
    if (!rawTitle || !imageUrl) continue;
    candidates.push({
      title: rawTitle,
      creator: item.artistName,
      year: item.releaseDate,
      imageUrl,
    });
  }

  return pickBestCandidate(query, candidates, 48);
}

interface OpenLibraryDoc {
  title?: string;
  author_name?: string[];
  first_publish_year?: number;
  cover_i?: number;
}

interface OpenLibraryResponse {
  docs?: OpenLibraryDoc[];
}

async function lookupOpenLibraryArtwork(
  query: ArtworkLookupQuery,
  fetchImpl: typeof fetch
): Promise<string | null> {
  const params = new URLSearchParams({
    title: query.title,
    limit: '6',
    fields: 'title,author_name,first_publish_year,cover_i',
  });
  if (query.creator && query.creator !== 'Various') {
    params.set('author', query.creator.split(/[,&/]/)[0]?.trim() ?? query.creator);
  }
  const url = `https://openlibrary.org/search.json?${params.toString()}`;
  const data = await fetchJsonWithTimeout<OpenLibraryResponse>(url, fetchImpl);
  if (!data?.docs?.length) return null;

  const candidates: ArtworkCandidate[] = [];
  for (const doc of data.docs) {
    if (!doc.cover_i || !doc.title) continue;
    candidates.push({
      title: doc.title,
      creator: doc.author_name?.join(', '),
      year: doc.first_publish_year,
      imageUrl: `https://covers.openlibrary.org/b/id/${doc.cover_i}-M.jpg?default=false`,
    });
  }

  return pickBestCandidate(query, candidates, 48);
}

interface GoogleBooksVolume {
  volumeInfo?: {
    title?: string;
    authors?: string[];
    publishedDate?: string;
    imageLinks?: {
      thumbnail?: string;
      smallThumbnail?: string;
    };
  };
}

interface GoogleBooksResponse {
  items?: GoogleBooksVolume[];
}

async function lookupGoogleBooksArtwork(
  query: ArtworkLookupQuery,
  fetchImpl: typeof fetch
): Promise<string | null> {
  const authorPart =
    query.creator && query.creator !== 'Various'
      ? ` inauthor:${query.creator.split(/[,&/]/)[0]?.trim() ?? ''}`
      : '';
  const q = `intitle:${query.title}${authorPart}`.trim();
  const url = `https://www.googleapis.com/books/v1/volumes?q=${encodeURIComponent(q)}&maxResults=5`;
  const data = await fetchJsonWithTimeout<GoogleBooksResponse>(url, fetchImpl);
  if (!data?.items?.length) return null;

  const candidates: ArtworkCandidate[] = [];
  for (const item of data.items) {
    const info = item.volumeInfo;
    const rawThumb = info?.imageLinks?.thumbnail ?? info?.imageLinks?.smallThumbnail;
    const imageUrl = upgradeGoogleBooksUrl(rawThumb);
    if (!info?.title || !imageUrl) continue;
    candidates.push({
      title: info.title,
      creator: info.authors?.join(', '),
      year: info.publishedDate,
      imageUrl,
    });
  }

  return pickBestCandidate(query, candidates, 48);
}

interface TvMazeSearchEntry {
  show?: {
    name?: string;
    premiered?: string;
    network?: { name?: string } | null;
    webChannel?: { name?: string } | null;
    image?: {
      medium?: string;
      original?: string;
    } | null;
  };
}

async function lookupTvMazeArtwork(
  query: ArtworkLookupQuery,
  fetchImpl: typeof fetch
): Promise<string | null> {
  const url = `https://api.tvmaze.com/search/shows?q=${encodeURIComponent(query.title)}`;
  const data = await fetchJsonWithTimeout<TvMazeSearchEntry[]>(url, fetchImpl);
  if (!Array.isArray(data) || data.length === 0) return null;

  const candidates: ArtworkCandidate[] = [];
  for (const entry of data) {
    const show = entry.show;
    const imageUrl = show?.image?.medium ?? show?.image?.original;
    if (!show?.name || !imageUrl) continue;
    const safeUrl = imageUrl.replace(/^http:\/\//i, 'https://');
    candidates.push({
      title: show.name,
      creator: show.network?.name ?? show.webChannel?.name ?? undefined,
      year: show.premiered,
      imageUrl: safeUrl,
    });
  }

  return pickBestCandidate(query, candidates, 48);
}

interface WikiSearchResponse {
  query?: {
    search?: Array<{ title?: string }>;
  };
}

interface WikiSummaryResponse {
  title?: string;
  thumbnail?: {
    source?: string;
  };
}

async function lookupWikipediaArtwork(
  query: ArtworkLookupQuery,
  fetchImpl: typeof fetch
): Promise<string | null> {
  const suffix =
    query.format === 'Book' ? 'novel book' : query.format === 'Movie' ? 'film' : 'TV series';
  const yearToken = extractYear(query.year);
  const searchQuery = [query.title, yearToken ? String(yearToken) : '', suffix].filter(Boolean).join(' ');

  const searchUrl = `https://en.wikipedia.org/w/api.php?action=query&list=search&srsearch=${encodeURIComponent(
    searchQuery
  )}&srlimit=3&format=json&origin=*`;
  const searchData = await fetchJsonWithTimeout<WikiSearchResponse>(searchUrl, fetchImpl, 2500);
  const firstTitle = searchData?.query?.search?.[0]?.title;
  if (!firstTitle) return null;

  // Verify the Wikipedia page title matches the item title reasonably
  const strippedWikiTitle = firstTitle.replace(/\s*\([^)]*\)\s*$/, '').trim();
  if (scoreArtworkCandidate({ title: query.title }, { title: strippedWikiTitle }) < 48) {
    return null;
  }

  const summaryUrl = `https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(
    firstTitle.replace(/ /g, '_')
  )}`;
  const summary = await fetchJsonWithTimeout<WikiSummaryResponse>(summaryUrl, fetchImpl, 2500);
  const thumb = summary?.thumbnail?.source;
  if (!thumb || !thumb.startsWith('https://')) return null;
  return thumb;
}

function getCacheKey(query: ArtworkLookupQuery): string {
  return `${query.format}::${normalizeTextForMatch(query.title)}::${extractYear(query.year) ?? ''}`;
}

export function clearArtworkCache(): void {
  artworkCache.clear();
}

export async function fetchMediaThumbnail(
  query: ArtworkLookupQuery,
  fetchImpl: typeof fetch = fetch,
  useCache = true
): Promise<string | null> {
  if (!query.title.trim()) return null;

  const key = getCacheKey(query);
  if (useCache && artworkCache.has(key)) {
    return artworkCache.get(key) ?? null;
  }

  let resolved: string | null = null;

  if (query.format === 'Book') {
    resolved =
      (await lookupItunesArtwork(query, fetchImpl)) ??
      (await lookupOpenLibraryArtwork(query, fetchImpl)) ??
      (await lookupGoogleBooksArtwork(query, fetchImpl)) ??
      (await lookupWikipediaArtwork(query, fetchImpl));
  } else if (query.format === 'TV Show') {
    resolved =
      (await lookupTvMazeArtwork(query, fetchImpl)) ??
      (await lookupItunesArtwork(query, fetchImpl)) ??
      (await lookupWikipediaArtwork(query, fetchImpl));
  } else {
    resolved =
      (await lookupItunesArtwork(query, fetchImpl)) ??
      (await lookupWikipediaArtwork(query, fetchImpl));
  }

  if (useCache) {
    if (artworkCache.size >= MAX_CACHE_ENTRIES) {
      const oldestKey = artworkCache.keys().next().value;
      if (oldestKey !== undefined) {
        artworkCache.delete(oldestKey);
      }
    }
    artworkCache.set(key, resolved);
  }

  return resolved;
}
