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
