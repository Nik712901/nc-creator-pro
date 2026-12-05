import type { SkinId } from '@/utils/theme';

export type PlanId = 'TRIAL' | 'BASIC' | 'PRO';
export type PaidPlanId = 'BASIC' | 'PRO';
export type LicenseStatus =
  | 'loading'
  | 'trial'
  | 'basic'
  | 'pro'
  | 'expired'
  | 'tampered'
  | 'unlicensed';

export type Feature =
  | 'layout.2deck'
  | 'layout.4deck'
  | 'layout.video'
  | 'layout.studio'
  | 'layout.automix'
  | 'console.waveforms'
  | 'console.magicCue'
  | 'console.mixer'
  | 'console.automix'
  | 'console.library'
  | 'console.rec'
  | 'piano.synth'
  | 'stems.eq10'
  | 'vocals.oneTouch'
  | 'fx.clubTrance20'
  | 'hardware.wireless'
  | 'themes.neon'
  | `theme.${SkinId}`;

export interface PlanDefinition {
  id: PlanId;
  label: string;
  tagline: string;
  color: string;
  features: Feature[] | 'all';
}

const BASIC_FEATURES: Feature[] = [
  'layout.2deck',
  'layout.automix',
  'console.waveforms',
  'console.magicCue',
  'console.mixer',
  'console.automix',
  'console.library',
  'console.rec',
  'theme.pro',
  'theme.platinum',
];

const PRO_FEATURES: Feature[] = [
  'layout.2deck',
  'layout.4deck',
  'layout.video',
  'layout.studio',
  'layout.automix',
  'console.waveforms',
  'console.magicCue',
  'console.mixer',
  'console.automix',
  'console.library',
  'console.rec',
  'piano.synth',
  'stems.eq10',
  'vocals.oneTouch',
  'fx.clubTrance20',
  'hardware.wireless',
  'themes.neon',
  'theme.pro',
  'theme.platinum',
  'theme.cyber',
  'theme.gold',
  'theme.acid',
  'theme.stealth',
  'theme.neon-nightclub',
  'theme.acid-rave',
];

export const PLAN_DEFINITIONS: Record<PlanId, PlanDefinition> = {
  TRIAL: {
    id: 'TRIAL',
    label: 'TRIAL 7 GIORNI',
    tagline: 'Tutte le funzioni PRO per 7 giorni',
    color: '#f59e0b',
    features: 'all',
  },
  BASIC: {
    id: 'BASIC',
    label: 'BASIC',
    tagline: 'Consolle 2 Deck: onde, mixer, magic cue, AI auto-mix, libreria, REC',
    color: '#38bdf8',
    features: BASIC_FEATURES,
  },
  PRO: {
    id: 'PRO',
    label: 'PRO',
    tagline: '4 Deck, video/karaoke, stems & EQ-10, vocali, synth, 20 FX, MIDI',
    color: '#bc13fe',
    features: PRO_FEATURES,
  },
};

export const FEATURE_LABELS: Record<string, string> = {
  'layout.4deck': 'Consolle 4 Deck',
  'layout.video': 'Doppio Schermo Video / Karaoke HD & HDMI',
  'layout.studio': 'Studio & Sequencer',
  'layout.automix': 'AI Auto-Mix avanzato',
  'piano.synth': 'Pianoforte / Synth 2 Ottave',
  'stems.eq10': 'Stems & EQ-10',
  'vocals.oneTouch': 'Vocali 1-Touch',
  'fx.clubTrance20': '20 Effetti Club & Trance',
  'hardware.wireless': 'Wi-Fi / Bluetooth / MIDI',
  'themes.neon': 'Temi Neon Nightclub LED e Acid Rave Fluo',
};

export function themeFeature(skin: SkinId): Feature {
  return `theme.${skin}`;
}

export function planHasFeature(plan: PlanId, feature: Feature): boolean {
  const definition = PLAN_DEFINITIONS[plan];
  if (definition.features === 'all') return true;
  return definition.features.includes(feature);
}

export function statusToPlan(status: LicenseStatus): PlanId {
  if (status === 'pro') return 'PRO';
  if (status === 'basic') return 'BASIC';
  return 'TRIAL';
}
