import 'dotenv/config';
import express from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { GoogleGenAI, ThinkingLevel } from '@google/genai';
import type {
  GroundingSource,
  MediaFormat,
  RecommendationItem,
  RecommendationRequest,
} from './src/types.ts';
import { fetchMediaThumbnail } from './src/utils/artwork.ts';
import {
  filterOutExcludedRecommendations,
  sanitizeExcludeTitles,
} from './src/utils/searchContinuation.ts';
import { isBooksOnlySelection } from './src/utils/streamingRules.ts';
import { normalizePositiveInt, normalizeRuntime } from './src/utils/mediaDuration.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const VALID_FORMATS: MediaFormat[] = ['Book', 'Movie', 'TV Show'];

function clampSlider(val: unknown): number {
  const num = typeof val === 'number' ? val : Number(val);
  if (!Number.isFinite(num)) return 3;
  return Math.min(5, Math.max(1, Math.round(num)));
}

function sanitizeText(val: unknown, maxLen: number): string {
  if (typeof val !== 'string') return '';
  return val.trim().slice(0, maxLen);
}

function safeHttpUrl(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  try {
    const parsed = new URL(raw);
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return parsed.toString();
    }
    return null;
  } catch {
    return null;
  }
}

function getFormatDistributionText(formats: MediaFormat[]): string {
  if (formats.length === 3) {
    return 'Return 6 total recommendations: exactly 2 Books, 2 Movies, and 2 TV Shows.';
  }
  if (formats.length === 2) {
    return `Return 6 total recommendations: exactly 3 ${formats[0]}s and 3 ${formats[1]}s.`;
  }
  return `Return 6 total recommendations: all 6 must be ${formats[0]}s.`;
}

function describeScale(value: number, lowLabel: string, highLabel: string): string {
  const labels = [
    `1/5 (strongly ${lowLabel})`,
    `2/5 (leaning ${lowLabel})`,
    `3/5 (balanced between ${lowLabel} and ${highLabel})`,
    `4/5 (leaning ${highLabel})`,
    `5/5 (strongly ${highLabel})`,
  ];
  return labels[value - 1] ?? labels[2];
}

function extractJsonPayload(rawText: string): {
  curatorNote?: string;
  recommendations?: unknown[];
} {
  const cleaned = rawText
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();

  const firstBrace = cleaned.indexOf('{');
  const lastBrace = cleaned.lastIndexOf('}');
  if (firstBrace !== -1 && lastBrace > firstBrace) {
    const slice = cleaned.slice(firstBrace, lastBrace + 1);
    return JSON.parse(slice) as { curatorNote?: string; recommendations?: unknown[] };
  }

  const firstBracket = cleaned.indexOf('[');
  const lastBracket = cleaned.lastIndexOf(']');
  if (firstBracket !== -1 && lastBracket > firstBracket) {
    const slice = cleaned.slice(firstBracket, lastBracket + 1);
    return { recommendations: JSON.parse(slice) as unknown[] };
  }

  throw new Error('Could not parse structured JSON from model response.');
}

