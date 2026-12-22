import React, { useEffect, useState } from 'react';
import { BookOpen, Film, Tv } from 'lucide-react';
import type { MediaFormat } from '../types.ts';

interface MediaThumbnailProps {
  src?: string | null;
  title: string;
  format: MediaFormat;
  year?: number | string;
  size?: 'card' | 'drawer';
}

function getAltLabel(title: string, format: MediaFormat): string {
  switch (format) {
    case 'Book':
      return `${title} book cover`;
    case 'Movie':
      return `${title} movie poster`;
    case 'TV Show':
      return `${title} TV show poster`;
  }
}

function getFallbackStyles(format: MediaFormat): {
  surface: string;
  accent: string;
  icon: React.ReactNode;
} {
  switch (format) {
    case 'Book':
      return {
        surface:
          'bg-gradient-to-br from-[#F3ECE1] via-[#E9DFCF] to-[#DED0BC] dark:from-[#2B2520] dark:via-[#231E1A] dark:to-[#1B1714]',
        accent: 'text-[#9A3412] dark:text-amber-400',
        icon: <BookOpen className="h-4 w-4" aria-hidden="true" />,
      };
    case 'Movie':
      return {
        surface:
          'bg-gradient-to-br from-[#EAE6E1] via-[#DFDAD3] to-[#CFC8BF] dark:from-[#262320] dark:via-[#1F1D1B] dark:to-[#181614]',
        accent: 'text-stone-700 dark:text-amber-400',
        icon: <Film className="h-4 w-4" aria-hidden="true" />,
      };
    case 'TV Show':
      return {
        surface:
          'bg-gradient-to-br from-[#EAECE7] via-[#DDE1D8] to-[#CDD3C7] dark:from-[#232622] dark:via-[#1D201C] dark:to-[#161916]',
        accent: 'text-stone-700 dark:text-amber-400',
        icon: <Tv className="h-4 w-4" aria-hidden="true" />,
      };
  }
}

export const MediaThumbnail: React.FC<MediaThumbnailProps> = ({
  src,
  title,
  format,
  year,
  size = 'card',
}) => {
  const [hasError, setHasError] = useState(false);
  const [isLoaded, setIsLoaded] = useState(false);

  useEffect(() => {
    setHasError(false);
    setIsLoaded(false);
  }, [src]);

  const dimensions =
    size === 'drawer'
      ? 'h-[66px] w-[44px] rounded'
      : 'h-[108px] w-[72px] sm:h-[120px] sm:w-[80px] rounded-md';

  const showImage = Boolean(src) && !hasError;
  const fallback = getFallbackStyles(format);

  return (
    <div
      data-testid="media-thumbnail"
      data-loaded={showImage && isLoaded ? 'true' : 'false'}
      className={`relative shrink-0 overflow-hidden border border-stone-200/90 bg-stone-100 shadow-2xs dark:border-stone-700/80 dark:bg-stone-900 ${dimensions}`}
    >
      {showImage ? (
        <>
          {!isLoaded && (
            <div
              aria-hidden="true"
              className="absolute inset-0 animate-pulse bg-stone-200/70 dark:bg-stone-800/70"
            />
          )}
          <img
            src={src!}
            alt={getAltLabel(title, format)}
            loading="lazy"
            decoding="async"
            referrerPolicy="no-referrer"
            onLoad={(e) => {
              if (e.currentTarget.naturalWidth <= 1 || e.currentTarget.naturalHeight <= 1) {
                setHasError(true);
              } else {
                setIsLoaded(true);
              }
            }}
            onError={() => setHasError(true)}
            className={`h-full w-full object-cover transition-opacity duration-200 ${
              isLoaded ? 'opacity-100' : 'opacity-0'
            }`}
          />
        </>
      ) : (
        <div
          role="img"
          aria-label={getAltLabel(title, format)}
          className={`flex h-full w-full flex-col items-center justify-between p-1.5 text-center ${fallback.surface}`}
        >
          <span className={`mt-0.5 ${fallback.accent}`}>{fallback.icon}</span>
          {size === 'card' && (
            <>
              <span className="line-clamp-3 font-serif text-[10px] leading-tight font-semibold text-stone-800 dark:text-stone-200">
                {title}
              </span>
              {year && (
                <span className="font-mono text-[9px] text-stone-500 tabular-nums dark:text-stone-400">
                  {year}
                </span>
              )}
            </>
          )}
          {size === 'drawer' && (
            <span className="font-mono text-[9px] font-medium text-stone-600 tabular-nums dark:text-stone-400">
              {year ? String(year).slice(0, 4) : format === 'TV Show' ? 'TV' : format.slice(0, 4)}
            </span>
          )}
        </div>
      )}
    </div>
  );
};
