import test from 'node:test';
import assert from 'node:assert/strict';
import {
  collectExcludedTitles,
  filterOutExcludedRecommendations,
  normalizeTitleKey,
  sanitizeExcludeTitles,
} from './searchContinuation';

test('normalizeTitleKey normalizes case, punctuation, and diacritics', () => {
  assert.equal(normalizeTitleKey("Winter's Bone"), 'winter s bone');
  assert.equal(normalizeTitleKey('Amélie'), 'amelie');
  assert.equal(normalizeTitleKey('  The   Dry!! '), 'the dry');
});

test('sanitizeExcludeTitles trims, deduplicates, ignores non-strings, and enforces maxCount', () => {
  const result = sanitizeExcludeTitles(
    ['  The Dry ', 'the dry!', 42, null, 'Broadchurch', '', 'Mare of Easttown'],
    2
  );
  assert.deepEqual(result, ['The Dry', 'Broadchurch']);
});

test('collectExcludedTitles gathers unique titles across multiple recommendation batches', () => {
  const batches = [
    { recommendations: [{ title: 'The Dry' }, { title: 'Broadchurch' }] },
    { recommendations: [{ title: 'the dry' }, { title: 'Paterson' }] },
  ];
  assert.deepEqual(collectExcludedTitles(batches), ['The Dry', 'Broadchurch', 'Paterson']);
});

test('filterOutExcludedRecommendations removes previously shown titles regardless of casing/punctuation', () => {
  const incoming = [
    { title: 'A Gentleman in Moscow' },
    { title: 'Detectorists' },
    { title: 'Paterson' },
  ];
  const filtered = filterOutExcludedRecommendations(incoming, [
    'a gentleman in moscow!',
    'Paterson',
  ]);
  assert.deepEqual(filtered, [{ title: 'Detectorists' }]);
});
