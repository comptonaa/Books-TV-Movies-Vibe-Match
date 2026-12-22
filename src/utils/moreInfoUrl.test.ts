import test from 'node:test';
import assert from 'node:assert/strict';
import { buildMoreInfoUrl } from './moreInfoUrl';

test('buildMoreInfoUrl builds tailored Google search URLs for Books, Movies, and TV Shows', () => {
  assert.equal(
    buildMoreInfoUrl({
      title: 'A Gentleman in Moscow',
      format: 'Book',
      creator: 'Amor Towles',
      year: 2016,
    }),
    'https://www.google.com/search?q=A%20Gentleman%20in%20Moscow%20Amor%20Towles%20book'
  );

  assert.equal(
    buildMoreInfoUrl({
      title: 'Manchester by the Sea',
      format: 'Movie',
      creator: 'Kenneth Lonergan',
      year: 2016,
    }),
    'https://www.google.com/search?q=Manchester%20by%20the%20Sea%202016%20movie'
  );

  assert.equal(
    buildMoreInfoUrl({
      title: 'Broadchurch',
      format: 'TV Show',
      creator: 'Chris Chibnall',
      year: '2013–2017',
    }),
    'https://www.google.com/search?q=Broadchurch%202013%20TV%20show'
  );
});

test('buildMoreInfoUrl omits placeholder creator and non-numeric year values', () => {
  assert.equal(
    buildMoreInfoUrl({
      title: 'Pride & Prejudice',
      format: 'Book',
      creator: 'Various',
      year: 'Recent',
    }),
    'https://www.google.com/search?q=Pride%20%26%20Prejudice%20book'
  );
});

test('buildMoreInfoUrl uses valid https direct URL and rejects unsafe protocols', () => {
  assert.equal(
    buildMoreInfoUrl({
      title: 'Broadchurch',
      format: 'TV Show',
      moreInfoUrl: 'https://www.tvmaze.com/shows/180/broadchurch',
    }),
    'https://www.tvmaze.com/shows/180/broadchurch'
  );

  assert.equal(
    buildMoreInfoUrl({
      title: 'Broadchurch',
      format: 'TV Show',
      year: 2013,
      moreInfoUrl: 'javascript:alert(1)',
    }),
    'https://www.google.com/search?q=Broadchurch%202013%20TV%20show'
  );
});
