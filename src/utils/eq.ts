/** Frequenze centrali dell'equalizzatore grafico a 10 bande (log-spaced, decine: 32Hz..16kHz). */
export const EQ10_FREQUENCIES = [32, 64, 128, 256, 512, 1024, 2048, 4096, 8192, 16384] as const;

export const EQ10_MIN = -12;
export const EQ10_MAX = 12;

export interface EQ10Preset {
  id: string;
  label: string;
  gains: number[];
}

/** Preset pronti: valori in dB, 0 = neutro. */
export const EQ10_PRESETS: EQ10Preset[] = [
  { id: 'flat', label: 'Flat', gains: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0] },
  { id: 'trance', label: 'Trance / Festival', gains: [5, 4, 2, 1, -1, -1, 0, 2, 4, 5] },
  { id: 'melodic', label: 'Melodic Techno', gains: [4, 3, 1, -1, -2, -1, 1, 2, 3, 4] },
  { id: 'bass', label: 'Bass Boost', gains: [8, 7, 5, 3, 1, 0, 0, 0, 0, 0] },
  { id: 'club', label: 'Club Punch', gains: [5, 4, 2, 0, -1, -2, -1, 1, 3, 4] },
  { id: 'vocal', label: 'Vocal', gains: [-2, -1, 0, 1, 3, 4, 4, 3, 1, 0] },
  { id: 'dance', label: 'Dance', gains: [4, 3, 2, 2, 1, 0, 1, 2, 3, 3] },
  { id: 'pop', label: 'Pop', gains: [2, 1, 0, 1, 2, 3, 3, 2, 1, 0] },
  { id: 'rock', label: 'Rock', gains: [3, 2, 1, 0, -1, -1, 0, 2, 3, 4] },
  { id: 'classical', label: 'Classical', gains: [2, 1, 0, 0, 0, 0, 0, 1, 2, 3] },
];

export const NEUTRAL_EQ10: number[] = EQ10_FREQUENCIES.map(() => 0);
