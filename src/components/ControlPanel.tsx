import React, { useState } from 'react';
import {
  BookOpen,
  Check,
  ChevronDown,
  ChevronUp,
  Film,
  Gem,
  Plus,
  Search,
  Tv,
  X,
} from 'lucide-react';
import { DEFAULT_STREAMING_SERVICES, MOOD_PLACEHOLDER, VIBE_PRESETS } from '../data/presets.ts';
import type { AtmosphericSliders, MediaFormat, VibePreset } from '../types.ts';
import { isBooksOnlySelection } from '../utils/streamingRules.ts';

interface ControlPanelProps {
  formats: MediaFormat[];
  onToggleFormat: (format: MediaFormat) => void;
  includeHiddenGems: boolean;
  onToggleIncludeHiddenGems: () => void;
  anyStreaming: boolean;
  onToggleAnyStreaming: (any: boolean) => void;
  selectedServices: string[];
  onToggleService: (service: string) => void;
  customServices: string[];
  onAddCustomService: (service: string) => void;
  onRemoveCustomService: (service: string) => void;
  moodDescription: string;
  onChangeMoodDescription: (val: string) => void;
  sliders: AtmosphericSliders;
  onChangeSlider: (key: keyof AtmosphericSliders, val: number) => void;
  preferredCreators: string;
  onChangePreferredCreators: (val: string) => void;
  exclusions: string;
  onChangeExclusions: (val: string) => void;
  onApplyPreset: (preset: VibePreset) => void;
  activePresetId: string | null;
  onSubmit: () => void;
  isLoading: boolean;
  formatError: string | null;
}

const FORMAT_OPTIONS: { value: MediaFormat; label: string; icon: React.ReactNode }[] = [
  { value: 'Book', label: 'Books', icon: <BookOpen className="h-4 w-4" aria-hidden="true" /> },
  { value: 'Movie', label: 'Movies', icon: <Film className="h-4 w-4" aria-hidden="true" /> },
  { value: 'TV Show', label: 'TV Shows', icon: <Tv className="h-4 w-4" aria-hidden="true" /> },
];

const SLIDER_CONFIG: {
  key: keyof AtmosphericSliders;
  label: string;
  lowLabel: string;
  highLabel: string;
}[] = [
  {
    key: 'emotionalTone',
    label: 'Emotional Tone',
    lowLabel: 'Cozy & Uplifting',
    highLabel: 'Dark & Bleak',
  },
  {
    key: 'pacing',
    label: 'Pacing',
    lowLabel: 'Meditative & Slow-Burn',
    highLabel: 'Fast & Propulsive',
  },
  {
    key: 'storyFocus',
    label: 'Story Focus',
    lowLabel: 'Character & Relationships',
    highLabel: 'Plot & High Stakes',
  },
  {
    key: 'settingEra',
    label: 'Setting & Era',
    lowLabel: 'Grounded & Contemporary',
    highLabel: 'Historical or Speculative',
  },
];

