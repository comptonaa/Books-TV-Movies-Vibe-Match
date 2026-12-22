export type MediaFormat = 'Book' | 'Movie' | 'TV Show';

export interface AtmosphericSliders {
  emotionalTone: number; // 1 (Cozy & Uplifting) <-> 5 (Dark & Bleak)
  pacing: number; // 1 (Meditative & Slow-Burn) <-> 5 (Fast & Propulsive)
  storyFocus: number; // 1 (Character & Relationships) <-> 5 (Plot & High Stakes)
  settingEra: number; // 1 (Grounded & Contemporary) <-> 5 (Historical or Speculative)
}

export interface AnchorTitle {
  title: string;
  format: MediaFormat;
  creator: string;
  whyItFits: string;
}

export interface RecommendationRequest {
  formats: MediaFormat[];
  includeHiddenGems: boolean;
  anyStreaming: boolean;
  streamingServices: string[];
  moodDescription: string;
  sliders: AtmosphericSliders;
  preferredCreators?: string;
  exclusions: string;
  anchorTitle?: AnchorTitle | null;
  excludeTitles?: string[];
}

export interface RecommendationItem {
  id: string;
  format: MediaFormat;
  title: string;
  year: number | string;
  creator: string;
  isHiddenGem: boolean;
  rating?: number | null;
  ratingSource?: string;
  ratingDetail?: string;
  whereToFind: string[];
  matchedServices: string[];
  vibeTags: string[];
  whyItFits: string;
  runtime?: string | null;
  audiobookRuntime?: string | null;
  episodeCount?: number | null;
  seasonCount?: number | null;
  thumbnailUrl?: string | null;
}

export interface GroundingSource {
  title: string;
  uri: string;
}

export interface RecommendationResponse {
  curatorNote?: string;
  recommendations: RecommendationItem[];
  sources: GroundingSource[];
  searchGrounded?: boolean;
}

export interface SavedItem extends RecommendationItem {
  savedAt: string;
}

export interface UserProfile {
  id: string;
  name: string;
  createdAt: string;
}

export interface VibePreset {
  id: string;
  name: string;
  subtitle: string;
  moodDescription: string;
  sliders: AtmosphericSliders;
  exclusions?: string;
}
