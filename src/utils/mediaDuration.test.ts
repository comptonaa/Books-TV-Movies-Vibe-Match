import test from 'node:test';
import assert from 'node:assert/strict';
import {
  formatMediaLength,
  normalizePositiveInt,
  normalizeRuntime,
} from './mediaDuration.ts';

test('normalizeRuntime standardizes minutes, hours, and colon formats', () => {
  assert.equal(normalizeRuntime(114), '1h 54m');
  assert.equal(normalizeRuntime(120), '2h');
  assert.equal(normalizeRuntime(48), '48m');
  assert.equal(normalizeRuntime('118 min'), '1h 58m');
  assert.equal(normalizeRuntime('11 hrs and 24 mins'), '11h 24m');
  assert.equal(normalizeRuntime('10.5 hours'), '10h 30m');
  assert.equal(normalizeRuntime('2:08'), '2h 8m');
  assert.equal(normalizeRuntime('Approx. 9h 15m (unabridged)'), '9h 15m');
});

test('normalizeRuntime rejects invalid or placeholder values', () => {
  assert.equal(normalizeRuntime(null), null);
  assert.equal(normalizeRuntime(undefined), null);
  assert.equal(normalizeRuntime(''), null);
  assert.equal(normalizeRuntime('N/A'), null);
  assert.equal(normalizeRuntime('Unknown'), null);
  assert.equal(normalizeRuntime('No audiobook'), null);
  assert.equal(normalizeRuntime(0), null);
  assert.equal(normalizeRuntime(-45), null);
});

test('normalizePositiveInt extracts valid positive episode and season counts', () => {
  assert.equal(normalizePositiveInt(24), 24);
  assert.equal(normalizePositiveInt('18 episodes'), 18);
  assert.equal(normalizePositiveInt('1 season', 100), 1);
  assert.equal(normalizePositiveInt(0), null);
  assert.equal(normalizePositiveInt(-3), null);
  assert.equal(normalizePositiveInt('N/A'), null);
  assert.equal(normalizePositiveInt(250, 100), null);
});

test('formatMediaLength returns format-specific display data for Movies, Books, and TV Shows', () => {
  const movie = formatMediaLength({
    format: 'Movie',
    runtime: '122 min',
    audiobookRuntime: null,
    episodeCount: null,
    seasonCount: null,
  });
  assert.deepEqual(movie, {
    kind: 'movie',
    prefix: 'Runtime',
    value: '2h 2m',
    ariaLabel: 'Movie runtime: 2h 2m',
  });

  const book = formatMediaLength({
    format: 'Book',
    runtime: null,
    audiobookRuntime: '11 hrs 32 mins',
    episodeCount: null,
    seasonCount: null,
  });
  assert.deepEqual(book, {
    kind: 'audiobook',
    prefix: 'Audiobook',
    value: '11h 32m',
    ariaLabel: 'Audiobook runtime: 11h 32m',
  });

  const tv = formatMediaLength({
    format: 'TV Show',
    runtime: null,
    audiobookRuntime: null,
    episodeCount: 16,
    seasonCount: 2,
  });
  assert.deepEqual(tv, {
    kind: 'tv',
    value: '16 episodes',
    secondary: '(2 seasons)',
    ariaLabel: 'TV series length: 16 episodes across 2 seasons',
  });

  const singleSeasonTv = formatMediaLength({
    format: 'TV Show',
    episodeCount: 1,
    seasonCount: 1,
  });
  assert.deepEqual(singleSeasonTv, {
    kind: 'tv',
    value: '1 episode',
    secondary: '(1 season)',
    ariaLabel: 'TV series length: 1 episode across 1 season',
  });
});

test('formatMediaLength handles missing values and book runtime fallback gracefully', () => {
  assert.equal(formatMediaLength({ format: 'Movie' }), null);
  assert.equal(formatMediaLength({ format: 'Book' }), null);
  assert.equal(formatMediaLength({ format: 'TV Show' }), null);

  // If the model mistakenly places an audiobook runtime in `runtime` for a Book, still display it cleanly
  const fallbackBook = formatMediaLength({
    format: 'Book',
    runtime: '8h 45m',
    audiobookRuntime: null,
  });
  assert.deepEqual(fallbackBook, {
    kind: 'audiobook',
    prefix: 'Audiobook',
    value: '8h 45m',
    ariaLabel: 'Audiobook runtime: 8h 45m',
  });
});
