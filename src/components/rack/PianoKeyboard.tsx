/**
 * Tastiera piano riutilizzabile: tasti bianchi/neri con gestione pointer a
 * livello contenitore per supportare mouse, multi-touch e GLISSANDO (trascina
 * il dito/mouse lungo la tastiera: le note cambiano al volo con elementFromPoint).
 * Evidenzia le note attive e supporta la mappatura da tastiera computer.
 */
import { useCallback, useEffect, useMemo, useRef, type PointerEvent as ReactPointerEvent } from 'react';
import { usePiano } from '@/context/PianoContext';

export interface PianoKeyboardProps {
  /** Ottava iniziale (C della ottava). */
  startOctave: number;
  /** Numero di ottave visualizzate. */
  octaves: number;
  accent?: string;
  /** Classe per l'altezza (es. h-32). */
  heightClass?: string;
  /** Abilita la mappatura da tastiera computer. */
  enableComputerKeyboard?: boolean;
  /** Mostra i nomi delle note sui tasti bianchi. */
  showLabels?: boolean;
}

const BLACK_SEMITONES = [1, 3, 6, 8, 10];
const NOTE_NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];

/**
 * Mappatura tastiera computer classica (semitoni dalla C dell'ottava base):
 * riga inferiore z..m = ottava corrente, riga superiore q..u = ottava +1.
 */
export const KEY_MAP: Record<string, number> = {
  z: 0, s: 1, x: 2, d: 3, c: 4, v: 5, g: 6, b: 7, h: 8, n: 9, j: 10, m: 11,
  q: 12, '2': 13, w: 14, '3': 15, e: 16, r: 17, 5: 18, t: 19, '6': 20, y: 21, 7: 22, u: 23,
};

interface KeyLayout {
  midi: number;
  black: boolean;
  left: number;
  width: number;
  label: string;
}

