import test from 'node:test';
import assert from 'node:assert/strict';
import {
  clearArtworkCache,
  extractYear,
  fetchMediaThumbnail,
  normalizeTextForMatch,
  pickBestCandidate,
  scoreArtworkCandidate,
  upgradeGoogleBooksUrl,
  upgradeItunesArtworkUrl,
} from './artwork';

test('normalizeTextForMatch strips articles, punctuation, and diacritics', () => {
  assert.equal(normalizeTextForMatch('The Remains of the Day'), 'remains of day');
  assert.equal(normalizeTextForMatch('Amélie (2001)'), 'amelie 2001');
  assert.equal(normalizeTextForMatch('Pride & Prejudice'), 'pride and prejudice');
});

test('extractYear parses numbers and ISO/range year strings', () => {
  assert.equal(extractYear(2021), 2021);
  assert.equal(extractYear('2019-10-18T07:00:00Z'), 2019);
  assert.equal(extractYear('2018–2023'), 2018);
  assert.equal(extractYear('Recent'), null);
});

test('scoreArtworkCandidate prefers matching year and creator over unrelated namesake', () => {
  const query = { title: 'Drive My Car', creator: 'Ryusuke Hamaguchi', year: 2021 };
  const exactMatch = {
    title: 'Drive My Car',
    creator: 'Ryusuke Hamaguchi',
    year: '2021-08-20',
  };
  const wrongYear = {
    title: 'Drive My Car',
    creator: 'Someone Else',
    year: '1999-01-01',
  };
  assert.ok(scoreArtworkCandidate(query, exactMatch) > scoreArtworkCandidate(query, wrongYear));
  assert.equal(
    pickBestCandidate(query, [
      { ...wrongYear, imageUrl: 'https://example.com/wrong.jpg' },
      { ...exactMatch, imageUrl: 'https://example.com/right.jpg' },
    ]),
    'https://example.com/right.jpg'
  );
});

test('upgradeItunesArtworkUrl upgrades low-res thumbnail URLs to HTTPS portrait/square sizes', () => {
  assert.equal(
    upgradeItunesArtworkUrl('http://is1-ssl.mzstatic.com/image/thumb/abc/100x100bb.jpg', 'Movie'),
    'https://is1-ssl.mzstatic.com/image/thumb/abc/300x450bb.jpg'
  );
  assert.equal(
    upgradeItunesArtworkUrl('https://is1-ssl.mzstatic.com/image/thumb/abc/100x100bb.jpg', 'TV Show'),
    'https://is1-ssl.mzstatic.com/image/thumb/abc/400x400bb.jpg'
  );
  assert.equal(upgradeItunesArtworkUrl('javascript:alert(1)', 'Book'), null);
});

test('upgradeGoogleBooksUrl upgrades http links to https and drops curl edge param', () => {
  assert.equal(
    upgradeGoogleBooksUrl('http://books.google.com/books/content?id=123&printsec=frontcover&img=1&zoom=1&edge=curl'),
    'https://books.google.com/books/content?id=123&printsec=frontcover&img=1&zoom=1'
  );
});

test('fetchMediaThumbnail resolves TV show poster via TVMaze first', async () => {
  clearArtworkCache();
  const mockFetch = (async (input: string | URL) => {
    const url = String(input);
    if (url.includes('api.tvmaze.com')) {
      return new Response(
        JSON.stringify([
          {
            show: {
              name: 'Broadchurch',
              premiered: '2013-03-04',
              network: { name: 'ITV' },
              image: {
                medium: 'https://static.tvmaze.com/uploads/images/medium_portrait/0/1234.jpg',
              },
            },
          },
        ]),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    }
    return new Response(JSON.stringify({}), { status: 404 });
  }) as typeof fetch;

  const url = await fetchMediaThumbnail(
    { title: 'Broadchurch', format: 'TV Show', creator: 'Chris Chibnall', year: 2013 },
    mockFetch,
    false
  );
  assert.equal(url, 'https://static.tvmaze.com/uploads/images/medium_portrait/0/1234.jpg');
});

test('fetchMediaThumbnail falls back to Open Library when iTunes has no book match', async () => {
  clearArtworkCache();
  const mockFetch = (async (input: string | URL) => {
    const url = String(input);
    if (url.includes('itunes.apple.com')) {
      return new Response(JSON.stringify({ results: [] }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    }
    if (url.includes('openlibrary.org')) {
      return new Response(
        JSON.stringify({
          docs: [
            {
              title: 'Piranesi',
              author_name: ['Susanna Clarke'],
              first_publish_year: 2020,
              cover_i: 10523412,
            },
          ],
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    }
    return new Response(JSON.stringify({}), { status: 404 });
  }) as typeof fetch;

  const url = await fetchMediaThumbnail(
    { title: 'Piranesi', format: 'Book', creator: 'Susanna Clarke', year: 2020 },
    mockFetch,
    false
  );
  assert.equal(url, 'https://covers.openlibrary.org/b/id/10523412-M.jpg?default=false');
});

test('fetchMediaThumbnail returns null gracefully when all providers fail', async () => {
  clearArtworkCache();
  const mockFetch = (async () => {
    throw new Error('network unavailable');
  }) as typeof fetch;

  const url = await fetchMediaThumbnail(
    { title: 'Obscure Indie Title', format: 'Movie', creator: 'Unknown', year: 2024 },
    mockFetch,
    false
  );
  assert.equal(url, null);
});
