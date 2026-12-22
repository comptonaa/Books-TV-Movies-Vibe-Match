import React, { useEffect, useState } from 'react';
import {
  BookOpen,
  Clock,
  Compass,
  ExternalLink,
  Film,
  Gem,
  Headphones,
  Layers,
  Pencil,
  Plus,
  Star,
  Trash2,
  Tv,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import type { MediaFormat, RecommendationItem, SavedItem, UserProfile } from '../types.ts';
import { formatMediaLength, type FormattedMediaLength } from '../utils/mediaDuration.ts';
import { buildMoreInfoUrl } from '../utils/moreInfoUrl.ts';
import { MediaThumbnail } from './MediaThumbnail.tsx';

interface SavedListDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  profiles: UserProfile[];
  activeProfileId: string;
  savedByUser: Record<string, SavedItem[]>;
  onSelectProfile: (profileId: string) => void;
  onCreateProfile: (name: string) => void;
  onRenameProfile: (profileId: string, newName: string) => void;
  onDeleteProfile: (profileId: string) => void;
  savedItems: SavedItem[];
  onRemoveItem: (id: string) => void;
  onClearAll: () => void;
  onMoreLikeThis: (item: RecommendationItem) => void;
}

type FilterTab = 'All' | MediaFormat;

function formatBadgeIcon(format: MediaFormat) {
  switch (format) {
    case 'Book':
      return <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />;
    case 'Movie':
      return <Film className="h-3.5 w-3.5" aria-hidden="true" />;
    case 'TV Show':
      return <Tv className="h-3.5 w-3.5" aria-hidden="true" />;
  }
}

function getLengthIcon(kind: FormattedMediaLength['kind']) {
  switch (kind) {
    case 'movie':
      return <Clock className="h-3.5 w-3.5 shrink-0 text-stone-400 dark:text-stone-500" aria-hidden="true" />;
    case 'audiobook':
      return <Headphones className="h-3.5 w-3.5 shrink-0 text-stone-400 dark:text-stone-500" aria-hidden="true" />;
    case 'tv':
      return <Layers className="h-3.5 w-3.5 shrink-0 text-stone-400 dark:text-stone-500" aria-hidden="true" />;
  }
}