export function PianoKeyboard({
  startOctave,
  octaves,
  accent = 'var(--deck-a)',
  heightClass = 'h-32',
  enableComputerKeyboard = false,
  showLabels = false,
}: PianoKeyboardProps) {
  const { noteOn, noteOff, activeNotes, octave } = usePiano();
  const containerRef = useRef<HTMLDivElement>(null);
  /** pointerId → midi attualmente suonato (null se il pointer è fuori tasti). */
  const pointersRef = useRef<Map<number, number | null>>(new Map());
  const activePointersRef = useRef<Set<number>>(new Set());
  const effectiveOctave = octave;

  const startMidi = (startOctave + 1) * 12;
  const endMidi = startMidi + octaves * 12;

  const keys = useMemo<KeyLayout[]>(() => {
    const whites: number[] = [];
    const blacks: number[] = [];
    for (let midi = startMidi; midi < endMidi; midi += 1) {
      const semitone = midi % 12;
      if (BLACK_SEMITONES.includes(semitone)) blacks.push(midi);
      else whites.push(midi);
    }
    const whiteWidth = 100 / whites.length;
    const blackWidth = whiteWidth * 0.62;

    const layout: KeyLayout[] = [];
    for (const midi of whites) {
      layout.push({
        midi,
        black: false,
        left: 0,
        width: whiteWidth,
        label: `${NOTE_NAMES[midi % 12]}${Math.floor(midi / 12) - 1}`,
      });
    }
    for (const midi of blacks) {
      const whitesBefore = whites.filter((w) => w < midi).length;
      const center = whitesBefore * whiteWidth;
      layout.push({
        midi,
        black: true,
        left: center - blackWidth / 2,
        width: blackWidth,
        label: '',
      });
    }
    return layout;
  }, [startMidi, endMidi]);

  /** MIDI sotto il punto (x,y) tramite elementFromPoint (glissando). */
  const midiAtPoint = useCallback((clientX: number, clientY: number): number | null => {
    const el = document.elementFromPoint(clientX, clientY);
    if (!el) return null;
    const keyEl = el.closest('[data-midi]') as HTMLElement | null;
    if (!keyEl || !containerRef.current?.contains(keyEl)) return null;
    const midi = Number(keyEl.dataset.midi);
    return Number.isFinite(midi) ? midi : null;
  }, []);

  const updatePointer = useCallback(
    (pointerId: number, nextMidi: number | null) => {
      const previous = pointersRef.current.get(pointerId) ?? null;
      if (previous === nextMidi) return;
      if (previous !== null) noteOff(previous);
      if (nextMidi !== null) noteOn(nextMidi);
      pointersRef.current.set(pointerId, nextMidi);
    },
    [noteOn, noteOff],
  );

  const releasePointer = useCallback(
    (pointerId: number) => {
      if (!activePointersRef.current.has(pointerId)) return;
      activePointersRef.current.delete(pointerId);
      const previous = pointersRef.current.get(pointerId) ?? null;
      pointersRef.current.delete(pointerId);
      if (previous !== null) noteOff(previous);
    },
    [noteOff],
  );

  const onPointerDown = useCallback(
    (event: ReactPointerEvent<HTMLDivElement>) => {
      if (event.pointerType === 'mouse' && event.button !== 0) return;
      event.preventDefault();
      const midi = midiAtPoint(event.clientX, event.clientY);
      if (midi === null) return;
      try {
        containerRef.current?.setPointerCapture(event.pointerId);
      } catch {
        // capture non supportata
      }
      activePointersRef.current.add(event.pointerId);
      pointersRef.current.set(event.pointerId, null);
      updatePointer(event.pointerId, midi);
    },
    [midiAtPoint, updatePointer],
  );

  const onPointerMove = useCallback(
    (event: ReactPointerEvent<HTMLDivElement>) => {
      if (!activePointersRef.current.has(event.pointerId)) return;
      event.preventDefault();
      const midi = midiAtPoint(event.clientX, event.clientY);
      updatePointer(event.pointerId, midi);
    },
    [midiAtPoint, updatePointer],
  );

  const onPointerUp = useCallback(
    (event: ReactPointerEvent<HTMLDivElement>) => {
      releasePointer(event.pointerId);
      try {
        containerRef.current?.releasePointerCapture(event.pointerId);
      } catch {
        // gia rilasciata
      }
    },
    [releasePointer],
  );

  // Rilascia tutte le note se la tastiera viene smontata o cambia intervallo.
  useEffect(() => {
    return () => {
      for (const pointerId of Array.from(activePointersRef.current)) releasePointer(pointerId);
    };
  }, [startMidi, endMidi, releasePointer]);

  // Mappatura tastiera computer (ottava del selettore principale).
  useEffect(() => {
    if (!enableComputerKeyboard) return;
    const baseMidi = (effectiveOctave + 1) * 12;
    const heldByKeyboard = new Set<number>();

    const downHandler = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      if (target && ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName)) return;
      if (event.repeat || event.metaKey || event.ctrlKey || event.altKey) return;
      const key = event.key.length === 1 ? event.key.toLowerCase() : event.key;
      const semitone = KEY_MAP[key];
      if (semitone === undefined) return;
      event.preventDefault();
      const midi = baseMidi + semitone;
      if (heldByKeyboard.has(midi)) return;
      heldByKeyboard.add(midi);
      noteOn(midi);
    };

    const upHandler = (event: KeyboardEvent) => {
      const key = event.key.length === 1 ? event.key.toLowerCase() : event.key;
      const semitone = KEY_MAP[key];
      if (semitone === undefined) return;
      const midi = baseMidi + semitone;
      if (!heldByKeyboard.has(midi)) return;
      heldByKeyboard.delete(midi);
      noteOff(midi);
    };

    const blurHandler = () => {
      for (const midi of Array.from(heldByKeyboard)) {
        heldByKeyboard.delete(midi);
        noteOff(midi);
      }
    };

    window.addEventListener('keydown', downHandler);
    window.addEventListener('keyup', upHandler);
    window.addEventListener('blur', blurHandler);
    return () => {
      window.removeEventListener('keydown', downHandler);
      window.removeEventListener('keyup', upHandler);
      window.removeEventListener('blur', blurHandler);
      blurHandler();
    };
  }, [enableComputerKeyboard, effectiveOctave, noteOn, noteOff]);

  // Tasti attivi per feedback visivo (pressione).
  const pressedKeysRef = useRef<Set<number>>(new Set());

  const setKeyPressed = useCallback((midi: number, pressed: boolean) => {
    if (pressed) pressedKeysRef.current.add(midi);
    else pressedKeysRef.current.delete(midi);
  }, []);

  return (
    <div
      ref={containerRef}
      role="group"
      aria-label="Tastiera piano fisica 3D — trascina per glissando"
      className={`hw-keyboard ${heightClass}`}
      style={{ touchAction: 'none' }}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerUp}
      onLostPointerCapture={onPointerUp}
      onContextMenu={(event) => event.preventDefault()}
    >
      {/* Tasti bianchi (avorio lucido, 3D) */}
      <div className="flex h-full w-full">
        {keys
          .filter((key) => !key.black)
          .map((key) => {
            const active = activeNotes.has(key.midi);
            const pressed = pressedKeysRef.current.has(key.midi);
            return (
              <div
                key={key.midi}
                data-midi={key.midi}
                className={`hw-white-key ${active ? 'active' : ''} ${pressed ? 'pressed' : ''}`}
                aria-label={`Nota ${key.label}`}
              >
                {showLabels && (
                  <span className="pointer-events-none absolute bottom-1 left-1/2 -translate-x-1/2 text-[8px] font-semibold text-black/50">
                    {key.label}
                  </span>
                )}
              </div>
            );
          })}
      </div>

      {/* Tasti neri (ebano smussato, 3D, senza testo sovrapposto) */}
      {keys
        .filter((key) => key.black)
        .map((key) => {
          const active = activeNotes.has(key.midi);
          const pressed = pressedKeysRef.current.has(key.midi);
          return (
            <div
              key={key.midi}
              data-midi={key.midi}
              className={`hw-black-key ${active ? 'active' : ''} ${pressed ? 'pressed' : ''}`}
              style={{
                left: `${key.left}%`,
                width: `${key.width}%`,
              }}
              aria-label={`Nota ${NOTE_NAMES[key.midi % 12]}${Math.floor(key.midi / 12) - 1}`}
            />
          );
        })}
    </div>
  );
}
