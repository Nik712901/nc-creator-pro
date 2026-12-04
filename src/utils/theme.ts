export type { StemType, ViewMode } from '@/types';

import type { StemType, ViewMode } from '@/types';

export const STEM_TYPES: StemType[] = [
  { id: 'vocals', label: 'Voce', color: 'cyan' },
  { id: 'drums', label: 'Batteria', color: 'purple' },
  { id: 'bass', label: 'Basso', color: 'emerald' },
  { id: 'melody', label: 'Melodia', color: 'rose' },
];

export const VIEW_MODES: { id: ViewMode; label: string; icon: string }[] = [
  { id: 'dj-stems', label: 'DJ & Stems', icon: 'disc' },
  { id: 'studio-sequencer', label: 'Studio & Sequencer', icon: 'layout-grid' },
  { id: 'ai-copilot', label: 'AI Co-Pilot', icon: 'sparkles' },
];

export type SkinId = 'pro' | 'cyber' | 'gold' | 'platinum' | 'acid' | 'stealth' | 'neon-nightclub' | 'acid-rave';

export interface SkinOption {
  id: SkinId;
  label: string;
  tagline: string;
}

export const SKIN_OPTIONS: SkinOption[] = [
  { id: 'pro', label: 'Pro Club 3D', tagline: 'Pioneer Titanium - alluminio spazzolato, dettagli cromati, LED bianchi/ambra/blu' },
  { id: 'cyber', label: 'Cyber Neon 3D', tagline: 'Scocca nera ossidiana con neon ciano/magenta/violetto ad alto contrasto' },
  { id: 'gold', label: 'Gold & Walnut Vintage', tagline: 'Legno noce caldo, ottone, manopole classiche, VU-meter ambrati' },
  { id: 'platinum', label: 'White Platinum Edition', tagline: 'Scocca perla bianca e argento satinato, LED blu ghiaccio' },
  { id: 'acid', label: 'Industrial Acid / Techno', tagline: 'Metallo grezzo rigato, accenti giallo fluo/verde acido, viti a vista' },
  { id: 'stealth', label: 'Stealth Studio', tagline: 'Nero opaco antiriflesso - suonare al buio totale' },
  { id: 'neon-nightclub', label: 'Neon Nightclub LED', tagline: 'Bagliori LED neon ciano/magenta/viola per suonare al buio' },
  { id: 'acid-rave', label: 'Acid Rave Fluo', tagline: 'Verde laser e giallo acido ultra-acceso su nero profondo, stile rave' },
];

export type LayoutId = '2-deck' | '4-deck' | 'video' | 'studio' | 'automix';

export interface LayoutOption {
  id: LayoutId;
  label: string;
  short: string;
  icon: 'disc' | 'layout-grid' | 'video' | 'sliders' | 'wand';
}

export const LAYOUT_OPTIONS: LayoutOption[] = [
  { id: '2-deck', label: '2 DECK', short: '2D', icon: 'disc' },
  { id: '4-deck', label: '4 DECK', short: '4D', icon: 'layout-grid' },
  { id: 'video', label: 'VIDEO', short: 'VID', icon: 'video' },
  { id: 'studio', label: 'STUDIO', short: 'STU', icon: 'sliders' },
  { id: 'automix', label: 'AUTOMIX', short: 'AUTO', icon: 'wand' },
];