export const SavedListDrawer: React.FC<SavedListDrawerProps> = ({
  isOpen,
  onClose,
  profiles,
  activeProfileId,
  savedByUser,
  onSelectProfile,
  onCreateProfile,
  onRenameProfile,
  onDeleteProfile,
  savedItems,
  onRemoveItem,
  onClearAll,
  onMoreLikeThis,
}) => {
  const [filter, setFilter] = useState<FilterTab>('All');
  const [newPersonName, setNewPersonName] = useState('');
  const [showAddPerson, setShowAddPerson] = useState(false);
  const [editingProfileId, setEditingProfileId] = useState<string | null>(null);
  const [editingName, setEditingName] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const activeProfile = profiles.find((p) => p.id === activeProfileId) ?? profiles[0];

  const filteredItems =
    filter === 'All' ? savedItems : savedItems.filter((item) => item.format === filter);

  const tabs: { label: string; value: FilterTab; count: number }[] = [
    { label: 'All', value: 'All', count: savedItems.length },
    { label: 'Books', value: 'Book', count: savedItems.filter((i) => i.format === 'Book').length },
    { label: 'Movies', value: 'Movie', count: savedItems.filter((i) => i.format === 'Movie').length },
    {
      label: 'TV Shows',
      value: 'TV Show',
      count: savedItems.filter((i) => i.format === 'TV Show').length,
    },
  ];

  const handleAddPersonSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newPersonName.trim();
    if (!trimmed) return;
    onCreateProfile(trimmed);
    setNewPersonName('');
    setShowAddPerson(false);
  };

  const handleRenameSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingProfileId) return;
    const trimmed = editingName.trim();
    if (trimmed) {
      onRenameProfile(editingProfileId, trimmed);
    }
    setEditingProfileId(null);
    setEditingName('');
  };

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-stone-950/50 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="saved-drawer-title"
      onClick={onClose}
    >
      <div
        className="flex h-full w-full max-w-md flex-col border-l border-stone-200 bg-[#FAF7F2] shadow-2xl dark:border-stone-800 dark:bg-[#161412]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-stone-200 px-6 py-5 dark:border-stone-800">
          <div>
            <h2
              id="saved-drawer-title"
              className="font-serif text-xl font-semibold text-stone-900 dark:text-stone-100"
            >
              Watch &amp; Read List
            </h2>
            <p className="mt-0.5 text-xs text-stone-500 dark:text-stone-400">
              Divide saved picks by person in your browser.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Watch & Read List"
            className="rounded-lg p-2 text-stone-500 transition-colors hover:bg-stone-200/70 hover:text-stone-900 dark:text-stone-400 dark:hover:bg-stone-800 dark:hover:text-stone-100"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        {/* User Profile Switcher */}
        <div className="border-b border-stone-200 bg-white/70 px-6 py-3.5 dark:border-stone-800 dark:bg-[#1E1B18]/70">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-stone-700 dark:text-stone-300">
              <Users className="h-3.5 w-3.5 text-[#9A3412] dark:text-amber-400" aria-hidden="true" />
              <span>Lists by Person</span>
            </span>
            <button
              type="button"
              onClick={() => setShowAddPerson((prev) => !prev)}
              className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-semibold text-[#9A3412] transition-colors hover:bg-[#9A3412]/10 dark:text-amber-400 dark:hover:bg-amber-500/15"
            >
              <UserPlus className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{showAddPerson ? 'Cancel' : 'Add person'}</span>
            </button>
          </div>

          {/* Profile selector buttons */}
          <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
            {profiles.map((profile) => {
              const active = profile.id === activeProfile?.id;
              const count = (savedByUser[profile.id] ?? []).length;
              return (
                <div key={profile.id} className="inline-flex items-center">
                  <button
                    type="button"
                    onClick={() => onSelectProfile(profile.id)}
                    aria-pressed={active}
                    className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium whitespace-nowrap transition-colors ${
                      active
                        ? 'border-[#9A3412] bg-[#9A3412] text-white dark:border-amber-600 dark:bg-amber-600 dark:text-stone-950'
                        : 'border-stone-200 bg-white text-stone-700 hover:bg-stone-100 dark:border-stone-700 dark:bg-[#161412] dark:text-stone-300 dark:hover:bg-stone-800'
                    }`}
                  >
                    <span>{profile.name}</span>
                    <span className="font-mono text-[11px] opacity-80 tabular-nums">({count})</span>
                  </button>
                </div>
              );
            })}
          </div>

          {/* Active profile quick actions (rename / remove) */}
          {activeProfile && (
            <div className="mt-2 flex items-center justify-between gap-2 text-[11px] text-stone-500 dark:text-stone-400">
              <span>
                Saving new bookmarks to{' '}
                <strong className="font-semibold text-stone-800 dark:text-stone-200">
                  {activeProfile.name}
                </strong>
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setEditingProfileId(activeProfile.id);
                    setEditingName(activeProfile.name);
                  }}
                  className="inline-flex items-center gap-1 hover:text-stone-900 dark:hover:text-stone-200"
                >
                  <Pencil className="h-3 w-3" aria-hidden="true" />
                  <span>Rename</span>
                </button>
                {profiles.length > 1 && (
                  <button
                    type="button"
                    onClick={() => onDeleteProfile(activeProfile.id)}
                    className="hover:text-red-700 dark:hover:text-red-400"
                  >
                    Remove
                  </button>
                )}
              </div>
            </div>
          )}

          {/* Inline Add Person Form */}
          {showAddPerson && (
            <form onSubmit={handleAddPersonSubmit} className="mt-2.5 flex items-center gap-2">
              <input
                type="text"
                value={newPersonName}
                onChange={(e) => setNewPersonName(e.target.value)}
                placeholder="Person's name (e.g., Jordan)"
                aria-label="New person profile name"
                maxLength={32}
                autoFocus
                className="min-w-0 flex-1 rounded-lg border border-stone-300 bg-white px-3 py-1.5 text-xs text-stone-900 placeholder:text-stone-400 focus:border-[#9A3412] focus:outline-none dark:border-stone-700 dark:bg-[#161412] dark:text-stone-100 dark:placeholder:text-stone-500 dark:focus:border-amber-500"
              />
              <button
                type="submit"
                className="inline-flex items-center gap-1 rounded-lg bg-[#9A3412] px-3 py-1.5 text-xs font-semibold text-white whitespace-nowrap hover:bg-[#7C2D12] dark:bg-amber-600 dark:text-stone-950"
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Add</span>
              </button>
            </form>
          )}

          {/* Inline Rename Form */}
          {editingProfileId && (
            <form onSubmit={handleRenameSubmit} className="mt-2.5 flex items-center gap-2">
              <input
                type="text"
                value={editingName}
                onChange={(e) => setEditingName(e.target.value)}
                aria-label="Rename profile"
                maxLength={32}
                autoFocus
                className="min-w-0 flex-1 rounded-lg border border-stone-300 bg-white px-3 py-1.5 text-xs text-stone-900 focus:border-[#9A3412] focus:outline-none dark:border-stone-700 dark:bg-[#161412] dark:text-stone-100 dark:focus:border-amber-500"
              />
              <button
                type="submit"
                className="rounded-lg bg-stone-900 px-3 py-1.5 text-xs font-semibold text-white dark:bg-amber-600 dark:text-stone-950"
              >
                Save
              </button>
              <button
                type="button"
                onClick={() => setEditingProfileId(null)}
                className="rounded-lg px-2 py-1.5 text-xs text-stone-500 hover:text-stone-800 dark:text-stone-400"
              >
                Cancel
              </button>
            </form>
          )}
        </div>

        {/* Filter Tabs */}
        <div className="flex items-center gap-1 border-b border-stone-200 px-6 py-3 dark:border-stone-800">
          {tabs.map((tab) => {
            const active = filter === tab.value;
            return (
              <button
                key={tab.value}
                type="button"
                onClick={() => setFilter(tab.value)}
                className={`rounded-md px-2.5 py-1.5 text-xs font-medium whitespace-nowrap transition-colors ${
                  active
                    ? 'bg-stone-900 text-white dark:bg-amber-600 dark:text-stone-950'
                    : 'text-stone-600 hover:bg-stone-200/60 hover:text-stone-900 dark:text-stone-400 dark:hover:bg-stone-800 dark:hover:text-stone-100'
                }`}
              >
                {tab.label}{' '}
                <span className="ml-0.5 font-mono text-[11px] opacity-80 tabular-nums">
                  ({tab.count})
                </span>
              </button>
            );
          })}
        </div>

        {/* Saved Items List */}
        <div className="flex-1 overflow-y-auto px-6 py-5">
          {filteredItems.length === 0 ? (
            <div className="flex h-full flex-col items-center justify-center py-12 text-center">
              <p className="font-serif text-lg font-medium text-stone-700 dark:text-stone-300">
                {savedItems.length === 0
                  ? `${activeProfile?.name ?? 'Your'} list is empty`
                  : `No saved ${filter.toLowerCase()}s for ${activeProfile?.name ?? 'this profile'}`}
              </p>
              <p className="mt-2 max-w-xs text-xs leading-relaxed text-stone-500 dark:text-stone-400">
                Bookmark any recommendation card to keep its title, creator, and streaming platform
                saved under {activeProfile?.name ?? 'your profile'}.
              </p>
            </div>
          ) : (
            <ul className="space-y-4">
              {filteredItems.map((item) => {
                const mediaLength = formatMediaLength(item);
                return (
                <li
                  key={item.id}
                  className="rounded-xl border border-stone-200 bg-white p-4 dark:border-stone-800 dark:bg-[#1E1B18]"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex min-w-0 flex-1 items-start gap-3">
                      <MediaThumbnail
                        src={item.thumbnailUrl}
                        title={item.title}
                        format={item.format}
                        year={item.year}
                        size="drawer"
                      />
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-medium text-stone-500 dark:text-stone-400">
                          <span className="inline-flex items-center gap-1 font-semibold text-[#9A3412] dark:text-amber-400">
                            {formatBadgeIcon(item.format)}
                            <span>{item.format}</span>
                          </span>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono tabular-nums">{item.year}</span>
                          <span aria-hidden="true">·</span>
                          <span>{item.creator}</span>
                          {item.isHiddenGem && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="inline-flex items-center gap-1 font-semibold text-[#9A3412] dark:text-amber-400">
                                <Gem className="h-3 w-3" aria-hidden="true" />
                                <span>Hidden Gem</span>
                              </span>
                            </>
                          )}
                        </div>
                        <h3 className="mt-1 font-serif text-lg leading-snug font-semibold text-stone-900 dark:text-stone-100">
                          {item.title}
                        </h3>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => onRemoveItem(item.id)}
                      aria-label={`Remove ${item.title}`}
                      className="shrink-0 rounded-md p-1.5 text-stone-400 transition-colors hover:bg-stone-100 hover:text-red-700 dark:hover:bg-stone-800 dark:hover:text-red-400"
                    >
                      <Trash2 className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </div>

                  <p className="mt-2 text-xs font-medium text-stone-700 dark:text-stone-300">
                    Find it on: {item.whereToFind.join(' · ')}
                  </p>

                  {mediaLength && (
                    <p
                      className="mt-1.5 flex flex-wrap items-center gap-1.5 text-xs text-stone-600 dark:text-stone-400"
                      aria-label={mediaLength.ariaLabel}
                    >
                      {getLengthIcon(mediaLength.kind)}
                      {mediaLength.prefix && (
                        <span className="text-stone-500 dark:text-stone-400">
                          {mediaLength.prefix}:
                        </span>
                      )}
                      <span className="font-mono font-medium text-stone-800 tabular-nums dark:text-stone-200">
                        {mediaLength.value}
                      </span>
                      {mediaLength.secondary && (
                        <span className="text-stone-500 dark:text-stone-400">
                          {mediaLength.secondary}
                        </span>
                      )}
                    </p>
                  )}

                  {typeof item.rating === 'number' && (
                    <p className="mt-1.5 flex items-center gap-1.5 text-xs text-stone-600 dark:text-stone-400">
                      <Star
                        className="h-3.5 w-3.5 fill-amber-600 text-amber-600 dark:fill-amber-400 dark:text-amber-400"
                        aria-hidden="true"
                      />
                      <span className="font-mono font-semibold text-stone-800 tabular-nums dark:text-stone-200">
                        {item.rating.toFixed(1)} / 5
                      </span>
                      {item.ratingSource && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span>{item.ratingSource}</span>
                        </>
                      )}
                    </p>
                  )}

                  <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-stone-100 pt-3 dark:border-stone-800">
                    <div className="flex items-center gap-3">
                      <button
                        type="button"
                        onClick={() => {
                          onMoreLikeThis(item);
                          onClose();
                        }}
                        className="inline-flex cursor-pointer items-center gap-1.5 text-xs font-semibold text-[#9A3412] whitespace-nowrap hover:underline dark:text-amber-400"
                      >
                        <Compass className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>More Like This</span>
                      </button>
                      <a
                        href={buildMoreInfoUrl(item)}
                        target="_blank"
                        rel="noopener noreferrer"
                        aria-label={`More info about ${item.title} on the web (opens in a new tab)`}
                        className="inline-flex items-center gap-1 text-xs font-medium text-stone-600 whitespace-nowrap transition-colors hover:text-stone-900 hover:underline dark:text-stone-400 dark:hover:text-stone-100"
                      >
                        <span>More Info</span>
                        <ExternalLink className="h-3 w-3" aria-hidden="true" />
                      </a>
                    </div>
                    <span className="text-[11px] text-stone-400 dark:text-stone-500">
                      Saved {new Date(item.savedAt).toLocaleDateString()}
                    </span>
                  </div>
                </li>
                );
              })}
            </ul>
          )}
        </div>

        {/* Footer */}
        {savedItems.length > 0 && (
          <div className="flex items-center justify-between border-t border-stone-200 px-6 py-4 dark:border-stone-800">
            <span className="text-xs text-stone-500 dark:text-stone-400">
              {activeProfile?.name}: {savedItems.length}{' '}
              {savedItems.length === 1 ? 'title' : 'titles'}
            </span>
            <button
              type="button"
              onClick={onClearAll}
              className="text-xs font-medium text-stone-600 hover:text-red-700 dark:text-stone-400 dark:hover:text-red-400"
            >
              Clear {activeProfile?.name}&apos;s list
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