export const ControlPanel: React.FC<ControlPanelProps> = ({
  formats,
  onToggleFormat,
  includeHiddenGems,
  onToggleIncludeHiddenGems,
  anyStreaming,
  onToggleAnyStreaming,
  selectedServices,
  onToggleService,
  customServices,
  onAddCustomService,
  onRemoveCustomService,
  moodDescription,
  onChangeMoodDescription,
  sliders,
  onChangeSlider,
  preferredCreators,
  onChangePreferredCreators,
  exclusions,
  onChangeExclusions,
  onApplyPreset,
  activePresetId,
  onSubmit,
  isLoading,
  formatError,
}) => {
  const [streamingExpanded, setStreamingExpanded] = useState(true);
  const [customInput, setCustomInput] = useState('');

  const booksOnly = isBooksOnlySelection(formats);
  const allServices = [...DEFAULT_STREAMING_SERVICES, ...customServices];

  const handleAddService = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = customInput.trim();
    if (!trimmed) return;
    onAddCustomService(trimmed);
    setCustomInput('');
  };

  const handleFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSubmit();
  };

  return (
    <aside
      id="curator-controls"
      aria-label="Mood and preference controls"
      className="w-full rounded-xl border border-stone-200/90 bg-white p-5 sm:p-6 dark:border-stone-800 dark:bg-[#1E1B18]"
    >
      <form onSubmit={handleFormSubmit} className="space-y-6">
        {/* Media Format Toggles */}
        <div>
          <div className="mb-2.5 flex items-baseline justify-between">
            <label className="text-sm font-semibold text-stone-900 dark:text-stone-100">
              Media Formats
            </label>
            <span className="text-xs text-stone-500 dark:text-stone-400">
              Select 1, 2, or all 3
            </span>
          </div>
          <div className="grid grid-cols-3 gap-2" role="group" aria-label="Media format selection">
            {FORMAT_OPTIONS.map((opt) => {
              const active = formats.includes(opt.value);
              return (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => onToggleFormat(opt.value)}
                  aria-pressed={active}
                  className={`flex min-h-[42px] items-center justify-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-semibold whitespace-nowrap shrink-0 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#9A3412] dark:focus-visible:outline-amber-500 ${
                    active
                      ? 'border-[#9A3412] bg-[#9A3412] text-white dark:border-amber-600 dark:bg-amber-600 dark:text-stone-950'
                      : 'border-stone-200 bg-[#FAF7F2] text-stone-700 hover:border-stone-300 hover:bg-stone-100 dark:border-stone-700 dark:bg-[#161412] dark:text-stone-300 dark:hover:border-stone-600'
                  }`}
                >
                  {opt.icon}
                  <span>{opt.label}</span>
                </button>
              );
            })}
          </div>
          {formatError && (
            <p className="mt-1.5 text-xs font-medium text-red-700 dark:text-red-400">
              {formatError}
            </p>
          )}
        </div>

        {/* Include Hidden Gems Discovery Toggle */}
        <div className="rounded-lg border border-stone-200 bg-[#FAF7F2] p-4 dark:border-stone-800 dark:bg-[#161412]">
          <div className="flex items-start justify-between gap-4">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <Gem
                  className={`h-4 w-4 shrink-0 ${
                    includeHiddenGems
                      ? 'text-[#9A3412] dark:text-amber-500'
                      : 'text-stone-500 dark:text-stone-400'
                  }`}
                  aria-hidden="true"
                />
                <span
                  id="hidden-gems-label"
                  className="text-sm font-semibold text-stone-900 dark:text-stone-100"
                >
                  Include Hidden Gems
                </span>
              </div>
              <p
                id="hidden-gems-desc"
                className="text-xs leading-relaxed text-stone-600 dark:text-stone-400"
              >
                Blend in indie films, British/PBS series, and under-the-radar books alongside
                more familiar favorites.
              </p>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={includeHiddenGems}
              aria-labelledby="hidden-gems-label"
              aria-describedby="hidden-gems-desc"
              onClick={onToggleIncludeHiddenGems}
              className={`relative inline-flex h-7 w-12 shrink-0 cursor-pointer items-center rounded-full border transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#9A3412] dark:focus-visible:outline-amber-500 ${
                includeHiddenGems
                  ? 'border-[#9A3412] bg-[#9A3412] dark:border-amber-600 dark:bg-amber-600'
                  : 'border-stone-300 bg-stone-200 dark:border-stone-700 dark:bg-stone-800'
              }`}
            >
              <span
                className={`inline-block h-5 w-5 transform rounded-full bg-white shadow-sm transition-transform duration-150 ${
                  includeHiddenGems ? 'translate-x-6' : 'translate-x-1'
                }`}
              />
            </button>
          </div>
        </div>

        {/* My Streaming Services Filter */}
        <div
          id="streaming-filters"
          className="rounded-lg border border-stone-200 bg-[#FAF7F2] p-4 dark:border-stone-800 dark:bg-[#161412]"
        >
          {booksOnly ? (
            <div className="space-y-1">
              <div className="flex items-center justify-between gap-2">
                <span className="text-sm font-semibold text-stone-900 dark:text-stone-100">
                  My Streaming Services
                </span>
                <span className="text-xs font-medium text-stone-500 whitespace-nowrap dark:text-stone-400">
                  Not needed for Books
                </span>
              </div>
              <p className="text-xs leading-relaxed text-stone-600 dark:text-stone-400">
                No streaming service is required when searching for Books only. Results include
                Print, Audiobook, and library lending (Libby / Hoopla) automatically.
              </p>
            </div>
          ) : (
            <>
              <div className="flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => setStreamingExpanded((prev) => !prev)}
                  aria-expanded={streamingExpanded}
                  className="flex items-center gap-2 text-left text-sm font-semibold text-stone-900 hover:text-[#9A3412] dark:text-stone-100 dark:hover:text-amber-400"
                >
                  <span>My Streaming Services</span>
                  {streamingExpanded ? (
                    <ChevronUp className="h-4 w-4 text-stone-500" aria-hidden="true" />
                  ) : (
                    <ChevronDown className="h-4 w-4 text-stone-500" aria-hidden="true" />
                  )}
                </button>

                {/* Quick Any / Show All toggle */}
                <button
                  type="button"
                  onClick={() => onToggleAnyStreaming(!anyStreaming)}
                  aria-pressed={anyStreaming}
                  className={`rounded-md border px-2.5 py-1 text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
                    anyStreaming
                      ? 'border-[#9A3412]/30 bg-[#9A3412]/10 text-[#9A3412] dark:border-amber-500/40 dark:bg-amber-500/15 dark:text-amber-300'
                      : 'border-stone-300 bg-white text-stone-700 hover:bg-stone-100 dark:border-stone-700 dark:bg-[#1E1B18] dark:text-stone-300'
                  }`}
                >
                  {anyStreaming ? 'Any / Show All (Active)' : 'Show All Services'}
                </button>
              </div>

              <p className="mt-1 text-xs text-stone-500 dark:text-stone-400">
                {anyStreaming
                  ? 'Browsing all US platforms. Check services below to restrict Movies & TV.'
                  : selectedServices.length > 0
                    ? `Filtering Movies & TV strictly to ${selectedServices.length} selected ${
                        selectedServices.length === 1 ? 'service' : 'services'
                      }.`
                    : 'Select at least one service or switch back to Any / Show All.'}
              </p>

          {streamingExpanded && (
            <div className="mt-3.5 space-y-3 border-t border-stone-200/80 pt-3.5 dark:border-stone-800">
              <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                {allServices.map((service) => {
                  const isChecked = !anyStreaming && selectedServices.includes(service);
                  const isCustom = customServices.includes(service);
                  return (
                    <div key={service} className="flex items-center justify-between gap-1">
                      <label className="flex min-h-[34px] flex-1 cursor-pointer items-center gap-2 rounded-md px-1.5 py-1 text-xs text-stone-800 transition-colors hover:bg-stone-200/50 dark:text-stone-200 dark:hover:bg-stone-800/60">
                        <input
                          type="checkbox"
                          checked={isChecked}
                          onChange={() => onToggleService(service)}
                          className="h-4 w-4 rounded border-stone-300 text-[#9A3412] accent-[#9A3412] focus:ring-[#9A3412] dark:border-stone-600 dark:accent-amber-500"
                        />
                        <span className="leading-snug">{service}</span>
                      </label>
                      {isCustom && (
                        <button
                          type="button"
                          onClick={() => onRemoveCustomService(service)}
                          aria-label={`Remove ${service}`}
                          className="rounded p-1 text-stone-400 hover:bg-stone-200 hover:text-stone-700 dark:hover:bg-stone-800 dark:hover:text-stone-200"
                        >
                          <X className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>

              {/* Add custom service */}
              <div className="flex items-center gap-2 pt-1">
                <input
                  type="text"
                  value={customInput}
                  onChange={(e) => setCustomInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleAddService(e);
                    }
                  }}
                  placeholder="+ Add another service (e.g., Criterion Channel)"
                  aria-label="Add another streaming service"
                  className="min-w-0 flex-1 rounded-lg border border-stone-300 bg-white px-3 py-1.5 text-xs text-stone-900 placeholder:text-stone-400 focus:border-[#9A3412] focus:outline-none dark:border-stone-700 dark:bg-[#1E1B18] dark:text-stone-100 dark:placeholder:text-stone-500 dark:focus:border-amber-500"
                />
                <button
                  type="button"
                  onClick={handleAddService}
                  className="inline-flex min-h-[34px] items-center gap-1 rounded-lg border border-stone-300 bg-white px-3 py-1.5 text-xs font-medium text-stone-800 whitespace-nowrap shrink-0 hover:bg-stone-100 dark:border-stone-700 dark:bg-[#1E1B18] dark:text-stone-200 dark:hover:bg-stone-800"
                >
                  <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Add</span>
                </button>
              </div>

              {formats.includes('Book') && !anyStreaming && selectedServices.length > 0 && (
                <p className="text-[11px] leading-relaxed text-stone-500 dark:text-stone-400">
                  Books remain included and will prioritize library lending (Libby / Hoopla) along
                  with print and audio.
                </p>
              )}
            </div>
          )}
            </>
          )}
        </div>

        {/* Starter Vibe Presets */}
        <div id="starter-vibes">
          <div className="mb-2 flex items-baseline justify-between">
            <span className="text-xs font-semibold tracking-wide text-stone-600 dark:text-stone-400">
              Starter Vibe Presets
            </span>
            <span className="text-[11px] text-stone-500 dark:text-stone-400">
              One-click fill
            </span>
          </div>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
            {VIBE_PRESETS.map((preset) => {
              const isSelected = activePresetId === preset.id;
              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => onApplyPreset(preset)}
                  aria-pressed={isSelected}
                  className={`flex min-h-[50px] cursor-pointer items-center justify-between gap-1.5 rounded-lg border px-2.5 py-2 text-left text-[11px] leading-snug font-medium transition-colors ${
                    isSelected
                      ? 'border-[#9A3412] bg-[#9A3412]/10 text-[#9A3412] dark:border-amber-500 dark:bg-amber-500/15 dark:text-amber-300'
                      : 'border-stone-200 bg-[#FAF7F2] text-stone-700 hover:border-stone-300 hover:bg-stone-100 dark:border-stone-700 dark:bg-[#161412] dark:text-stone-300 dark:hover:border-stone-600'
                  }`}
                >
                  <span>{preset.name}</span>
                  {isSelected && <Check className="h-3 w-3 shrink-0" aria-hidden="true" />}
                </button>
              );
            })}
          </div>
        </div>

        {/* Describe Your Mood Text Area */}
        <div>
          <label
            htmlFor="mood-description"
            className="mb-2 block text-sm font-semibold text-stone-900 dark:text-stone-100"
          >
            Describe Your Mood
          </label>
          <textarea
            id="mood-description"
            rows={4}
            value={moodDescription}
            onChange={(e) => onChangeMoodDescription(e.target.value)}
            placeholder={MOOD_PLACEHOLDER}
            className="w-full resize-y rounded-lg border border-stone-300 bg-[#FAF7F2] px-3.5 py-2.5 text-sm leading-relaxed text-stone-900 placeholder:text-stone-400 focus:border-[#9A3412] focus:bg-white focus:outline-none dark:border-stone-700 dark:bg-[#161412] dark:text-stone-100 dark:placeholder:text-stone-500 dark:focus:border-amber-500 dark:focus:bg-[#1E1B18]"
          />
        </div>

        {/* Atmospheric Sliders */}
        <div className="space-y-4 border-t border-stone-200/80 pt-5 dark:border-stone-800">
          <h2 className="font-sans text-sm font-semibold text-stone-900 dark:text-stone-100">
            Atmospheric Profile
          </h2>
          {SLIDER_CONFIG.map((cfg) => {
            const val = sliders[cfg.key];
            return (
              <div key={cfg.key} className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <label
                    htmlFor={`slider-${cfg.key}`}
                    className="text-xs font-semibold text-stone-800 dark:text-stone-200"
                  >
                    {cfg.label}
                  </label>
                  <span className="font-mono text-xs font-medium text-[#9A3412] tabular-nums dark:text-amber-400">
                    {val} / 5
                  </span>
                </div>
                <input
                  id={`slider-${cfg.key}`}
                  type="range"
                  min={1}
                  max={5}
                  step={1}
                  value={val}
                  onChange={(e) => onChangeSlider(cfg.key, Number(e.target.value))}
                  className="vibe-slider w-full bg-stone-200 dark:bg-stone-800"
                />
                <div className="flex items-center justify-between gap-2 text-[11px] text-stone-500 dark:text-stone-400">
                  <span>{cfg.lowLabel} (1)</span>
                  <span className="text-right">{cfg.highLabel} (5)</span>
                </div>
              </div>
            );
          })}
        </div>

        {/* Optional Authors / Actors / Directors */}
        <div>
          <label
            htmlFor="preferred-creators-input"
            className="mb-1.5 block text-xs font-semibold text-stone-800 dark:text-stone-200"
          >
            Authors, actors, or directors to include
          </label>
          <input
            id="preferred-creators-input"
            type="text"
            value={preferredCreators}
            onChange={(e) => onChangePreferredCreators(e.target.value)}
            placeholder="e.g., Donna Tartt, Olivia Colman, Greta Gerwig, Kore-eda"
            className="w-full rounded-lg border border-stone-300 bg-[#FAF7F2] px-3.5 py-2 text-xs text-stone-900 placeholder:text-stone-400 focus:border-[#9A3412] focus:bg-white focus:outline-none dark:border-stone-700 dark:bg-[#161412] dark:text-stone-100 dark:placeholder:text-stone-500 dark:focus:border-amber-500 dark:focus:bg-[#1E1B18]"
          />
          <p className="mt-1 text-[11px] text-stone-500 dark:text-stone-400">
            Optional — weave in works by or starring these people when matching your mood.
          </p>
        </div>

        {/* Optional Exclusions */}
        <div>
          <label
            htmlFor="exclusions-input"
            className="mb-1.5 block text-xs font-semibold text-stone-800 dark:text-stone-200"
          >
            Things to avoid
          </label>
          <input
            id="exclusions-input"
            type="text"
            value={exclusions}
            onChange={(e) => onChangeExclusions(e.target.value)}
            placeholder="e.g., no cliffhangers, no graphic violence, no love triangles"
            className="w-full rounded-lg border border-stone-300 bg-[#FAF7F2] px-3.5 py-2 text-xs text-stone-900 placeholder:text-stone-400 focus:border-[#9A3412] focus:bg-white focus:outline-none dark:border-stone-700 dark:bg-[#161412] dark:text-stone-100 dark:placeholder:text-stone-500 dark:focus:border-amber-500 dark:focus:bg-[#1E1B18]"
          />
        </div>

        {/* Primary CTA */}
        <button
          type="submit"
          disabled={isLoading}
          className="inline-flex min-h-[46px] w-full cursor-pointer items-center justify-center gap-2 rounded-lg bg-[#9A3412] px-5 py-3 text-sm font-semibold text-white transition-colors hover:bg-[#7C2D12] disabled:cursor-not-allowed disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#9A3412] dark:bg-amber-600 dark:text-stone-950 dark:hover:bg-amber-500 dark:focus-visible:outline-amber-500"
        >
          <Search className="h-4 w-4" aria-hidden="true" />
          <span>{isLoading ? 'Curating Your Matches...' : 'Find My Matches'}</span>
        </button>
      </form>
    </aside>
  );
};
