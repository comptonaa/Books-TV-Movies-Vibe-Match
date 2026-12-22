import { useEffect, useState } from 'react';
import {
  Bookmark,
  ChevronLeft,
  ChevronRight,
  Gem,
  Moon,
  RefreshCw,
  Sparkles,
  Sun,
  Users,
  X,
} from 'lucide-react';
import { ControlPanel } from './components/ControlPanel.tsx';
import { RecommendationCard } from './components/RecommendationCard.tsx';
import { SavedListDrawer } from './components/SavedListDrawer.tsx';
import { VIBE_PRESETS } from './data/presets.ts';
import type {
  AnchorTitle,
  AtmosphericSliders,
  GroundingSource,
  MediaFormat,
  RecommendationItem,
  RecommendationResponse,
  SavedItem,
  UserProfile,
  VibePreset,
} from './types.ts';
import { collectExcludedTitles } from './utils/searchContinuation.ts';
import {
  getEffectiveStreamingParams,
  getStreamingSummaryLabel,
  isBooksOnlySelection,
  requiresStreamingSelection,
} from './utils/streamingRules.ts';

interface ResultBatch {
  recommendations: RecommendationItem[];
  curatorNote?: string;
  sources: GroundingSource[];
  searchGrounded: boolean;
}

const LEGACY_SAVED_KEY = 'vibematch_saved_list_v1';
const PROFILES_STORAGE_KEY = 'vibematch_profiles_v1';
const ACTIVE_PROFILE_KEY = 'vibematch_active_profile_v1';
const SAVED_BY_USER_KEY = 'vibematch_saved_by_user_v1';
const THEME_STORAGE_KEY = 'vibematch_theme_v1';
const CUSTOM_SERVICES_KEY = 'vibematch_custom_services_v1';

const DEFAULT_PROFILE: UserProfile = {
  id: 'default',
  name: 'My List',
  createdAt: new Date(0).toISOString(),
};

const DEFAULT_SLIDERS: AtmosphericSliders = {
  emotionalTone: 3,
  pacing: 2,
  storyFocus: 2,
  settingEra: 2,
};

function readInitialTheme(): boolean {
  try {
    const saved = localStorage.getItem(THEME_STORAGE_KEY);
    if (saved === 'dark') return true;
    if (saved === 'light') return false;
  } catch {
    // ignore storage errors
  }
  return false;
}

function readInitialProfiles(): UserProfile[] {
  try {
    const raw = localStorage.getItem(PROFILES_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) {
        return parsed as UserProfile[];
      }
    }
  } catch {
    // ignore storage errors
  }
  return [DEFAULT_PROFILE];
}

function readInitialActiveProfileId(profiles: UserProfile[]): string {
  try {
    const savedId = localStorage.getItem(ACTIVE_PROFILE_KEY);
    if (savedId && profiles.some((p) => p.id === savedId)) {
      return savedId;
    }
  } catch {
    // ignore storage errors
  }
  return profiles[0]?.id ?? DEFAULT_PROFILE.id;
}

function readSavedByUser(profiles: UserProfile[]): Record<string, SavedItem[]> {
  try {
    const raw = localStorage.getItem(SAVED_BY_USER_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        return parsed as Record<string, SavedItem[]>;
      }
    }
    // Migrate legacy single-user saved list into first profile
    const legacyRaw = localStorage.getItem(LEGACY_SAVED_KEY);
    if (legacyRaw) {
      const legacyParsed = JSON.parse(legacyRaw);
      if (Array.isArray(legacyParsed) && legacyParsed.length > 0) {
        const firstId = profiles[0]?.id ?? DEFAULT_PROFILE.id;
        return { [firstId]: legacyParsed as SavedItem[] };
      }
    }
  } catch {
    // ignore storage errors
  }
  return {};
}

function readCustomServices(): string[] {
  try {
    const raw = localStorage.getItem(CUSTOM_SERVICES_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as string[]) : [];
  } catch {
    return [];
  }
}

