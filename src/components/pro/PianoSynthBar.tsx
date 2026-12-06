import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useLicense } from '@/licensing/LicenseContext';
import { FeatureLock } from '@/components/licensing/ProFeatureGate';
import { cn } from '@/utils/cn';

type InstrumentId =
  | 'PIANO'
  | 'SUPERSAW'
  | 'LEAD'
  | 'STRINGS'
  | 'ORGAN'
  | 'BASS'
  | 'BRASS'
  | 'BELLS'
  | 'CHOIR'
  | 'ACID';

const INSTRUMENTS: { id: InstrumentId; label: string; short?: string }[] = [
  { id: 'PIANO', label: 'PIANO' },
  { id: 'SUPERSAW', label: 'SUPERSAW', short: 'SUPER' },
  { id: 'LEAD', label: 'LEAD' },
  { id: 'STRINGS', label: 'STRINGS', short: 'STRNG' },
  { id: 'ORGAN', label: 'ORGAN' },
  { id: 'BASS', label: 'BASS' },
  { id: 'BRASS', label: 'BRASS' },
  { id: 'BELLS', label: 'BELLS' },
  { id: 'CHOIR', label: 'CHOIR' },
  { id: 'ACID', label: 'ACID' },
];

const NOTE_NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
const WHITE_SEQ = [0, 2, 4, 5, 7, 9, 11];
const BLACK_OFFSETS = [1, 3, 6, 8, 10];

