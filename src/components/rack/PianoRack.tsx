/**
 * Rack MINI-PIANO ARRANGER: tastiera compatta + controlli (ottava, timbro,
 * modalita keys/chord/arp, sustain, volume) e pulsante per espandere a
 * schermo intero.
 */
import { useConsole } from '@/context/ConsoleContext';
import { usePiano } from '@/context/PianoContext';
import { PianoKeyboard } from '@/components/rack/PianoKeyboard';
import type { PianoTimbre } from '@/engine/PianoSynth';
import type { ChordType, PianoMode } from '@/context/PianoContext';

const TIMBRES: Array<{ id: PianoTimbre; label: string }> = [
  { id: 'grand', label: 'Grand' },
  { id: 'electric', label: 'EP' },
  { id: 'bright', label: 'Bright' },
];

const MODES: Array<{ id: PianoMode; label: string }> = [
  { id: 'keys', label: 'KEYS' },
  { id: 'chord', label: 'CHORD' },
  { id: 'arp', label: 'ARP' },
];

export function PianoRack() {
  const { setView } = useConsole();
  const {
    octave,
    setOctave,
    timbre,
    setTimbre,
    volume,
    setVolume,
    sustain,
    setSustain,
    mode,
    setMode,
    chordType,
    setChordType,
  } = usePiano();

  return (
    <div className="flex h-full flex-col gap-2">
      {/* Header */}
      <div className="flex items-center justify-between">
        <span className="label-micro">PIANO / ARRANGER</span>
        <button
          type="button"
          onClick={() => setView('piano')}
          className="flex items-center gap-1 rounded-md bg-white/5 px-2 py-1 text-[9px] font-bold tracking-wider text-white/60 transition hover:bg-white/10 hover:text-white"
          title="Espandi a schermo intero"
        >
          <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round">
            <path d="M15 3h6v6M9 21H3v-6M21 3l-7 7M3 21l7-7" />
          </svg>
          FULLSCREEN
        </button>
      </div>

      {/* Controlli */}
      <div className="flex flex-wrap items-center gap-1.5">
        {/* Ottava */}
        <div className="flex items-center gap-1 rounded-md bg-white/5 px-1.5 py-1">
          <button type="button" onClick={() => setOctave(Math.max(1, octave - 1))} className="px-1 text-[12px] font-bold text-white/70 hover:text-white">−</button>
          <span className="readout w-6 text-center text-[11px] text-white/85">C{octave}</span>
          <button type="button" onClick={() => setOctave(Math.min(7, octave + 1))} className="px-1 text-[12px] font-bold text-white/70 hover:text-white">+</button>
        </div>

        {/* Timbro */}
        <select
          value={timbre}
          onChange={(event) => setTimbre(event.target.value as PianoTimbre)}
          className="rounded-md bg-white/5 px-1.5 py-1 text-[10px] text-white/80 focus:outline-none"
        >
          {TIMBRES.map((t) => (
            <option key={t.id} value={t.id} className="bg-ink-800">{t.label}</option>
          ))}
        </select>

        {/* Modalita */}
        <div className="flex overflow-hidden rounded-md border border-white/10">
          {MODES.map((m) => (
            <button
              key={m.id}
              type="button"
              onClick={() => setMode(m.id)}
              className={`px-1.5 py-1 text-[9px] font-bold transition ${
                mode === m.id ? 'bg-decka on-accent' : 'bg-white/5 text-white/50 hover:bg-white/10'
              }`}
            >
              {m.label}
            </button>
          ))}
        </div>

        {/* Tipo accordo (solo per chord/arp) */}
        {mode !== 'keys' && (
          <button
            type="button"
            onClick={() => setChordType(chordType === 'major' ? 'minor' : 'major')}
            className="rounded-md bg-white/5 px-2 py-1 text-[9px] font-bold text-white/70 transition hover:bg-white/10"
          >
            {chordType === 'major' ? 'MA' : 'mi'}
          </button>
        )}

        {/* Sustain */}
        <button
          type="button"
          onClick={() => setSustain(!sustain)}
          className={`rounded-md px-2 py-1 text-[9px] font-bold transition ${
            sustain ? 'bg-decka on-accent' : 'bg-white/5 text-white/50 hover:bg-white/10'
          }`}
        >
          SUST
        </button>

        {/* Volume */}
        <input
          type="range"
          min={0}
          max={100}
          value={Math.round(volume * 100)}
          onChange={(event) => setVolume(Number(event.target.value) / 100)}
          className="ml-auto h-1 w-16 cursor-pointer accent-decka"
          aria-label="Volume piano"
        />
      </div>

      {/* Tastiera */}
      <div className="min-h-0 flex-1">
        <PianoKeyboard startOctave={octave} octaves={2} accent="var(--deck-a)" heightClass="h-full" />
      </div>
    </div>
  );
}
