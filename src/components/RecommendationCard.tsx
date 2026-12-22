import React from 'react';
import {
  Bookmark,
  BookOpen,
  CheckCircle2,
  Clock,
  Compass,
  ExternalLink,
  Film,
  Gem,
  Headphones,
  Layers,
  Star,
  Tv,
} from 'lucide-react';
import type { MediaFormat, RecommendationItem } from '../types.ts';
import { formatMediaLength, type FormattedMediaLength } from '../utils/mediaDuration.ts';
import { buildMoreInfoUrl } from '../utils/moreInfoUrl.ts';
import { MediaThumbnail } from './MediaThumbnail.tsx';

interface RecommendationCardProps {
  item: RecommendationItem;
  isSaved: boolean;
  onToggleSave: (item: RecommendationItem) => void;
  onMoreLikeThis: (item: RecommendationItem) => void;
  isLoading: boolean;
}

function getFormatIcon(format: MediaFormat) {
  switch (format) {
    case 'Book':
      return <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />;
    case 'Movie':
      return <Film className="h-3.5 w-3.5" aria-hidden="true" />;
    case 'TV Show':
      return <Tv className="h-3.5 w-3.5" aria-hidden="true" />;
  }
}

function getLengthIcon(kind: FormattedMediaLength['kind']) {
  switch (kind) {
    case 'movie':
      return <Clock className="h-3.5 w-3.5 shrink-0 text-stone-400 dark:text-stone-500" aria-hidden="true" />;
    case 'audiobook':
      return <Headphones className="h-3.5 w-3.5 shrink-0 text-stone-400 dark:text-stone-500" aria-hidden="true" />;
    case 'tv':
      return <Layers className="h-3.5 w-3.5 shrink-0 text-stone-400 dark:text-stone-500" aria-hidden="true" />;
  }
}

