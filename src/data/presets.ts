import type { VibePreset } from '../types.ts';

export const DEFAULT_STREAMING_SERVICES: string[] = [
  'Netflix',
  'Prime Video',
  'Hulu',
  'Max',
  'Apple TV+',
  'Disney+',
  'Peacock',
  'Paramount+',
  'PBS / PBS Passport',
  'BritBox',
  'Acorn TV',
  'Pluto TV',
  'Free / Library (Tubi / Hoopla / Kanopy)',
];

export const MOOD_PLACEHOLDER =
  'A slow-burn story set in an isolated rural town with rich local folklore, complex female friendships, and a bittersweet ending—nothing overly cynical.';

export const VIBE_PRESETS: VibePreset[] = [
  {
    id: 'rainy-sunday',
    name: 'Rainy Sunday Comfort',
    subtitle: 'Warm, restorative, gentle wit',
    moodDescription:
      'Gentle, restorative storytelling with eccentric neighbors, warm domestic rituals, quiet humor, and emotional generosity—the literary or cinematic equivalent of tea by a rainy window.',
    sliders: {
      emotionalTone: 1,
      pacing: 2,
      storyFocus: 1,
      settingEra: 2,
    },
    exclusions: 'no graphic violence, no cruel twists, no mean-spirited humor',
  },
  {
    id: 'small-town-mystery',
    name: 'Atmospheric Small-Town Mystery',
    subtitle: 'Foggy coastal air, buried secrets',
    moodDescription:
      'A moody, deliberate mystery set in a tight-knit coastal or rural community where landscape and weather feel like characters, driven by flawed ordinary people rather than slick forensics.',
    sliders: {
      emotionalTone: 4,
      pacing: 2,
      storyFocus: 3,
      settingEra: 2,
    },
    exclusions: 'no gratuitous gore, no cartoonish villains',
  },
  {
    id: 'heartfelt-nostalgic',
    name: 'Heartfelt & Nostalgic',
    subtitle: 'Bittersweet memory, enduring bonds',
    moodDescription:
      'A deeply human, wistful story spanning years of friendship or family history—rich with sensory period detail, unspoken longing, and a tender, earned emotional payoff.',
    sliders: {
      emotionalTone: 2,
      pacing: 2,
      storyFocus: 1,
      settingEra: 4,
    },
    exclusions: 'no cynical detachment, no unresolved cliffhangers',
  },
  {
    id: 'wry-clever-wit',
    name: 'Wry & Clever Wit',
    subtitle: 'Sharp banter, dry social comedy',
    moodDescription:
      'Razor-sharp, dryly funny storytelling propelled by sparkling dialogue, affectionate human foibles, and observant social comedy—clever without ever turning cruel or cynical.',
    sliders: {
      emotionalTone: 2,
      pacing: 4,
      storyFocus: 2,
      settingEra: 1,
    },
    exclusions: 'no slapstick, no mean-spirited humiliation, no bleak endings',
  },
  {
    id: 'slow-burn-psychological',
    name: 'Slow-Burn Psychological Tension',
    subtitle: 'Simmering unease, shifting truths',
    moodDescription:
      'Taut, unnerving psychological suspense built through quiet silences, unreliable perspectives, and shifting power dynamics—lingering dread and moral ambiguity rather than loud action.',
    sliders: {
      emotionalTone: 5,
      pacing: 1,
      storyFocus: 2,
      settingEra: 2,
    },
    exclusions: 'no cheap jump scares, no excessive gore, no contrived twists',
  },
  {
    id: 'lush-historical-escape',
    name: 'Lush Historical Escape',
    subtitle: 'Sensory period sweep, another era',
    moodDescription:
      'Richly textured period storytelling steeped in authentic historical atmosphere—architecture, music, letters, and landscape—sweeping you completely into another time and place.',
    sliders: {
      emotionalTone: 3,
      pacing: 3,
      storyFocus: 3,
      settingEra: 5,
    },
    exclusions: 'no modern slang anachronisms, no rushed pacing',
  },
];