function normalizeRecommendation(
  raw: unknown,
  idx: number,
  allowedFormats: MediaFormat[],
  selectedServices: string[],
  anyStreaming: boolean
): RecommendationItem | null {
  if (!raw || typeof raw !== 'object') return null;
  const item = raw as Record<string, unknown>;

  const rawFormat = String(item.format ?? '').trim();
  let format: MediaFormat = allowedFormats[0];
  if (rawFormat.toLowerCase().includes('book') && allowedFormats.includes('Book')) {
    format = 'Book';
  } else if (rawFormat.toLowerCase().includes('movie') && allowedFormats.includes('Movie')) {
    format = 'Movie';
  } else if (
    (rawFormat.toLowerCase().includes('tv') || rawFormat.toLowerCase().includes('show') || rawFormat.toLowerCase().includes('series')) &&
    allowedFormats.includes('TV Show')
  ) {
    format = 'TV Show';
  } else if (VALID_FORMATS.includes(rawFormat as MediaFormat) && allowedFormats.includes(rawFormat as MediaFormat)) {
    format = rawFormat as MediaFormat;
  }

  const title = sanitizeText(item.title, 180);
  const creator = sanitizeText(item.creator, 160);
  const whyItFits = sanitizeText(item.whyItFits, 700);
  if (!title || !whyItFits) return null;

  const yearRaw = item.year;
  const year =
    typeof yearRaw === 'number' || typeof yearRaw === 'string'
      ? String(yearRaw).trim().slice(0, 16)
      : 'Recent';

  const whereToFind = Array.isArray(item.whereToFind)
    ? item.whereToFind
        .map((v) => sanitizeText(v, 80))
        .filter(Boolean)
        .slice(0, 5)
    : typeof item.whereToFind === 'string'
      ? [sanitizeText(item.whereToFind, 120)].filter(Boolean)
      : [];

  const vibeTags = Array.isArray(item.vibeTags)
    ? item.vibeTags
        .map((v) => sanitizeText(v, 36))
        .filter(Boolean)
        .slice(0, 4)
    : [];

  const modelMatched = Array.isArray(item.matchedServices)
    ? item.matchedServices.map((v) => sanitizeText(v, 80)).filter(Boolean)
    : [];

  // Reconcile matchedServices against user's checked services
  const matchedServices = anyStreaming
    ? []
    : Array.from(
        new Set(
          selectedServices.filter((svc) => {
            const svcLower = svc.toLowerCase();
            return (
              modelMatched.some((m) => m.toLowerCase() === svcLower || m.toLowerCase().includes(svcLower)) ||
              whereToFind.some(
                (w) =>
                  w.toLowerCase().includes(svcLower) ||
                  (svcLower.includes('pbs') && w.toLowerCase().includes('pbs')) ||
                  (svcLower.includes('free / library') &&
                    (w.toLowerCase().includes('tubi') ||
                      w.toLowerCase().includes('hoopla') ||
                      w.toLowerCase().includes('kanopy') ||
                      w.toLowerCase().includes('libby')))
              )
            );
          })
        )
      );

  const slug = title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 40);

  const rawRating = item.rating;
  const parsedRating = typeof rawRating === 'number' ? rawRating : Number(rawRating);
  const rating =
    rawRating !== null &&
    rawRating !== undefined &&
    rawRating !== '' &&
    Number.isFinite(parsedRating) &&
    parsedRating >= 1 &&
    parsedRating <= 5
      ? Math.round(parsedRating * 10) / 10
      : null;

  const ratingSource = rating ? sanitizeText(item.ratingSource, 48) || undefined : undefined;
  const ratingDetail = rating ? sanitizeText(item.ratingDetail, 48) || undefined : undefined;

  const runtime = format === 'Movie' ? normalizeRuntime(item.runtime) : null;
  const audiobookRuntime =
    format === 'Book' ? normalizeRuntime(item.audiobookRuntime ?? item.runtime) : null;
  const episodeCount =
    format === 'TV Show' ? normalizePositiveInt(item.episodeCount ?? item.episodes, 10_000) : null;
  const seasonCount =
    format === 'TV Show' ? normalizePositiveInt(item.seasonCount ?? item.seasons, 100) : null;

  return {
    id: `${format.toLowerCase().replace(/\s+/g, '-')}-${slug}-${year}-${idx}`,
    format,
    title,
    year,
    creator: creator || 'Various',
    isHiddenGem: Boolean(item.isHiddenGem),
    rating,
    ratingSource,
    ratingDetail,
    whereToFind: whereToFind.length > 0 ? whereToFind : format === 'Book' ? ['Print', 'Audiobook', 'Libby / Hoopla'] : ['Check JustWatch US'],
    matchedServices,
    vibeTags: vibeTags.length > 0 ? vibeTags : ['Atmospheric', 'Character-Driven'],
    whyItFits,
    runtime,
    audiobookRuntime,
    episodeCount,
    seasonCount,
  };
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '100kb' }));

  app.post('/api/recommend', async (req, res) => {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      res.status(500).json({
        error:
          'GEMINI_API_KEY is not configured on the server. Add it in Settings > Secrets to generate recommendations.',
      });
      return;
    }

    const body = (req.body ?? {}) as Partial<RecommendationRequest>;
    const formats = Array.isArray(body.formats)
      ? body.formats.filter((f): f is MediaFormat => VALID_FORMATS.includes(f as MediaFormat))
      : [];

    if (formats.length === 0) {
      res.status(400).json({ error: 'Select at least one media format (Book, Movie, or TV Show).' });
      return;
    }

    const includeHiddenGems = Boolean(body.includeHiddenGems);
    const anyStreaming = body.anyStreaming !== false;
    const streamingServices = Array.isArray(body.streamingServices)
      ? body.streamingServices.map((s) => sanitizeText(s, 60)).filter(Boolean).slice(0, 25)
      : [];
    const moodDescription = sanitizeText(body.moodDescription, 1200);
    const preferredCreators = sanitizeText(body.preferredCreators, 400);
    const exclusions = sanitizeText(body.exclusions, 400);
    const excludeTitles = sanitizeExcludeTitles(body.excludeTitles, 60);

    const sliders = {
      emotionalTone: clampSlider(body.sliders?.emotionalTone),
      pacing: clampSlider(body.sliders?.pacing),
      storyFocus: clampSlider(body.sliders?.storyFocus),
      settingEra: clampSlider(body.sliders?.settingEra),
    };

    const anchorTitle =
      body.anchorTitle && typeof body.anchorTitle === 'object'
        ? {
            title: sanitizeText(body.anchorTitle.title, 180),
            format: VALID_FORMATS.includes(body.anchorTitle.format as MediaFormat)
              ? (body.anchorTitle.format as MediaFormat)
              : 'Book',
            creator: sanitizeText(body.anchorTitle.creator, 160),
            whyItFits: sanitizeText(body.anchorTitle.whyItFits, 500),
          }
        : null;

    if (!moodDescription && !anchorTitle?.title) {
      res.status(400).json({ error: 'Please describe your mood or choose a starter vibe preset.' });
      return;
    }

    const ai = new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });

    const booksOnly = isBooksOnlySelection(formats);
    const effectiveAnyStreaming = booksOnly ? true : anyStreaming;
    const effectiveStreamingServices = booksOnly ? [] : streamingServices;

    const streamingConstraint = booksOnly
      ? `BOOK EDITION & LIBRARY AVAILABILITY (US MARKET):
The user is searching exclusively for Books, so no video streaming service is needed. List accurate book editions and public library availability (e.g., Print, Audiobook, E-book, Libby / Hoopla) in "whereToFind", and set "matchedServices": [].`
      : !effectiveAnyStreaming && effectiveStreamingServices.length > 0
        ? `STRICT STREAMING CONSTRAINT (US MARKET):
The user has restricted Movies and TV Shows ONLY to titles currently streaming in the United States on at least one of these services: ${effectiveStreamingServices.join(', ')}.
Use Google Search to verify current US streaming availability before finalizing any Movie or TV Show pick. Do NOT recommend a Movie or TV Show that is only available to rent/buy or on a service outside that list.
For any Book picks (if Books is selected), still include Book recommendations and prioritize titles available via public libraries (Libby / Hoopla) as well as standard Print and Audiobook editions.`
        : `STREAMING & FORMAT AVAILABILITY (US MARKET):
Use Google Search to verify where each Movie or TV Show is currently streaming in the United States (e.g., Netflix, Prime Video, Hulu, Max, Apple TV+, Peacock, PBS Passport, BritBox, Acorn TV, Criterion Channel, Tubi, Kanopy, etc.), and list accurate book formats (e.g., Print, Audiobook, Libby / Hoopla) for Books.`;

    const hiddenGemsDirective = includeHiddenGems
      ? `INCLUDE HIDDEN GEMS MODE IS ON:
Actively blend under-the-radar discoveries alongside accessible favorites—dedicate roughly half (2 to 4) of the 6 picks to hidden gems such as independent or international films, British/BBC/PBS/Acorn TV/BritBox series, and critically praised midlist or small-press books with strong atmospheric craft, while filling the remaining slots with well-crafted, more recognizable works that fit the mood.
Set "isHiddenGem": true ONLY on those under-the-radar hidden gem picks, and "isHiddenGem": false on mainstream or widely known titles.`
      : `STANDARD DISCOVERY MODE (INCLUDE HIDDEN GEMS IS OFF):
Focus primarily on widely recognized, critically acclaimed, and broadly accessible books, films, and series that match the requested atmosphere rather than obscure deep cuts.
Set "isHiddenGem": false for mainstream/widely known titles (only set "isHiddenGem": true if a title is genuinely an obscure or under-the-radar pick).`;

    const anchorDirective = anchorTitle?.title
      ? `ANCHOR TITLE ("MORE LIKE THIS" REQUEST):
The user specifically wants 6 NEW matches that share the emotional cadence, narrative voice, atmosphere, and craftsmanship of:
"${anchorTitle.title}" (${anchorTitle.format}, by ${anchorTitle.creator})
Why they liked it: ${anchorTitle.whyItFits}
Do NOT include "${anchorTitle.title}" itself in the 6 results. Keep all active format, exclusion, Include Hidden Gems, and streaming constraints intact.`
      : '';

    const excludeTitlesDirective =
      excludeTitles.length > 0
        ? `PREVIOUSLY SHOWN TITLES — DO NOT REPEAT:
The user already saw and passed on the following titles during this search:
${excludeTitles.map((t) => `- ${t}`).join('\n')}
You MUST curate 6 completely fresh, different titles. Do NOT repeat any title listed above, and explore new authors, directors, or sub-angles that still faithfully match the requested mood, pacing, formats, exclusions, and availability constraints.`
        : '';

    const systemInstruction = `You are Books, TV, and Movies Vibe Match, a deeply read, cinema-literate cultural curator specializing in mood, narrative voice, emotional arc, and atmospheric storytelling.
Never rely on lazy surface-level genre tags. Prioritize emotional resonance, prose/visual texture, pacing, and character dynamics.
Always use Google Search to verify real titles, creators, release years, and current US streaming or library availability.
Return ONLY valid JSON with no markdown code fences or extra commentary outside the JSON object.`;

    const prompt = `Curate 6 recommendations tailored to the user's exact atmospheric profile.

SELECTED FORMATS: ${formats.join(', ')}
${getFormatDistributionText(formats)}

USER MOOD DESCRIPTION:
${moodDescription || 'Match the exact atmosphere and emotional resonance of the anchor title below.'}

ATMOSPHERIC SLIDERS:
- Emotional Tone: ${describeScale(sliders.emotionalTone, 'Cozy & Uplifting', 'Dark & Bleak')}
- Pacing: ${describeScale(sliders.pacing, 'Meditative & Slow-Burn', 'Fast & Propulsive')}
- Story Focus: ${describeScale(sliders.storyFocus, 'Character & Relationships', 'Plot & High Stakes')}
- Setting / Era: ${describeScale(sliders.settingEra, 'Grounded & Contemporary', 'Historical or Speculative')}

SPECIFIC AUTHORS, ACTORS, OR DIRECTORS TO INCLUDE:
${preferredCreators || 'None specified'}
${preferredCreators ? 'Prioritize including verified titles written by, starring, or directed/created by the people named above—whenever they genuinely align with the requested mood, pacing, formats, exclusions, and streaming constraints.' : ''}

THINGS TO AVOID (EXCLUSIONS):
${exclusions || 'None specified'}

${hiddenGemsDirective}

${streamingConstraint}

${anchorDirective}

${excludeTitlesDirective}

PUBLISHED REVIEW RATINGS (1–5 STARS):
For each title, look up its real published reader or viewer/critic rating (e.g., Goodreads for Books; Letterboxd, IMDb, or Rotten Tomatoes for Movies & TV Shows). Convert 10-point or percentage scores accurately onto a 1.0–5.0 star scale rounded to 1 decimal (for example: 8.2/10 IMDb -> 4.1, 90% Rotten Tomatoes -> 4.5), and provide "ratingSource" (e.g., "Goodreads", "Letterboxd", "IMDb") plus "ratingDetail" if converted (e.g., "8.2/10"). If a verified published rating cannot be confirmed, set "rating": null.

RUNTIME & EPISODE COUNTS (REQUIRED FOR EVERY PICK):
Use Google Search to verify accurate length details for every recommendation:
- For every Movie: set "runtime" to its theatrical runtime formatted concisely like "1h 58m" or "2h 14m" (set "audiobookRuntime", "episodeCount", and "seasonCount" to null).
- For every Book: set "audiobookRuntime" to the standard unabridged audiobook listening duration formatted concisely like "11h 24m" (check Audible, Libro.fm, or Libby; set to null only if no audiobook edition exists; set "runtime", "episodeCount", and "seasonCount" to null).
- For every TV Show: set "episodeCount" to the integer total number of released episodes across all aired seasons (e.g., 8, 24) and "seasonCount" to the integer total number of aired seasons (e.g., 1, 3) (set "runtime" and "audiobookRuntime" to null).

OUTPUT SCHEMA (return ONLY this JSON object, nothing else):
{
  "curatorNote": "One concise sentence describing the curatorial thread connecting these 6 picks.",
  "recommendations": [
    {
      "format": "Book" | "Movie" | "TV Show",
      "title": "Exact verified title",
      "year": 2021,
      "creator": "Author, Director, or Showrunner/Network",
      "isHiddenGem": true,
      "rating": 4.2,
      "ratingSource": "Goodreads",
      "ratingDetail": "optional original score if converted, e.g. 8.4/10",
      "runtime": "1h 58m (for Movies only, else null)",
      "audiobookRuntime": "11h 24m (for Books only, else null)",
      "episodeCount": 16,
      "seasonCount": 2,
      "whereToFind": ["Verified US streaming platform(s) or Book formats like Print, Audiobook, Libby / Hoopla"],
      "matchedServices": ["Subset of the user's selected services that carry this title, or [] if Any/Book"],
      "vibeTags": ["3 to 4 concise atmospheric descriptors, 1-3 words each"],
      "whyItFits": "2-3 spoiler-free sentences explaining specifically how the tone, pacing, and emotional arc match the user's sliders and mood."
    }
  ]
}`;

    const isRateLimitOrQuotaError = (err: unknown): boolean => {
      const msg = err instanceof Error ? err.message : String(err);
      return msg.includes('RESOURCE_EXHAUSTED') || msg.includes('429') || msg.includes('503');
    };

    const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

    try {
      let response;
      let usedModel = 'gemini-4-hydrogen';
      let searchGrounded = true;

      try {
        response = await ai.models.generateContent({
          model: 'gemini-4-hydrogen',
          contents: prompt,
          config: {
            systemInstruction,
            thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
            tools: [{ googleSearch: {} }],
          },
        });
      } catch (primaryErr: unknown) {
        if (!isRateLimitOrQuotaError(primaryErr)) {
          throw primaryErr;
        }
        await sleep(1000);
        try {
          usedModel = 'gemini-3.1-flash-lite';
          response = await ai.models.generateContent({
            model: 'gemini-3.1-flash-lite',
            contents: prompt,
            config: {
              systemInstruction,
              thinkingConfig: { thinkingLevel: ThinkingLevel.MINIMAL },
              tools: [{ googleSearch: {} }],
            },
          });
        } catch (liteErr: unknown) {
          if (!isRateLimitOrQuotaError(liteErr)) {
            throw liteErr;
          }
          await sleep(1200);
          // Final fallback: real Gemini generation without Search grounding if Search quota is exhausted
          usedModel = 'gemini-3.1-flash-lite';
          searchGrounded = false;
          response = await ai.models.generateContent({
            model: 'gemini-3.1-flash-lite',
            contents: prompt,
            config: {
              systemInstruction,
              thinkingConfig: { thinkingLevel: ThinkingLevel.MINIMAL },
              responseMimeType: 'application/json',
            },
          });
        }
      }

      const rawText = response.text ?? '';
      if (!rawText) {
        res.status(502).json({ error: 'The curator returned an empty response. Please try again.' });
        return;
      }

      let parsed: { curatorNote?: string; recommendations?: unknown[] };
      try {
        parsed = extractJsonPayload(rawText);
      } catch {
        // One structured repair attempt if JSON framing slipped
        const repairResponse = await ai.models.generateContent({
          model: usedModel,
          contents: `Convert the following curated recommendations into valid JSON matching {"curatorNote": string, "recommendations": [{"format": "Book"|"Movie"|"TV Show", "title": string, "year": number|string, "creator": string, "isHiddenGem": boolean, "rating": number|null, "ratingSource": string, "ratingDetail": string, "runtime": string|null, "audiobookRuntime": string|null, "episodeCount": number|null, "seasonCount": number|null, "whereToFind": string[], "matchedServices": string[], "vibeTags": string[], "whyItFits": string}]}. Return ONLY JSON:\n\n${rawText}`,
          config: {
            responseMimeType: 'application/json',
          },
        });
        parsed = extractJsonPayload(repairResponse.text ?? '{}');
      }

      const rawItems = Array.isArray(parsed.recommendations) ? parsed.recommendations : [];
      const normalized = rawItems
        .map((item, idx) =>
          normalizeRecommendation(item, idx, formats, effectiveStreamingServices, effectiveAnyStreaming)
        )
        .filter((item): item is RecommendationItem => item !== null);

      const deduped = filterOutExcludedRecommendations(normalized, excludeTitles);
      const recommendations = (deduped.length > 0 ? deduped : normalized).slice(0, 6);

      if (recommendations.length === 0) {
        res.status(502).json({ error: 'Could not format recommendations cleanly. Please try again.' });
        return;
      }

      const chunks = response.candidates?.[0]?.groundingMetadata?.groundingChunks ?? [];
      const seenUris = new Set<string>();
      const sources: GroundingSource[] = [];
      for (const chunk of chunks) {
        const uri = safeHttpUrl(chunk.web?.uri);
        const title = sanitizeText(chunk.web?.title, 120);
        if (uri && !seenUris.has(uri)) {
          seenUris.add(uri);
          sources.push({ uri, title: title || new URL(uri).hostname });
        }
        if (sources.length >= 8) break;
      }

      const enrichedRecommendations = await Promise.all(
        recommendations.map(async (item) => {
          const thumbnailUrl = await fetchMediaThumbnail({
            title: item.title,
            format: item.format,
            creator: item.creator,
            year: item.year,
          });
          return {
            ...item,
            thumbnailUrl,
          };
        })
      );

      res.json({
        curatorNote: sanitizeText(parsed.curatorNote, 280) || undefined,
        recommendations: enrichedRecommendations,
        sources,
        searchGrounded,
      });
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Failed to generate recommendations.';
      console.error('Gemini API error:', message);
      if (message.includes('API_KEY_INVALID') || message.includes('PERMISSION_DENIED') || message.includes('403')) {
        res.status(403).json({
          error: 'Gemini API key issue. Please verify your GEMINI_API_KEY in Settings > Secrets.',
        });
        return;
      }
      if (message.includes('RESOURCE_EXHAUSTED') || message.includes('429')) {
        res.status(429).json({
          error:
            'Gemini API quota exceeded (429). Please wait a moment and try again, or select a billing-enabled API key in Settings > Secrets to increase your quota.',
        });
        return;
      }
      res.status(502).json({ error: message });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Books, TV, and Movies Vibe Match server running on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start Books, TV, and Movies Vibe Match server:', err);
  process.exit(1);
});