export default function App() {
  const [isDark, setIsDark] = useState<boolean>(readInitialTheme);
  const [formats, setFormats] = useState<MediaFormat[]>(['Book', 'Movie', 'TV Show']);
  const [formatError, setFormatError] = useState<string | null>(null);
  const [includeHiddenGems, setIncludeHiddenGems] = useState<boolean>(false);
  const [anyStreaming, setAnyStreaming] = useState<boolean>(true);
  const [selectedServices, setSelectedServices] = useState<string[]>([]);
  const [customServices, setCustomServices] = useState<string[]>(readCustomServices);

  const [moodDescription, setMoodDescription] = useState<string>('');
  const [sliders, setSliders] = useState<AtmosphericSliders>(DEFAULT_SLIDERS);
  const [preferredCreators, setPreferredCreators] = useState<string>('');
  const [exclusions, setExclusions] = useState<string>('');
  const [activePresetId, setActivePresetId] = useState<string | null>(null);

  const [anchorTitle, setAnchorTitle] = useState<AnchorTitle | null>(null);
  const [resultBatches, setResultBatches] = useState<ResultBatch[]>([]);
  const [activeBatchIndex, setActiveBatchIndex] = useState<number>(0);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  const currentBatch = resultBatches[activeBatchIndex] ?? null;
  const results = currentBatch?.recommendations ?? [];
  const curatorNote = currentBatch?.curatorNote;
  const sources = currentBatch?.sources ?? [];
  const searchGrounded = currentBatch ? currentBatch.searchGrounded : true;
  const totalSeenTitles = collectExcludedTitles(resultBatches).length;

  const [profiles, setProfiles] = useState<UserProfile[]>(readInitialProfiles);
  const [activeProfileId, setActiveProfileId] = useState<string>(() =>
    readInitialActiveProfileId(readInitialProfiles())
  );
  const [savedByUser, setSavedByUser] = useState<Record<string, SavedItem[]>>(() =>
    readSavedByUser(readInitialProfiles())
  );
  const [drawerOpen, setDrawerOpen] = useState<boolean>(false);

  const activeProfile = profiles.find((p) => p.id === activeProfileId) ?? profiles[0] ?? DEFAULT_PROFILE;
  const savedItems = savedByUser[activeProfile.id] ?? [];

  // Sync .dark class on <html>
  useEffect(() => {
    document.documentElement.classList.toggle('dark', isDark);
    try {
      localStorage.setItem(THEME_STORAGE_KEY, isDark ? 'dark' : 'light');
    } catch {
      // ignore storage errors
    }
  }, [isDark]);

  // Persist profiles, active profile, and per-user saved lists
  useEffect(() => {
    try {
      localStorage.setItem(PROFILES_STORAGE_KEY, JSON.stringify(profiles));
      localStorage.setItem(ACTIVE_PROFILE_KEY, activeProfileId);
      localStorage.setItem(SAVED_BY_USER_KEY, JSON.stringify(savedByUser));
    } catch {
      // ignore storage errors
    }
  }, [profiles, activeProfileId, savedByUser]);

  // Persist custom streaming services
  useEffect(() => {
    try {
      localStorage.setItem(CUSTOM_SERVICES_KEY, JSON.stringify(customServices));
    } catch {
      // ignore storage errors
    }
  }, [customServices]);

  const handleToggleFormat = (format: MediaFormat) => {
    setFormatError(null);
    setFormats((prev) => {
      let next: MediaFormat[];
      if (prev.includes(format)) {
        if (prev.length === 1) {
          setFormatError('Keep at least one media format selected.');
          return prev;
        }
        next = prev.filter((f) => f !== format);
      } else {
        next = [...prev, format];
      }
      if (isBooksOnlySelection(next)) {
        setError((currentErr) =>
          currentErr && currentErr.includes('streaming service') ? null : currentErr
        );
      }
      return next;
    });
  };

  const handleToggleAnyStreaming = (nextAny: boolean) => {
    setAnyStreaming(nextAny);
  };

  const handleToggleService = (service: string) => {
    setAnyStreaming(false);
    setSelectedServices((prev) =>
      prev.includes(service) ? prev.filter((s) => s !== service) : [...prev, service]
    );
  };

  const handleAddCustomService = (service: string) => {
    const normalized = service.trim();
    if (!normalized) return;
    setCustomServices((prev) =>
      prev.some((s) => s.toLowerCase() === normalized.toLowerCase()) ? prev : [...prev, normalized]
    );
    setAnyStreaming(false);
    setSelectedServices((prev) =>
      prev.some((s) => s.toLowerCase() === normalized.toLowerCase()) ? prev : [...prev, normalized]
    );
  };

  const handleRemoveCustomService = (service: string) => {
    setCustomServices((prev) => prev.filter((s) => s !== service));
    setSelectedServices((prev) => prev.filter((s) => s !== service));
  };

  const handleApplyPreset = (preset: VibePreset) => {
    setActivePresetId(preset.id);
    setMoodDescription(preset.moodDescription);
    setSliders(preset.sliders);
    setExclusions(preset.exclusions ?? '');
    setAnchorTitle(null);
    setError(null);
  };

  const handleMoodChange = (val: string) => {
    setMoodDescription(val);
    setActivePresetId(null);
  };

  const handleSliderChange = (key: keyof AtmosphericSliders, val: number) => {
    setSliders((prev) => ({ ...prev, [key]: val }));
    setActivePresetId(null);
  };

  const runRecommendationSearch = async (options?: {
    overrideAnchor?: AnchorTitle | null;
    continueSearch?: boolean;
  }) => {
    const effectiveAnchor =
      options?.overrideAnchor !== undefined ? options.overrideAnchor : anchorTitle;
    const isContinuation = Boolean(options?.continueSearch);

    if (!moodDescription.trim() && !effectiveAnchor) {
      setError('Describe your mood above or pick one of the Starter Vibe Presets to begin.');
      return;
    }

    if (requiresStreamingSelection(formats, anyStreaming, selectedServices)) {
      setError(
        'Check at least one streaming service or switch "My Streaming Services" back to Any / Show All.'
      );
      return;
    }

    const effectiveStreaming = getEffectiveStreamingParams(formats, anyStreaming, selectedServices);
    const excludeTitles = isContinuation ? collectExcludedTitles(resultBatches) : [];

    setError(null);
    setIsLoading(true);

    try {
      const response = await fetch('/api/recommend', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          formats,
          includeHiddenGems,
          anyStreaming: effectiveStreaming.anyStreaming,
          streamingServices: effectiveStreaming.streamingServices,
          moodDescription: moodDescription.trim(),
          sliders,
          preferredCreators: preferredCreators.trim(),
          exclusions: exclusions.trim(),
          anchorTitle: effectiveAnchor,
          excludeTitles,
        }),
      });

      const data = (await response.json()) as Partial<RecommendationResponse> & { error?: string };

      if (!response.ok) {
        throw new Error(data.error || 'Could not fetch recommendations.');
      }

      const nextBatch: ResultBatch = {
        recommendations: Array.isArray(data.recommendations) ? data.recommendations : [],
        curatorNote: data.curatorNote,
        sources: Array.isArray(data.sources) ? data.sources : [],
        searchGrounded: data.searchGrounded !== false,
      };

      if (isContinuation) {
        const nextIndex = resultBatches.length;
        setResultBatches((prev) => [...prev, nextBatch]);
        setActiveBatchIndex(nextIndex);
      } else {
        setResultBatches([nextBatch]);
        setActiveBatchIndex(0);
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Something went wrong while searching.';
      setError(msg);
    } finally {
      setIsLoading(false);
    }
  };

  const handleContinueSearch = () => {
    const resultsEl = document.getElementById('results-area');
    if (resultsEl) {
      resultsEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
    void runRecommendationSearch({ continueSearch: true });
  };

  const handleMoreLikeThis = (item: RecommendationItem) => {
    const nextAnchor: AnchorTitle = {
      title: item.title,
      format: item.format,
      creator: item.creator,
      whyItFits: item.whyItFits,
    };
    setAnchorTitle(nextAnchor);

    const resultsEl = document.getElementById('results-area');
    if (resultsEl) {
      resultsEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }

    // Preserves active streaming service filters, formats, exclusions, and Hidden Gems toggle
    void runRecommendationSearch({ overrideAnchor: nextAnchor, continueSearch: false });
  };

  const handleToggleSave = (item: RecommendationItem) => {
    setSavedByUser((prev) => {
      const currentList = prev[activeProfile.id] ?? [];
      const exists = currentList.some(
        (s) => s.title.toLowerCase() === item.title.toLowerCase() && s.format === item.format
      );
      const nextList = exists
        ? currentList.filter(
            (s) => !(s.title.toLowerCase() === item.title.toLowerCase() && s.format === item.format)
          )
        : [{ ...item, savedAt: new Date().toISOString() }, ...currentList];
      return { ...prev, [activeProfile.id]: nextList };
    });
  };

  const handleRemoveSaved = (id: string) => {
    setSavedByUser((prev) => ({
      ...prev,
      [activeProfile.id]: (prev[activeProfile.id] ?? []).filter((item) => item.id !== id),
    }));
  };

  const handleClearActiveSaved = () => {
    setSavedByUser((prev) => ({
      ...prev,
      [activeProfile.id]: [],
    }));
  };

  const handleCreateProfile = (name: string) => {
    const cleanName = name.trim().slice(0, 32);
    if (!cleanName) return;
    const id = `user-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
    const newProfile: UserProfile = {
      id,
      name: cleanName,
      createdAt: new Date().toISOString(),
    };
    setProfiles((prev) => [...prev, newProfile]);
    setActiveProfileId(id);
  };

  const handleRenameProfile = (profileId: string, newName: string) => {
    const cleanName = newName.trim().slice(0, 32);
    if (!cleanName) return;
    setProfiles((prev) =>
      prev.map((p) => (p.id === profileId ? { ...p, name: cleanName } : p))
    );
  };

  const handleDeleteProfile = (profileId: string) => {
    if (profiles.length <= 1) return;
    const remaining = profiles.filter((p) => p.id !== profileId);
    setProfiles(remaining);
    setSavedByUser((prev) => {
      const next = { ...prev };
      delete next[profileId];
      return next;
    });
    if (activeProfileId === profileId && remaining[0]) {
      setActiveProfileId(remaining[0].id);
    }
  };

  const isItemSaved = (item: RecommendationItem) =>
    savedItems.some(
      (s) => s.title.toLowerCase() === item.title.toLowerCase() && s.format === item.format
    );

  return (
    <div className="min-h-screen bg-[#FAF7F2] text-stone-900 transition-colors dark:bg-[#161412] dark:text-stone-100">
      {/* 3-Zone Sticky Top Bar */}
      <header className="sticky top-0 z-40 border-b border-stone-200/90 bg-[#FAF7F2]/95 backdrop-blur-sm dark:border-stone-800 dark:bg-[#161412]/95">
        <div className="mx-auto flex max-w-[1400px] items-center justify-between gap-3 px-4 py-3.5 sm:gap-6 sm:px-6 lg:gap-8 lg:px-8">
          {/* Zone 1: Single-line Brand Wordmark */}
          <a
            href="#top"
            title="Books, TV, and Movies Vibe Match"
            className="min-w-0 truncate font-serif text-base font-semibold tracking-tight text-stone-900 whitespace-nowrap sm:text-lg lg:shrink-0 lg:text-xl dark:text-stone-100"
          >
            Books, TV, and Movies Vibe Match
          </a>

          {/* Zone 2: Clean single-line text nav links */}
          <nav
            aria-label="Primary sections"
            className="hidden items-center gap-5 text-sm font-medium text-stone-600 lg:flex xl:gap-6 dark:text-stone-400"
          >
            <a
              href="#curator-controls"
              className="whitespace-nowrap shrink-0 transition-colors hover:text-stone-900 dark:hover:text-stone-100"
            >
              Mood Profile
            </a>
            <a
              href="#streaming-filters"
              className="whitespace-nowrap shrink-0 transition-colors hover:text-stone-900 dark:hover:text-stone-100"
            >
              Streaming Filter
            </a>
            <a
              href="#starter-vibes"
              className="whitespace-nowrap shrink-0 transition-colors hover:text-stone-900 dark:hover:text-stone-100"
            >
              Starter Vibes
            </a>
            <a
              href="#results-area"
              className="whitespace-nowrap shrink-0 transition-colors hover:text-stone-900 dark:hover:text-stone-100"
            >
              Recommendations
            </a>
          </nav>

          {/* Zone 3: 1 Primary Action */}
          <div className="flex items-center shrink-0">
            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              className="inline-flex min-h-[40px] cursor-pointer items-center gap-1.5 rounded-lg border border-stone-300 bg-white px-3 py-2 text-xs font-semibold text-stone-900 whitespace-nowrap shrink-0 transition-colors hover:border-stone-400 hover:bg-stone-50 sm:gap-2 sm:px-4 dark:border-stone-700 dark:bg-[#1E1B18] dark:text-stone-100 dark:hover:border-stone-600 dark:hover:bg-stone-800"
            >
              <Bookmark className="h-3.5 w-3.5 text-[#9A3412] dark:text-amber-400" aria-hidden="true" />
              <span className="max-w-[96px] truncate sm:max-w-[140px]">
                {profiles.length > 1 ? `${activeProfile.name}'s List` : 'Watch & Read List'}
              </span>
              <span className="font-mono text-xs text-stone-500 tabular-nums dark:text-stone-400">
                ({savedItems.length})
              </span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main id="top" className="mx-auto max-w-[1400px] px-4 py-8 sm:px-6 lg:px-8 lg:py-10">
        {/* Editorial Masthead & Theme Toolbar */}
        <div className="mb-8 flex flex-col justify-between gap-4 border-b border-stone-200 pb-6 sm:flex-row sm:items-end dark:border-stone-800">
          <div className="max-w-2xl">
            <h1 className="font-serif text-3xl font-semibold tracking-tight text-stone-900 sm:text-4xl dark:text-stone-100">
              Curated by atmosphere, pacing, and emotional resonance.
            </h1>
            <p className="mt-2 text-sm leading-relaxed text-stone-600 sm:text-base dark:text-stone-400">
              Describe how you want a story to feel—not just what category it belongs to—and find
              books, films, and series verified against current US streaming &amp; library catalogs.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 self-start sm:self-end">
            {/* Active User Profile Quick Switcher */}
            <div className="inline-flex min-h-[40px] items-center gap-2 rounded-lg border border-stone-200 bg-white px-3 py-1.5 text-xs text-stone-700 dark:border-stone-800 dark:bg-[#1E1B18] dark:text-stone-300">
              <Users className="h-3.5 w-3.5 text-[#9A3412] dark:text-amber-400" aria-hidden="true" />
              <label htmlFor="active-profile-select" className="font-medium whitespace-nowrap">
                Saving as:
              </label>
              <select
                id="active-profile-select"
                value={activeProfile.id}
                onChange={(e) => {
                  if (e.target.value === '__manage__') {
                    setDrawerOpen(true);
                  } else {
                    setActiveProfileId(e.target.value);
                  }
                }}
                className="cursor-pointer bg-transparent font-semibold text-stone-900 focus:outline-none dark:text-stone-100"
              >
                {profiles.map((p) => (
                  <option key={p.id} value={p.id} className="bg-white dark:bg-[#1E1B18]">
                    {p.name} ({(savedByUser[p.id] ?? []).length})
                  </option>
                ))}
                <option value="__manage__" className="bg-white dark:bg-[#1E1B18]">
                  + Add / Manage People...
                </option>
              </select>
            </div>

            <button
              type="button"
              onClick={() => setIsDark((prev) => !prev)}
              aria-label={isDark ? 'Switch to light paper mode' : 'Switch to warm charcoal dark mode'}
              className="inline-flex min-h-[40px] cursor-pointer items-center gap-2 rounded-lg border border-stone-200 bg-white px-3.5 py-2 text-xs font-medium text-stone-700 whitespace-nowrap shrink-0 transition-colors hover:bg-stone-100 dark:border-stone-800 dark:bg-[#1E1B18] dark:text-stone-300 dark:hover:bg-stone-800"
            >
              {isDark ? (
                <>
                  <Sun className="h-3.5 w-3.5 text-amber-400" aria-hidden="true" />
                  <span>Paper Light</span>
                </>
              ) : (
                <>
                  <Moon className="h-3.5 w-3.5 text-stone-600" aria-hidden="true" />
                  <span>Charcoal Dark</span>
                </>
              )}
            </button>
          </div>
        </div>

        {/* 2-Column Editorial Workspace */}
        <div className="grid grid-cols-1 items-start gap-8 lg:grid-cols-[410px_minmax(0,1fr)] xl:grid-cols-[440px_minmax(0,1fr)]">
          {/* Left Panel: User Input & Controls */}
          <ControlPanel
            formats={formats}
            onToggleFormat={handleToggleFormat}
            includeHiddenGems={includeHiddenGems}
            onToggleIncludeHiddenGems={() => setIncludeHiddenGems((prev) => !prev)}
            anyStreaming={anyStreaming}
            onToggleAnyStreaming={handleToggleAnyStreaming}
            selectedServices={selectedServices}
            onToggleService={handleToggleService}
            customServices={customServices}
            onAddCustomService={handleAddCustomService}
            onRemoveCustomService={handleRemoveCustomService}
            moodDescription={moodDescription}
            onChangeMoodDescription={handleMoodChange}
            sliders={sliders}
            onChangeSlider={handleSliderChange}
            preferredCreators={preferredCreators}
            onChangePreferredCreators={setPreferredCreators}
            exclusions={exclusions}
            onChangeExclusions={setExclusions}
            onApplyPreset={handleApplyPreset}
            activePresetId={activePresetId}
            onSubmit={() => {
              void runRecommendationSearch();
            }}
            isLoading={isLoading}
            formatError={formatError}
          />

          {/* Right Main Results Area */}
          <section id="results-area" aria-live="polite" className="min-w-0 space-y-6">
            {/* Active "More Like This" Anchor Banner */}
            {anchorTitle && (
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#9A3412]/30 bg-[#9A3412]/5 px-4 py-3 dark:border-amber-500/30 dark:bg-amber-500/10">
                <div className="text-xs leading-relaxed text-stone-800 dark:text-stone-200">
                  <span className="font-semibold text-[#9A3412] dark:text-amber-400">
                    Anchored on:
                  </span>{' '}
                  <span className="font-serif font-semibold">{anchorTitle.title}</span> (
                  {anchorTitle.format} · {anchorTitle.creator})
                </div>
                <button
                  type="button"
                  onClick={() => setAnchorTitle(null)}
                  className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium text-stone-600 hover:bg-stone-200/70 hover:text-stone-900 dark:text-stone-300 dark:hover:bg-stone-800"
                >
                  <X className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Clear anchor</span>
                </button>
              </div>
            )}

            {/* Quiet Active Constraints Summary */}
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-stone-200/80 pb-3 text-xs text-stone-500 dark:border-stone-800 dark:text-stone-400">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-semibold text-stone-800 dark:text-stone-200">
                  {results.length > 0 ? `${results.length} Curated Matches` : 'Curated Selections'}
                </span>
                <span aria-hidden="true">·</span>
                <span>{formats.join(', ')}</span>
                <span aria-hidden="true">·</span>
                <span
                  className={
                    includeHiddenGems
                      ? 'inline-flex items-center gap-1 font-semibold text-[#9A3412] dark:text-amber-400'
                      : ''
                  }
                >
                  {includeHiddenGems && <Gem className="h-3 w-3" aria-hidden="true" />}
                  {includeHiddenGems ? 'Including Hidden Gems' : 'Mainstream & Acclaimed'}
                </span>
                <span aria-hidden="true">·</span>
                <span>{getStreamingSummaryLabel(formats, anyStreaming, selectedServices)}</span>
                {preferredCreators.trim() && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span>Including: {preferredCreators.trim()}</span>
                  </>
                )}
              </div>
            </div>

            {/* Error State */}
            {error && (
              <div
                role="alert"
                className="rounded-xl border border-red-200 bg-red-50/70 p-5 text-sm text-red-900 dark:border-red-900/60 dark:bg-red-950/30 dark:text-red-200"
              >
                <p className="font-semibold">Unable to curate matches</p>
                <p className="mt-1 text-xs leading-relaxed opacity-90">{error}</p>
              </div>
            )}

            {/* Loading Skeleton Grid */}
            {isLoading && (
              <div className="space-y-4">
                <p className="text-xs font-medium text-stone-500 dark:text-stone-400">
                  {isBooksOnlySelection(formats)
                    ? 'Matching tone, pacing, and book & library availability...'
                    : 'Matching tone, pacing, and current US streaming availability...'}
                </p>
                <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
                  {Array.from({ length: 6 }).map((_, idx) => (
                    <div
                      key={idx}
                      className="h-80 animate-pulse rounded-xl border border-stone-200 bg-white p-6 dark:border-stone-800 dark:bg-[#1E1B18]"
                    >
                      <div className="flex items-start gap-4">
                        <div className="h-[108px] w-[72px] shrink-0 rounded-md bg-stone-200 sm:h-[120px] sm:w-[80px] dark:bg-stone-800" />
                        <div className="min-w-0 flex-1 space-y-2.5 pt-0.5">
                          <div className="h-3 w-28 rounded bg-stone-200 dark:bg-stone-800" />
                          <div className="h-6 w-5/6 rounded bg-stone-200 dark:bg-stone-800" />
                          <div className="h-3 w-36 rounded bg-stone-100 dark:bg-stone-900" />
                          <div className="h-3 w-24 rounded bg-stone-100 dark:bg-stone-900" />
                        </div>
                      </div>
                      <div className="mt-4 h-14 w-full rounded-lg bg-stone-100 dark:bg-stone-900" />
                      <div className="mt-4 h-3 w-48 rounded bg-stone-200 dark:bg-stone-800" />
                      <div className="mt-3 space-y-2">
                        <div className="h-3 w-full rounded bg-stone-100 dark:bg-stone-900" />
                        <div className="h-3 w-5/6 rounded bg-stone-100 dark:bg-stone-900" />
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Empty / Initial Editorial State */}
            {!isLoading && results.length === 0 && !error && (
              <div className="rounded-xl border border-stone-200/90 bg-white p-8 sm:p-10 dark:border-stone-800 dark:bg-[#1E1B18]">
                <div className="max-w-xl space-y-4">
                  <div className="inline-flex items-center gap-2 text-xs font-semibold tracking-wider text-[#9A3412] uppercase dark:text-amber-400">
                    <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Ready to Curate</span>
                  </div>
                  <h2 className="font-serif text-2xl font-semibold text-stone-900 dark:text-stone-100">
                    Tell us the feeling you’re chasing tonight.
                  </h2>
                  <p className="text-sm leading-relaxed text-stone-600 dark:text-stone-400">
                    Whether you want a misty BBC coastal mystery, an unhurried literary novel about
                    unexpected friendships, or an indie film with a warm bittersweet glow, adjust the
                    controls on the left—or try one of these starter moods right away:
                  </p>
                </div>

                <div className="mt-7 grid grid-cols-1 gap-4 sm:grid-cols-3">
                  {VIBE_PRESETS.map((preset) => (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => handleApplyPreset(preset)}
                      className="group flex cursor-pointer flex-col justify-between rounded-lg border border-stone-200 bg-[#FAF7F2] p-4 text-left transition-colors hover:border-[#9A3412]/50 hover:bg-white dark:border-stone-800 dark:bg-[#161412] dark:hover:border-amber-500/50 dark:hover:bg-[#1E1B18]"
                    >
                      <div>
                        <h3 className="font-serif text-base font-semibold text-stone-900 group-hover:text-[#9A3412] dark:text-stone-100 dark:group-hover:text-amber-400">
                          {preset.name}
                        </h3>
                        <p className="mt-1 text-xs text-stone-500 dark:text-stone-400">
                          {preset.subtitle}
                        </p>
                      </div>
                      <span className="mt-4 text-xs font-semibold text-[#9A3412] dark:text-amber-400">
                        Load mood &rarr;
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Curated Results Grid */}
            {!isLoading && results.length > 0 && (
              <div className="space-y-6">
                {curatorNote && (
                  <p className="font-serif text-base italic leading-relaxed text-stone-700 dark:text-stone-300">
                    &ldquo;{curatorNote}&rdquo;
                  </p>
                )}

                <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
                  {results.map((item) => (
                    <RecommendationCard
                      key={item.id}
                      item={item}
                      isSaved={isItemSaved(item)}
                      onToggleSave={handleToggleSave}
                      onMoreLikeThis={handleMoreLikeThis}
                      isLoading={isLoading}
                    />
                  ))}
                </div>

                {/* Continue Searching / Batch History Strip */}
                <div className="flex flex-col justify-between gap-4 rounded-xl border border-stone-200/90 bg-white px-5 py-4 sm:flex-row sm:items-center dark:border-stone-800 dark:bg-[#1E1B18]">
                  <div className="space-y-0.5">
                    <p className="text-sm font-semibold text-stone-900 dark:text-stone-100">
                      Not quite what you&apos;re looking for?
                    </p>
                    <p className="text-xs text-stone-600 dark:text-stone-400">
                      {resultBatches.length > 1 ? (
                        <>
                          Batch{' '}
                          <span className="font-mono font-medium tabular-nums">
                            {activeBatchIndex + 1} / {resultBatches.length}
                          </span>{' '}
                          · Skipping{' '}
                          <span className="font-mono tabular-nums">{totalSeenTitles}</span> titles
                          already shown in this search.
                        </>
                      ) : (
                        'Keep searching this same mood for 6 fresh recommendations without repeats.'
                      )}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                    {resultBatches.length > 1 && (
                      <div className="inline-flex items-center gap-1" role="group" aria-label="Recommendation batches">
                        <button
                          type="button"
                          onClick={() => {
                            setActiveBatchIndex((idx) => Math.max(0, idx - 1));
                            document
                              .getElementById('results-area')
                              ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                          }}
                          disabled={activeBatchIndex === 0}
                          aria-label="Previous batch"
                          className="inline-flex min-h-[40px] cursor-pointer items-center gap-1 rounded-lg border border-stone-200 bg-[#FAF7F2] px-3 py-2 text-xs font-medium text-stone-700 whitespace-nowrap transition-colors hover:bg-stone-100 disabled:cursor-not-allowed disabled:opacity-40 dark:border-stone-700 dark:bg-[#161412] dark:text-stone-300 dark:hover:bg-stone-800"
                        >
                          <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Previous</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setActiveBatchIndex((idx) =>
                              Math.min(resultBatches.length - 1, idx + 1)
                            );
                            document
                              .getElementById('results-area')
                              ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                          }}
                          disabled={activeBatchIndex >= resultBatches.length - 1}
                          aria-label="Next batch"
                          className="inline-flex min-h-[40px] cursor-pointer items-center gap-1 rounded-lg border border-stone-200 bg-[#FAF7F2] px-3 py-2 text-xs font-medium text-stone-700 whitespace-nowrap transition-colors hover:bg-stone-100 disabled:cursor-not-allowed disabled:opacity-40 dark:border-stone-700 dark:bg-[#161412] dark:text-stone-300 dark:hover:bg-stone-800"
                        >
                          <span>Next</span>
                          <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      </div>
                    )}

                    <button
                      type="button"
                      onClick={handleContinueSearch}
                      disabled={isLoading}
                      className="inline-flex min-h-[40px] cursor-pointer items-center gap-2 rounded-lg bg-[#9A3412] px-4 py-2 text-xs font-semibold text-white whitespace-nowrap shrink-0 transition-colors hover:bg-[#7C2D12] disabled:cursor-not-allowed disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#9A3412] dark:bg-amber-600 dark:text-stone-950 dark:hover:bg-amber-500 dark:focus-visible:outline-amber-500"
                    >
                      <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Keep Searching</span>
                    </button>
                  </div>
                </div>

                {/* Verified Grounding Sources */}
                {sources.length > 0 && (
                  <div className="border-t border-stone-200/80 pt-5 dark:border-stone-800">
                    <p className="text-xs font-semibold text-stone-600 dark:text-stone-400">
                      Availability &amp; release references verified via search:
                    </p>
                    <ul className="mt-2 flex flex-wrap gap-x-4 gap-y-1.5 text-xs">
                      {sources.map((src) => (
                        <li key={src.uri}>
                          <a
                            href={src.uri}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-stone-600 underline decoration-stone-300 underline-offset-2 transition-colors hover:text-[#9A3412] dark:text-stone-400 dark:decoration-stone-700 dark:hover:text-amber-400"
                          >
                            {src.title}
                          </a>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                {!searchGrounded && sources.length === 0 && (
                  <p className="border-t border-stone-200/80 pt-4 text-xs text-stone-500 dark:border-stone-800 dark:text-stone-400">
                    Live Search grounding was rate-limited on the current API key quota, so
                    streaming platforms reflect curated catalog knowledge—verify availability in
                    your app before starting.
                  </p>
                )}
              </div>
            )}
          </section>
        </div>
      </main>

      {/* Persistent Watch & Read List Drawer */}
      <SavedListDrawer
        isOpen={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        profiles={profiles}
        activeProfileId={activeProfile.id}
        savedByUser={savedByUser}
        onSelectProfile={setActiveProfileId}
        onCreateProfile={handleCreateProfile}
        onRenameProfile={handleRenameProfile}
        onDeleteProfile={handleDeleteProfile}
        savedItems={savedItems}
        onRemoveItem={handleRemoveSaved}
        onClearAll={handleClearActiveSaved}
        onMoreLikeThis={handleMoreLikeThis}
      />
    </div>
  );
}
