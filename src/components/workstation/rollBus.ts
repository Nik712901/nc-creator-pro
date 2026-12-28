/**
 * Bus leggero fra ACE PIANO ROLL e la barra LED RGB della tastiera:
 * il roll pubblica lo step corrente e le note attive ad ogni cambio di step,
 * la tastiera legge lo snapshot nel proprio loop di animazione senza re-render.
 */

export interface RollSnapshot {
  step: number;
  /** Chiavi "row:step" del piano roll (row 0 = B, row 11 = C). */
  notes: Set<string>;
  /** Timestamp performance.now() dell'ultimo step suonato. */
  at: number;
  playing: boolean;
}

const snapshot: RollSnapshot = {
  step: -1,
  notes: new Set<string>(),
  at: 0,
  playing: false,
};

/** MIDI generato dalle note del roll allo step indicato. */
export function rollMidiAtStep(row: number, step: number): number {
  return 60 + (11 - row);
}

export function publishRoll(step: number, notes: Set<string>, playing: boolean) {
  snapshot.step = step;
  snapshot.notes = notes;
  snapshot.at = performance.now();
  snapshot.playing = playing;
}

export function getRollSnapshot(): Readonly<RollSnapshot> {
  return snapshot;
}