function midiToFreq(midi: number) {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

function isTypingTarget(target: EventTarget | null) {
  const el = target as HTMLElement | null;
  if (!el) return false;
  const tag = el.tagName?.toLowerCase();
  return tag === 'input' || tag === 'textarea' || tag === 'select' || el.isContentEditable;
}

interface PianoSynthBarProps {
  className?: string;
}

export default function PianoSynthBar({ className }: PianoSynthBarProps) {
  const { hasFeature } = useLicense();
  const audioCtxRef = useRef<AudioContext | null>(null);
  const masterRef = useRef<GainNode | null>(null);
  const filterRef = useRef<BiquadFilterNode | null>(null);
  const reverbGainRef = useRef<GainNode | null>(null);
  const activeVoicesRef = useRef<Map<number, { osc: OscillatorNode[]; gain: GainNode; stopAt: number }>>(new Map());

  const [instrument, setInstrument] = useState<InstrumentId>('PIANO');
  const [octaveShift, setOctaveShift] = useState(0);
  const [cutoff, setCutoff] = useState(3200);
  const [resonance, setResonance] = useState(2);
  const [reverb, setReverb] = useState(20);
  const [chorus, setChorus] = useState(15);
  const [arpOn, setArpOn] = useState(false);
  const [sustain, setSustain] = useState(false);
  const [activeKeys, setActiveKeys] = useState<Set<number>>(new Set());

  const arpIntervalRef = useRef<number | null>(null);
  const arpNotesRef = useRef<number[]>([]);
  const arpIndexRef = useRef(0);
  const sustainHeldRef = useRef<Set<number>>(new Set());
  const sustainRef = useRef(sustain);
  sustainRef.current = sustain;

  const ensureAudio = useCallback(() => {
    if (!audioCtxRef.current) {
      const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      const ctx = new Ctx();
      audioCtxRef.current = ctx;
      const master = ctx.createGain();
      master.gain.value = 0.32;
      masterRef.current = master;

      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = cutoff;
      filter.Q.value = resonance;
      filterRef.current = filter;

      const convolver = ctx.createConvolver();
      const len = ctx.sampleRate * 2;
      const impulse = ctx.createBuffer(2, len, ctx.sampleRate);
      for (let ch = 0; ch < 2; ch++) {
        const data = impulse.getChannelData(ch);
        for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2.4);
      }
      convolver.buffer = impulse;
      const rvGain = ctx.createGain();
      rvGain.gain.value = reverb / 100;
      reverbGainRef.current = rvGain;

      filter.connect(master);
      master.connect(ctx.destination);
      filter.connect(convolver);
      convolver.connect(rvGain);
      rvGain.connect(ctx.destination);
    }
    if (audioCtxRef.current.state === 'suspended') void audioCtxRef.current.resume();
    return audioCtxRef.current;
  }, [chorus, cutoff, resonance, reverb]);

  useEffect(() => {
    if (filterRef.current) {
      filterRef.current.frequency.value = cutoff;
      filterRef.current.Q.value = resonance;
    }
  }, [cutoff, resonance]);

  useEffect(() => {
    if (reverbGainRef.current) reverbGainRef.current.gain.value = reverb / 100;
  }, [reverb]);

  const stopVoice = useCallback((midi: number, immediate = false) => {
    const voice = activeVoicesRef.current.get(midi);
    const ctx = audioCtxRef.current;
    if (!voice || !ctx) return;
    const now = ctx.currentTime;
    const rel = immediate ? 0.03 : sustainRef.current ? 1.2 : 0.25;
    voice.gain.gain.cancelScheduledValues(now);
    voice.gain.gain.setValueAtTime(Math.max(0.0001, voice.gain.gain.value), now);
    voice.gain.gain.linearRampToValueAtTime(0.0001, now + rel);
    voice.osc.forEach((o) => {
      try { o.stop(now + rel + 0.05); } catch { /* already stopped */ }
    });
    activeVoicesRef.current.delete(midi);
  }, []);

  const playNote = useCallback((midiNote: number) => {
    const ctx = ensureAudio();
    if (!ctx || !filterRef.current) return;
    stopVoice(midiNote, true);

    const now = ctx.currentTime;
    const freq = midiToFreq(midiNote);
    const gain = ctx.createGain();
    gain.connect(filterRef.current);

    let wave: OscillatorType = 'sine';
    let attack = 0.01; let decay = 0.2; let sustainLevel = 0.6; let release = 0.3; let gainPeak = 0.65;
    let detune = 0;
    switch (instrument) {
      case 'PIANO': wave = 'triangle'; attack = 0.004; decay = 0.35; sustainLevel = 0.35; release = 0.45; break;
      case 'SUPERSAW': wave = 'sawtooth'; attack = 0.02; decay = 0.12; sustainLevel = 0.75; release = 0.25; detune = 6; break;
      case 'LEAD': wave = 'sawtooth'; attack = 0.01; decay = 0.15; sustainLevel = 0.7; release = 0.18; break;
      case 'STRINGS': wave = 'sawtooth'; attack = 0.18; decay = 0.25; sustainLevel = 0.85; release = 0.7; detune = 4; break;
      case 'ORGAN': wave = 'square'; attack = 0.01; decay = 0.04; sustainLevel = 0.85; release = 0.12; gainPeak = 0.45; break;
      case 'BASS': wave = 'square'; attack = 0.005; decay = 0.12; sustainLevel = 0.65; release = 0.12; gainPeak = 0.75; break;
      case 'BRASS': wave = 'sawtooth'; attack = 0.06; decay = 0.12; sustainLevel = 0.78; release = 0.22; break;
      case 'BELLS': wave = 'sine'; attack = 0.001; decay = 0.9; sustainLevel = 0.08; release = 1.2; gainPeak = 0.7; break;
      case 'CHOIR': wave = 'triangle'; attack = 0.28; decay = 0.3; sustainLevel = 0.8; release = 0.8; detune = 5; break;
      case 'ACID': wave = 'sawtooth'; attack = 0.004; decay = 0.22; sustainLevel = 0.15; release = 0.12; gainPeak = 0.7; break;
    }

    const oscs: OscillatorNode[] = [];
    const makeOsc = (dt: number, gMul: number) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = wave;
      osc.frequency.setValueAtTime(freq, now);
      osc.detune.setValueAtTime(dt, now);
      g.gain.value = gMul;
      osc.connect(g);
      g.connect(gain);
      osc.start(now);
      oscs.push(osc);
    };
    makeOsc(0, 1);
    if (detune > 0 || chorus > 0) {
      const d = detune + (chorus / 100) * 8;
      makeOsc(d, 0.45);
      makeOsc(-d, 0.45);
    }

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(gainPeak, now + attack);
    gain.gain.linearRampToValueAtTime(Math.max(0.0001, sustainLevel * gainPeak), now + attack + decay);

    const hold = sustainRef.current ? 2.5 : 0.45;
    const stopAt = now + attack + decay + hold;
    gain.gain.setValueAtTime(Math.max(0.0001, sustainLevel * gainPeak), stopAt);
    gain.gain.linearRampToValueAtTime(0.0001, stopAt + release);
    oscs.forEach((o) => { try { o.stop(stopAt + release + 0.05); } catch { /* noop */ } });
    activeVoicesRef.current.set(midiNote, { osc: oscs, gain, stopAt: stopAt + release });
  }, [chorus, ensureAudio, instrument, stopVoice]);

  const noteOn = useCallback((midi: number) => {
    setActiveKeys((prev) => { const n = new Set(prev); n.add(midi); return n; });
    if (arpOn) {
      if (!arpNotesRef.current.includes(midi)) arpNotesRef.current = [...arpNotesRef.current, midi].sort((a, b) => a - b);
    } else {
      playNote(midi);
    }
  }, [arpOn, playNote]);

  const noteOff = useCallback((midi: number) => {
    setActiveKeys((prev) => { const n = new Set(prev); n.delete(midi); return n; });
    if (arpOn) {
      arpNotesRef.current = arpNotesRef.current.filter((n) => n !== midi);
      return;
    }
    if (sustainRef.current) {
      sustainHeldRef.current.add(midi);
      return;
    }
    stopVoice(midi);
  }, [arpOn, stopVoice]);

  useEffect(() => {
    if (!sustain) {
      sustainHeldRef.current.forEach((midi) => stopVoice(midi));
      sustainHeldRef.current.clear();
    }
  }, [sustain, stopVoice]);

  useEffect(() => {
    if (arpOn) {
      arpIntervalRef.current = window.setInterval(() => {
        const notes = arpNotesRef.current;
        if (notes.length > 0) {
          const n = notes[arpIndexRef.current % notes.length];
          playNote(n);
          arpIndexRef.current += 1;
        }
      }, 180);
    } else {
      if (arpIntervalRef.current) window.clearInterval(arpIntervalRef.current);
      arpIntervalRef.current = null;
      arpIndexRef.current = 0;
      arpNotesRef.current = [];
    }
    return () => { if (arpIntervalRef.current) window.clearInterval(arpIntervalRef.current); };
  }, [arpOn, playNote]);

  const baseMidi = 60 + octaveShift * 12;
  const whiteKeys = useMemo(() => {
    const keys: { midi: number; whiteIndex: number }[] = [];
    for (let i = 0; i < 14; i++) {
      const octaveOffset = Math.floor(i / 7);
      const noteInOct = WHITE_SEQ[i % 7];
      keys.push({ midi: baseMidi + octaveOffset * 12 + noteInOct, whiteIndex: i });
    }
    return keys;
  }, [baseMidi]);

  const blackKeys = useMemo(() => {
    const keys: { midi: number; leftPct: number }[] = [];
    for (let oct = 0; oct < 2; oct++) {
      for (const off of BLACK_OFFSETS) {
        const midi = baseMidi + oct * 12 + off;
        const whiteBefore = WHITE_SEQ.filter((w) => w < off).length + oct * 7;
        const leftPct = ((whiteBefore) / 14) * 100;
        keys.push({ midi, leftPct });
      }
    }
    return keys;
  }, [baseMidi]);

  // PC keyboard mapping: 2 octaves
  const pcMap = useMemo(() => {
    const map = new Map<string, number>();
    const whiteKeysPc = ['z', 'x', 'c', 'v', 'b', 'n', 'm', 'q', 'w', 'e', 'r', 't', 'y', 'u'];
    const blackKeysPc: Array<[string, number]> = [['s', 1], ['d', 3], ['g', 6], ['h', 8], ['j', 10], ['2', 13], ['3', 15], ['5', 18], ['6', 20], ['7', 22]];
    whiteKeysPc.forEach((k, i) => { const wk = whiteKeys[i]; if (wk) map.set(k, wk.midi); });
    blackKeysPc.forEach(([k, semitone]) => map.set(k, baseMidi + semitone));
    return map;
  }, [baseMidi, whiteKeys]);

  const pressedPcRef = useRef<Set<string>>(new Set());
  useEffect(() => {
    const onDown = (e: KeyboardEvent) => {
      if (isTypingTarget(e.target) || e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
      const key = e.key.toLowerCase();
      const midi = pcMap.get(key);
      if (midi === undefined) return;
      if (pressedPcRef.current.has(key)) return;
      pressedPcRef.current.add(key);
      e.preventDefault();
      noteOn(midi);
    };
    const onUp = (e: KeyboardEvent) => {
      const key = e.key.toLowerCase();
      const midi = pcMap.get(key);
      if (midi === undefined) return;
      if (!pressedPcRef.current.has(key)) return;
      pressedPcRef.current.delete(key);
      e.preventDefault();
      noteOff(midi);
    };
    window.addEventListener('keydown', onDown);
    window.addEventListener('keyup', onUp);
    return () => {
      window.removeEventListener('keydown', onDown);
      window.removeEventListener('keyup', onUp);
    };
  }, [noteOff, noteOn, pcMap]);

  const controlBtn = 'min-h-[17px] px-1 rounded border text-[9px] font-extrabold uppercase tracking-wide transition-all active:scale-95';

  if (!hasFeature('piano.synth')) {
    return (
      <FeatureLock
        feature="piano.synth"
        title="Pianoforte / Synth 2 Ottave · PRO"
        description="Tastiera reale a 2 ottave, 10 strumenti, arpeggiatore e MIDI: inclusa nei piani TRIAL e PRO."
        compact
        className={cn('h-[62px] w-full shrink-0', className)}
      />
    );
  }

  return (
    <div
      className={cn(
        'piano-synth-bar relative z-10 w-full h-[62px] shrink-0 rounded-xl border border-cyan-400/25 bg-gradient-to-r from-black/75 via-slate-950/70 to-black/75 px-2 py-0.5 flex items-stretch gap-1.5 overflow-hidden',
        className,
      )}
    >
      {/* ZONA 1 - SINISTRA: Strumenti (griglia 5x2, 10 strumenti). */}
      <div className="w-[26%] shrink-0 flex flex-col justify-center gap-0.5 min-w-0">
        <div className="text-[10px] font-extrabold uppercase tracking-widest text-cyan-200/90 leading-none px-0.5">STRUMENTI</div>
        <div className="grid grid-cols-5 gap-0.5">
          {INSTRUMENTS.map((ins) => {
            const active = instrument === ins.id;
            return (
              <button
                key={ins.id}
                type="button"
                onClick={() => setInstrument(ins.id)}
                className={cn(
                  'min-h-[17px] rounded border text-[9px] font-extrabold uppercase tracking-tight leading-none transition-all active:scale-95 truncate px-0.5',
                  active
                    ? 'bg-cyan-400 text-black border-cyan-200 shadow-[0_0_10px_rgba(34,211,238,0.55)]'
                    : 'bg-white/5 text-white/85 border-white/20 hover:bg-white/15 hover:text-white',
                )}
                aria-pressed={active}
                title={ins.label}
              >
                {ins.short ?? ins.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* ZONA 2 - CENTRO: Tastiera 2 ottave, tasti bianchi e neri reali. */}
      <div className="flex-1 min-w-0 flex flex-col justify-center">
        <div className="piano-keyboard-frame relative h-[44px] rounded-md border border-white/20 bg-black/40 overflow-hidden select-none">
          <div className="absolute inset-0 flex">
            {whiteKeys.map((k) => {
              const active = activeKeys.has(k.midi);
              return (
                <button
                  key={k.midi}
                  type="button"
                  onPointerDown={(e) => { if (e.pointerType === 'touch') return; e.preventDefault(); noteOn(k.midi); }}
                  onPointerUp={(e) => { if (e.pointerType === 'touch') return; e.preventDefault(); noteOff(k.midi); }}
                  onPointerCancel={() => noteOff(k.midi)}
                  onPointerLeave={(e) => { if (e.pointerType === 'touch') return; if (e.buttons === 1) noteOff(k.midi); }}
                  onTouchStart={(e) => { e.preventDefault(); noteOn(k.midi); }}
                  onTouchEnd={(e) => { e.preventDefault(); noteOff(k.midi); }}
                  onTouchCancel={() => noteOff(k.midi)}
                  className={cn(
                    'flex-1 h-full w-full border-x border-b border-gray-400/80 rounded-b-[3px] relative transition-colors bg-white',
                    active ? 'bg-cyan-200 shadow-[inset_0_0_12px_rgba(34,211,238,0.9)]' : 'bg-white hover:bg-gray-200',
                  )}
                  aria-label={NOTE_NAMES[k.midi % 12] + Math.floor(k.midi / 12 - 1)}
                >
                  <span className="absolute bottom-0.5 left-1/2 -translate-x-1/2 text-[9px] font-extrabold text-gray-700 pointer-events-none">
                    {NOTE_NAMES[k.midi % 12]}
                  </span>
                </button>
              );
            })}
          </div>
          {blackKeys.map((k) => {
            const active = activeKeys.has(k.midi);
            return (
              <button
                key={k.midi}
                type="button"
                onPointerDown={(e) => { if (e.pointerType === 'touch') return; e.preventDefault(); e.stopPropagation(); noteOn(k.midi); }}
                onPointerUp={(e) => { if (e.pointerType === 'touch') return; e.preventDefault(); e.stopPropagation(); noteOff(k.midi); }}
                onPointerCancel={() => noteOff(k.midi)}
                onPointerLeave={(e) => { if (e.pointerType === 'touch') return; if (e.buttons === 1) noteOff(k.midi); }}
                onTouchStart={(e) => { e.preventDefault(); e.stopPropagation(); noteOn(k.midi); }}
                onTouchEnd={(e) => { e.preventDefault(); e.stopPropagation(); noteOff(k.midi); }}
                onTouchCancel={() => noteOff(k.midi)}
                className={cn(
                  'absolute top-0 z-20 h-[60%] w-[calc(100%/14*0.6)] -translate-x-1/2 rounded-b-[3px] border border-black/80 shadow-[0_2px_4px_rgba(0,0,0,0.7)] transition-colors',
                  active ? 'bg-cyan-400 shadow-[0_0_10px_rgba(34,211,238,0.95)]' : 'bg-zinc-950 hover:bg-zinc-800',
                )}
                style={{ left: `${k.leftPct}%` }}
                aria-label={NOTE_NAMES[k.midi % 12] + Math.floor(k.midi / 12 - 1)}
              />
            );
          })}
        </div>
      </div>

      {/* ZONA 3 - DESTRA: Controlli suono (4×2 celle compatte, nessuna sovrapposizione). */}
      <div className="w-[28%] shrink-0 flex flex-col justify-center gap-0.5 min-w-0">
        <div className="text-[10px] font-extrabold uppercase tracking-widest text-fuchsia-200/90 leading-none px-0.5 truncate">SUONO &amp; FX</div>
        <div className="grid grid-cols-4 grid-rows-2 gap-0.5 min-w-0">
          <button type="button" onClick={() => setOctaveShift((v) => Math.max(-2, v - 1))} className={cn(controlBtn, 'bg-white/10 border-white/25 text-white truncate')}>OCT −</button>
          <button type="button" onClick={() => setOctaveShift((v) => Math.min(2, v + 1))} className={cn(controlBtn, 'bg-white/10 border-white/25 text-white truncate')}>OCT +</button>
          <label className="flex min-w-0 items-center gap-0.5 px-0.5">
            <span className="shrink-0 text-[8px] font-extrabold leading-none tracking-tight text-white/85">CUTOFF</span>
            <input type="range" min={200} max={8000} value={cutoff} onChange={(e) => setCutoff(Number(e.target.value))} className="h-1 min-w-0 flex-1 accent-cyan-400" />
          </label>
          <label className="flex min-w-0 items-center gap-0.5 px-0.5">
            <span className="shrink-0 text-[8px] font-extrabold leading-none tracking-tight text-white/85">RESO</span>
            <input type="range" min={0.1} max={20} step={0.1} value={resonance} onChange={(e) => setResonance(Number(e.target.value))} className="h-1 min-w-0 flex-1 accent-cyan-400" />
          </label>
          <label className="flex min-w-0 items-center gap-0.5 px-0.5">
            <span className="shrink-0 text-[8px] font-extrabold leading-none tracking-tight text-white/85">REVERB</span>
            <input type="range" min={0} max={100} value={reverb} onChange={(e) => setReverb(Number(e.target.value))} className="h-1 min-w-0 flex-1 accent-fuchsia-400" />
          </label>
          <label className="flex min-w-0 items-center gap-0.5 px-0.5">
            <span className="shrink-0 text-[8px] font-extrabold leading-none tracking-tight text-white/85">CHORUS</span>
            <input type="range" min={0} max={100} value={chorus} onChange={(e) => setChorus(Number(e.target.value))} className="h-1 min-w-0 flex-1 accent-fuchsia-400" />
          </label>
          <button
            type="button"
            onClick={() => setArpOn((v) => !v)}
            className={cn(controlBtn, 'truncate', arpOn ? 'bg-fuchsia-500/35 border-fuchsia-300 text-fuchsia-100 shadow-[0_0_10px_rgba(217,70,239,0.45)]' : 'bg-white/10 border-white/25 text-white')}
            aria-pressed={arpOn}
          >
            ARP
          </button>
          <button
            type="button"
            onClick={() => setSustain((v) => !v)}
            className={cn(controlBtn, 'truncate', sustain ? 'bg-amber-400/35 border-amber-300 text-amber-100 shadow-[0_0_10px_rgba(251,191,36,0.45)]' : 'bg-white/10 border-white/25 text-white')}
            aria-pressed={sustain}
          >
            SUSTAIN
          </button>
        </div>
      </div>
    </div>
  );
}