export const RecommendationCard: React.FC<RecommendationCardProps> = ({
  item,
  isSaved,
  onToggleSave,
  onMoreLikeThis,
  isLoading,
}) => {
  const hasMatchedServices = item.matchedServices.length > 0;
  const moreInfoUrl = buildMoreInfoUrl(item);
  const mediaLength = formatMediaLength(item);

  return (
    <article className="flex h-full flex-col justify-between rounded-xl border border-stone-200/90 bg-white p-6 transition-colors hover:border-stone-300 dark:border-stone-800 dark:bg-[#1E1B18] dark:hover:border-stone-700">
      <div>
        {/* Thumbnail + Editorial Header */}
        <div className="flex items-start gap-4">
          <MediaThumbnail
            src={item.thumbnailUrl}
            title={item.title}
            format={item.format}
            year={item.year}
            size="card"
          />

          <div className="min-w-0 flex-1">
            {/* Clean Editorial Kicker (Format · Year · Optional Hidden Gem designation) */}
            <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1">
              <div className="flex flex-wrap items-center gap-1.5 text-xs font-medium text-stone-500 dark:text-stone-400">
                <span className="inline-flex items-center gap-1 font-semibold text-[#9A3412] dark:text-amber-400">
                  {getFormatIcon(item.format)}
                  <span>{item.format}</span>
                </span>
                <span aria-hidden="true">·</span>
                <span className="font-mono tabular-nums">{item.year}</span>
              </div>

              {item.isHiddenGem && (
                <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#9A3412] whitespace-nowrap shrink-0 dark:text-amber-400">
                  <Gem className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Hidden Gem</span>
                </span>
              )}
            </div>

            {/* Title */}
            <h3 className="mt-1.5 font-serif text-xl leading-snug font-semibold text-stone-900 dark:text-stone-100">
              {item.title}
            </h3>

            {/* Creator */}
            <p className="mt-1 text-xs font-medium text-stone-600 dark:text-stone-400">
              {item.creator}
            </p>

            {/* Movie Runtime, Audiobook Runtime, or TV Series Episode Count */}
            {mediaLength && (
              <p
                className="mt-1.5 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-xs text-stone-600 dark:text-stone-400"
                aria-label={mediaLength.ariaLabel}
              >
                {getLengthIcon(mediaLength.kind)}
                {mediaLength.prefix && (
                  <span className="text-stone-500 dark:text-stone-400">
                    {mediaLength.prefix}:
                  </span>
                )}
                <span className="font-mono font-medium text-stone-800 tabular-nums dark:text-stone-200">
                  {mediaLength.value}
                </span>
                {mediaLength.secondary && (
                  <span className="text-stone-500 dark:text-stone-400">
                    {mediaLength.secondary}
                  </span>
                )}
              </p>
            )}

            {/* Published Review Rating (1-5 stars) */}
            {typeof item.rating === 'number' && (
              <div
                className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-stone-600 dark:text-stone-400"
                aria-label={`Published rating: ${item.rating.toFixed(1)} out of 5 stars${
                  item.ratingSource ? ` on ${item.ratingSource}` : ''
                }`}
              >
                <div className="inline-flex items-center gap-1.5">
                  <div className="flex items-center gap-0.5" aria-hidden="true">
                    {[1, 2, 3, 4, 5].map((starIndex) => {
                      const fillRatio = Math.min(1, Math.max(0, item.rating! - (starIndex - 1)));
                      return (
                        <span key={starIndex} className="relative inline-block h-3.5 w-3.5">
                          <Star className="h-3.5 w-3.5 text-stone-300 dark:text-stone-700" />
                          {fillRatio > 0 && (
                            <span
                              className="absolute inset-0 overflow-hidden"
                              style={{ width: `${Math.round(fillRatio * 100)}%` }}
                            >
                              <Star className="h-3.5 w-3.5 fill-amber-600 text-amber-600 dark:fill-amber-400 dark:text-amber-400" />
                            </span>
                          )}
                        </span>
                      );
                    })}
                  </div>
                  <span className="font-mono font-semibold text-stone-800 tabular-nums dark:text-stone-200">
                    {item.rating.toFixed(1)}
                  </span>
                </div>
                {item.ratingSource && (
                  <>
                    <span className="hidden sm:inline" aria-hidden="true">
                      ·
                    </span>
                    <span>
                      {item.ratingSource}
                      {item.ratingDetail ? ` (${item.ratingDetail})` : ''}
                    </span>
                  </>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Where to Find It */}
        <div className="mt-4 rounded-lg border border-stone-200/80 bg-[#FAF7F2] px-3.5 py-2.5 dark:border-stone-800 dark:bg-[#161412]">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-[11px] font-semibold tracking-wider text-stone-500 uppercase dark:text-stone-400">
              Where to Find It
            </span>
            {hasMatchedServices && (
              <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-800 dark:text-emerald-400">
                <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                <span>In your services</span>
              </span>
            )}
          </div>
          <p className="mt-1 text-xs font-medium leading-relaxed text-stone-800 dark:text-stone-200">
            {item.whereToFind.map((place, idx) => {
              const isMatch = item.matchedServices.some(
                (m) =>
                  place.toLowerCase().includes(m.toLowerCase()) ||
                  m.toLowerCase().includes(place.toLowerCase())
              );
              return (
                <React.Fragment key={`${place}-${idx}`}>
                  {idx > 0 && <span className="mx-1.5 text-stone-400" aria-hidden="true">·</span>}
                  <span
                    className={
                      isMatch
                        ? 'font-semibold text-[#9A3412] underline decoration-[#9A3412]/40 underline-offset-2 dark:text-amber-400 dark:decoration-amber-400/40'
                        : ''
                    }
                  >
                    {place}
                  </span>
                </React.Fragment>
              );
            })}
          </p>
        </div>

        {/* Vibe Tags (unboxed editorial descriptors) */}
        <div className="mt-4 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs font-medium text-stone-600 dark:text-stone-400">
          {item.vibeTags.map((tag, idx) => (
            <React.Fragment key={`${tag}-${idx}`}>
              {idx > 0 && (
                <span className="text-stone-300 dark:text-stone-700" aria-hidden="true">
                  /
                </span>
              )}
              <span>{tag}</span>
            </React.Fragment>
          ))}
        </div>

        {/* Why It Fits Your Mood */}
        <p className="mt-3.5 text-sm leading-relaxed text-stone-700 dark:text-stone-300">
          {item.whyItFits}
        </p>
      </div>

      {/* Quick Actions */}
      <div className="mt-6 flex flex-wrap items-center justify-between gap-2 border-t border-stone-200/70 pt-4 dark:border-stone-800">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => onMoreLikeThis(item)}
            disabled={isLoading}
            className="inline-flex min-h-[38px] cursor-pointer items-center gap-1.5 rounded-lg border border-stone-200 bg-[#FAF7F2] px-3 py-1.5 text-xs font-semibold text-stone-800 whitespace-nowrap shrink-0 transition-colors hover:border-[#9A3412]/40 hover:bg-[#9A3412]/5 hover:text-[#9A3412] disabled:cursor-not-allowed disabled:opacity-50 dark:border-stone-700 dark:bg-[#161412] dark:text-stone-200 dark:hover:border-amber-500/40 dark:hover:text-amber-400"
          >
            <Compass className="h-3.5 w-3.5" aria-hidden="true" />
            <span>More Like This</span>
          </button>

          <a
            href={moreInfoUrl}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={`More info about ${item.title} on the web (opens in a new tab)`}
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-stone-200 bg-white px-3 py-1.5 text-xs font-semibold text-stone-700 whitespace-nowrap shrink-0 transition-colors hover:border-stone-300 hover:bg-stone-100 hover:text-stone-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#9A3412] dark:border-stone-700 dark:bg-[#1E1B18] dark:text-stone-300 dark:hover:border-stone-600 dark:hover:bg-stone-800 dark:hover:text-stone-100 dark:focus-visible:outline-amber-500"
          >
            <span>More Info</span>
            <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
          </a>
        </div>

        <button
          type="button"
          onClick={() => onToggleSave(item)}
          aria-pressed={isSaved}
          aria-label={isSaved ? `Remove ${item.title} from Watch/Read List` : `Save ${item.title} to Watch/Read List`}
          className={`inline-flex min-h-[38px] cursor-pointer items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
            isSaved
              ? 'border-[#9A3412] bg-[#9A3412]/10 text-[#9A3412] dark:border-amber-500 dark:bg-amber-500/15 dark:text-amber-300'
              : 'border-stone-200 bg-white text-stone-700 hover:bg-stone-100 dark:border-stone-700 dark:bg-[#1E1B18] dark:text-stone-300 dark:hover:bg-stone-800'
          }`}
        >
          <Bookmark
            className={`h-3.5 w-3.5 ${isSaved ? 'fill-current' : ''}`}
            aria-hidden="true"
          />
          <span>{isSaved ? 'Saved' : 'Save'}</span>
        </button>
      </div>
    </article>
  );
};
