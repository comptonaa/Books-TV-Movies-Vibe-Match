import type { MediaFormat } from '../types.ts';

export function isBooksOnlySelection(formats: MediaFormat[]): boolean {
  return formats.length === 1 && formats[0] === 'Book';
}

export function requiresStreamingSelection(
  formats: MediaFormat[],
  anyStreaming: boolean,
  selectedServices: string[]
): boolean {
  if (isBooksOnlySelection(formats)) {
    return false;
  }
  return !anyStreaming && selectedServices.length === 0;
}

export function getEffectiveStreamingParams(
  formats: MediaFormat[],
  anyStreaming: boolean,
  selectedServices: string[]
): { anyStreaming: boolean; streamingServices: string[] } {
  if (isBooksOnlySelection(formats)) {
    return {
      anyStreaming: true,
      streamingServices: [],
    };
  }
  return {
    anyStreaming,
    streamingServices: anyStreaming ? [] : selectedServices,
  };
}

export function getStreamingSummaryLabel(
  formats: MediaFormat[],
  anyStreaming: boolean,
  selectedServices: string[]
): string {
  if (isBooksOnlySelection(formats)) {
    return 'Print, Audiobook & Library';
  }
  if (anyStreaming) {
    return 'All US Streaming Services';
  }
  if (selectedServices.length > 0) {
    return `Streaming: ${selectedServices.join(', ')}`;
  }
  return 'No streaming service selected';
}
