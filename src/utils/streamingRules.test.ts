import test from 'node:test';
import assert from 'node:assert/strict';
import {
  getEffectiveStreamingParams,
  getStreamingSummaryLabel,
  isBooksOnlySelection,
  requiresStreamingSelection,
} from './streamingRules';

test('isBooksOnlySelection returns true only when Book is the sole selected format', () => {
  assert.equal(isBooksOnlySelection(['Book']), true);
  assert.equal(isBooksOnlySelection(['Book', 'Movie']), false);
  assert.equal(isBooksOnlySelection(['Movie']), false);
  assert.equal(isBooksOnlySelection(['TV Show']), false);
  assert.equal(isBooksOnlySelection(['Book', 'Movie', 'TV Show']), false);
  assert.equal(isBooksOnlySelection([]), false);
});

test('requiresStreamingSelection skips streaming requirement when only Books are selected', () => {
  assert.equal(requiresStreamingSelection(['Book'], false, []), false);
  assert.equal(requiresStreamingSelection(['Book'], true, []), false);
  assert.equal(requiresStreamingSelection(['Book'], false, ['Netflix']), false);
});

test('requiresStreamingSelection enforces streaming selection for Movies or TV Shows when Any is off', () => {
  assert.equal(requiresStreamingSelection(['Movie'], false, []), true);
  assert.equal(requiresStreamingSelection(['TV Show'], false, []), true);
  assert.equal(requiresStreamingSelection(['Book', 'Movie'], false, []), true);
  assert.equal(requiresStreamingSelection(['Movie'], false, ['Max']), false);
  assert.equal(requiresStreamingSelection(['Movie'], true, []), false);
});

test('getEffectiveStreamingParams clears streaming filters for books-only searches', () => {
  assert.deepEqual(getEffectiveStreamingParams(['Book'], false, ['Netflix']), {
    anyStreaming: true,
    streamingServices: [],
  });
  assert.deepEqual(getEffectiveStreamingParams(['Book', 'Movie'], false, ['Netflix']), {
    anyStreaming: false,
    streamingServices: ['Netflix'],
  });
  assert.deepEqual(getEffectiveStreamingParams(['Movie'], true, ['Netflix']), {
    anyStreaming: true,
    streamingServices: [],
  });
});

test('getStreamingSummaryLabel displays book formats for books-only searches', () => {
  assert.equal(getStreamingSummaryLabel(['Book'], false, []), 'Print, Audiobook & Library');
  assert.equal(getStreamingSummaryLabel(['Book'], true, []), 'Print, Audiobook & Library');
  assert.equal(getStreamingSummaryLabel(['Movie'], true, []), 'All US Streaming Services');
  assert.equal(getStreamingSummaryLabel(['Movie'], false, ['Max', 'Hulu']), 'Streaming: Max, Hulu');
  assert.equal(getStreamingSummaryLabel(['Movie'], false, []), 'No streaming service selected');
});
