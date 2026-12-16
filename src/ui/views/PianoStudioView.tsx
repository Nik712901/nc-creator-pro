import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  AudioWaveform,
  ChevronDown,
  ChevronUp,
  Circle,
  Keyboard,
  Maximize,
  Mic,
  MicOff,
  Minimize,
  Play,
  Square,
  Sparkles,
  StepForward,
  X,
} from 'lucide-react';
import { SYNTH_PRESETS, PianoEngine, type PianoFxName } from '@/ui/audio/pianoEngine';
import { closeDetachedModuleWindow } from '@/utils/detachedWindows';
import { toggleAppFullscreen } from '@/utils/fullscreen';

const NOTE_NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
const WHITE_PCS = new Set([0, 2, 4, 5, 7, 9, 11]);
const BLACK_PCS = new Set([1, 3, 6, 8, 10]);
const KEY_BOARD_MAP: Record<string, number> = {
  a: 0,
  w: 1,
  s: 2,
  e: 3,
  d: 4,
  f: 5,
  t: 6,
  g: 7,
  y: 8,
  h: 9,
  u: 10,
  j: 11,
  k: 12,
  o: 13,
  l: 14,
  p: 15,
  ';': 16,
  "'": 17,
};
const SEQ_OFFSETS = [0, 3, 5, 7, 10, 12, 15];

function noteName(midi: number): string {
  return `${NOTE_NAMES[((midi % 12) + 12) % 12]}${Math.floor(midi / 12) - 1}`;
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

const EMPTY_STEPS: Array<{ on: boolean; offsetIndex: number }> = Array.from({ length: 16 }, () => ({
  on: false,
  offsetIndex: 0,
}));

interface PianoStudioViewProps {
  embedded?: boolean;
  onBack?: () => void;
}

export default function PianoStudioView({ embedded = false, onBack }: PianoStudioViewProps) {
  const engine = useMemo(() => new PianoEngine(), []);
  const [presetId, setPresetId] = useState(SYNTH_PRESETS[0].id);
  const [octave, setOctave] = useState(3);
  const [cutoff, setCutoff] = useState(55);
  const [resonance, setResonance] = useState(20);
  const [adsr, setAdsr] = useState({ attack: 0.012, decay: 0.18, sustain: 0.82, release: 0.28 });
  const [fx, setFx] = useState<Record<PianoFxName, number>>({
    reverb: 0.25,
    delay: 0.18,
    phaser: 0,
    flanger: 0,
    bitcrush: 0,
    formant: 0,
  });
  const [sustain, setSustain] = useState(false);
  const [bend, setBend] = useState(0);
  const [mod, setMod] = useState(0);
  const [downKeys, setDownKeys] = useState<Set<number>>(new Set());
  const [arpOn, setArpOn] = useState(false);
  const [arpDivision, setArpDivision] = useState<'8' | '16' | '32'>('16');
  const [bpm, setBpm] = useState(128);
  const [seqOn, setSeqOn] = useState(false);
  const [seqSteps, setSeqSteps] = useState(EMPTY_STEPS);
  const [seqRoot, setSeqRoot] = useState(60);
  const [currentStep, setCurrentStep] = useState(-1);
  const [micReady, setMicReady] = useState(false);
  const [vocoder, setVocoder] = useState(false);
  const [micNote, setMicNote] = useState<{ note: string; cents: number } | null>(null);
  const [micError, setMicError] = useState<string | null>(null);
  const [narrow, setNarrow] = useState(() => (typeof window !== 'undefined' ? window.innerWidth < 768 : false));
  const [fullscreen, setFullscreen] = useState(false);
  const [trayOpen, setTrayOpen] = useState(true);

  useEffect(() => {
    const onFs = () => setFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', onFs);
    return () => document.removeEventListener('fullscreenchange', onFs);
  }, []);

  const heldRef = useRef<Set<number>>(new Set());
  const arpIndexRef = useRef(0);
  const seqIndexRef = useRef(0);
  const kbNotesRef = useRef<Map<string, number>>(new Map());
  const presetIdRef = useRef(presetId);
  presetIdRef.current = presetId;

  const preset = SYNTH_PRESETS.find((p) => p.id === presetId) ?? SYNTH_PRESETS[0];
  const baseMidi = (octave + 1) * 12;
  const rangeEnd = baseMidi + 36; // 3 ottave

  useEffect(() => {
    const onResize = () => setNarrow(window.innerWidth < 768);
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  useEffect(() => () => engine.dispose(), [engine]);

  useEffect(() => {
    engine.setFx('reverb', fx.reverb);
    engine.setFx('delay', fx.delay);
    engine.setFx('phaser', fx.phaser);
    engine.setFx('flanger', fx.flanger);
    engine.setFx('bitcrush', fx.bitcrush);
    engine.setFx('formant', fx.formant);
  }, [engine, fx]);

  const pressNote = useCallback(
    (midi: number, velocity = 0.85) => {
      heldRef.current.add(midi);
      engine.noteOn(midi, velocity);
      setDownKeys(new Set(heldRef.current));
    },
    [engine],
  );

  const releaseNote = useCallback(
    (midi: number) => {
      heldRef.current.delete(midi);
      engine.noteOff(midi);
      setDownKeys(new Set(heldRef.current));
    },
    [engine],
  );

  const selectPreset = (id: string) => {
    const found = SYNTH_PRESETS.find((p) => p.id === id);
    if (!found) return;
    engine.setPreset(id);
    setPresetId(id);
    if (found.celestial) {
      setFx((prev) => ({
        ...prev,
        reverb: Math.max(prev.reverb, 0.62),
        delay: Math.max(prev.delay, 0.24),
        formant: Math.max(prev.formant, 0.22),
      }));
    }
    setOctave((prev) => (found.id === 'tech-sub' ? 2 : found.id === 'trance-lead' ? 4 : prev));
  };

  // Applica cutoff/resonance del preset quando cambia
  useEffect(() => {
    engine.setPreset(presetId);
    const p = SYNTH_PRESETS.find((item) => item.id === presetId) ?? SYNTH_PRESETS[0];
    const c = Math.round(clamp((Math.log2(p.cutoff / 120) / Math.log2(14000 / 120)) * 100, 0, 100));
    const r = Math.round(clamp((p.q / 20) * 100, 0, 100));
    setCutoff(c);
    setResonance(r);
    setAdsr({ attack: p.attack, decay: p.decay, sustain: p.sustain, release: p.release });
  }, [engine, presetId]);

  useEffect(() => {
    engine.setCutoff(cutoff);
  }, [engine, cutoff]);

  useEffect(() => {
    engine.setResonance(resonance);
  }, [engine, resonance]);

  useEffect(() => {
    engine.setAdsr(adsr);
  }, [engine, adsr]);

  useEffect(() => {
    engine.setSustain(sustain);
  }, [engine, sustain]);

  useEffect(() => {
    engine.setPitchBend(bend);
  }, [engine, bend]);

  useEffect(() => {
    engine.setModulation(mod);
  }, [engine, mod]);

  // Tastiera del computer
  useEffect(() => {
    const isTyping = (target: EventTarget | null) =>
      target instanceof HTMLElement && ['INPUT', 'SELECT', 'TEXTAREA'].includes(target.tagName);
    const onDown = (event: KeyboardEvent) => {
      if (isTyping(event.target) || event.repeat || event.ctrlKey || event.metaKey || event.altKey) return;
      const key = event.key.toLowerCase();
      if (key === 'z') {
        setOctave((v) => clamp(v - 1, 1, 6));
        return;
      }
      if (key === 'x') {
        setOctave((v) => clamp(v + 1, 1, 6));
        return;
      }
      if (key in KEY_BOARD_MAP) {
        event.preventDefault();
        const midi = baseMidi + KEY_BOARD_MAP[key];
        if (kbNotesRef.current.has(key)) return;
        kbNotesRef.current.set(key, midi);
        pressNote(midi);
      }
    };
    const onUp = (event: KeyboardEvent) => {
      const key = event.key.toLowerCase();
      const midi = kbNotesRef.current.get(key);
      if (midi !== undefined) {
        kbNotesRef.current.delete(key);
        releaseNote(midi);
      }
    };
    const onBlur = () => {
      kbNotesRef.current.forEach((midi) => releaseNote(midi));
      kbNotesRef.current.clear();
    };
    window.addEventListener('keydown', onDown);
    window.addEventListener('keyup', onUp);
    window.addEventListener('blur', onBlur);
    return () => {
      window.removeEventListener('keydown', onDown);
      window.removeEventListener('keyup', onUp);
      window.removeEventListener('blur', onBlur);
    };
  }, [baseMidi, pressNote, releaseNote]);

  // Web MIDI
  useEffect(() => {
    let cancelled = false;
    const attach = (access: MIDIAccess) => {
      access.inputs.forEach((input) => {
        input.onmidimessage = (event: MIDIMessageEvent) => {
          const data = event.data;
          if (!data || data.length < 2) return;
          const status = data[0] & 0xf0;
          if (status === 0x90 && data[2] > 0) pressNote(data[1], data[2] / 127);
          else if (status === 0x80 || (status === 0x90 && data[2] === 0)) releaseNote(data[1]);
          else if (status === 0xe0) {
            const value = ((data[2] << 7) + data[1] - 8192) / 8192;
            setBend(value * 2);
          }
        };
      });
    };
    if (typeof navigator !== 'undefined' && 'requestMIDIAccess' in navigator) {
      navigator
        .requestMIDIAccess()
        .then((access) => {
          if (cancelled) return;
          attach(access);
          access.onstatechange = () => attach(access);
        })
        .catch(() => undefined);
    }
    return () => {
      cancelled = true;
    };
  }, [pressNote, releaseNote]);

  // Arpeggiatore / Step Sequencer
  useEffect(() => {
    if (!arpOn && !seqOn) return;
    const intervalMs = arpOn
      ? (60000 / clamp(bpm, 50, 220)) * (arpDivision === '8' ? 0.5 : arpDivision === '16' ? 0.25 : 0.125)
      : (60000 / clamp(bpm, 50, 220)) / 4;
    const timer = window.setInterval(() => {
      if (arpOn) {
        const held = Array.from(heldRef.current);
        if (held.length > 0) {
          const index = arpIndexRef.current % held.length;
          arpIndexRef.current += 1;
          const midi = held[index] + (held.length > 1 ? 12 * Math.floor(index / held.length) : 0);
          const arpMidi = held.length === 1 ? held[0] + [0, 7, 12, 7][arpIndexRef.current % 4] : midi;
          engine.noteOn(arpMidi, 0.8);
          window.setTimeout(() => engine.noteOff(arpMidi), Math.max(50, intervalMs * 0.8));
        }
      }
      if (seqOn) {
        const step = seqIndexRef.current % 16;
        seqIndexRef.current += 1;
        setCurrentStep(step);
        setSeqSteps((current) => {
          const item = current[step];
          if (item?.on) {
            const midi = seqRoot + SEQ_OFFSETS[item.offsetIndex % SEQ_OFFSETS.length];
            engine.noteOn(midi, 0.85);
            window.setTimeout(() => engine.noteOff(midi), Math.max(60, intervalMs * 0.75));
          }
          return current;
        });
      }
    }, intervalMs);
    return () => window.clearInterval(timer);
  }, [arpOn, seqOn, bpm, arpDivision, seqRoot, engine]);

  useEffect(() => {
    if (!seqOn) {
      setCurrentStep(-1);
      seqIndexRef.current = 0;
    }
  }, [seqOn]);

  // Analizzatore intonazione microfono
  useEffect(() => {
    if (!micReady) {
      setMicNote(null);
      return;
    }
    let raf = 0;
    let last = 0;
    const data = new Float32Array(2048);
    const loop = (time: number) => {
      raf = requestAnimationFrame(loop);
      if (time - last < 120) return;
      last = time;
      const analyser = engine.getMicAnalyser();
      if (!analyser) return;
      analyser.getFloatTimeDomainData(data);
      let rms = 0;
      for (let i = 0; i < data.length; i += 1) rms += data[i] * data[i];
      rms = Math.sqrt(rms / data.length);
      if (rms < 0.018) {
        setMicNote(null);
        return;
      }
      // Autocorrelazione
      let bestLag = -1;
      let bestCorr = 0;
      for (let lag = 48; lag < 900; lag += 1) {
        let corr = 0;
        for (let i = 0; i < 1024; i += 4) corr += data[i] * data[i + lag];
        if (corr > bestCorr) {
          bestCorr = corr;
          bestLag = lag;
        }
      }
      if (bestLag > 0) {
        const sr = engine.getContext()?.sampleRate ?? 44100;
        const freq = sr / bestLag;
        if (freq > 55 && freq < 1400) {
          const midiFloat = 69 + 12 * Math.log2(freq / 440);
          const nearest = Math.round(midiFloat);
          const cents = Math.round((midiFloat - nearest) * 100);
          setMicNote({ note: noteName(nearest), cents });
        }
      }
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [engine, micReady]);

  const toggleMic = async () => {
    if (micReady) {
      engine.stopMic();
      setMicReady(false);
      setVocoder(false);
      setMicError(null);
      return;
    }
    const ok = await engine.startMic();
    if (!ok) {
      setMicError(engine.micError ?? 'Microfono non disponibile.');
      return;
    }
    setMicError(null);
    setMicReady(true);
    engine.setVocoder(vocoder);
  };

  const toggleVocoder = async () => {
    if (!micReady) {
      const ok = await engine.startMic();
      if (!ok) {
        setMicError(engine.micError ?? 'Microfono non disponibile.');
        return;
      }
      setMicReady(true);
    }
    const next = !vocoder;
    setVocoder(next);
    engine.setVocoder(next);
  };

  const whiteKeys: number[] = [];
  for (let midi = baseMidi; midi <= rangeEnd; midi += 1) {
    if (WHITE_PCS.has(((midi % 12) + 12) % 12)) whiteKeys.push(midi);
  }
  const blackKeys: Array<{ midi: number; leftPct: number }> = [];
  whiteKeys.forEach((whiteMidi, index) => {
    const upper = whiteMidi + 1;
    if (upper <= rangeEnd && BLACK_PCS.has(((upper % 12) + 12) % 12)) {
      blackKeys.push({ midi: upper, leftPct: ((index + 1) / whiteKeys.length) * 100 });
    }
  });

  const updateWheel = (kind: 'bend' | 'mod', clientY: number, rect: DOMRect) => {
    const ratio = 1 - clamp((clientY - rect.top) / rect.height, 0, 1);
    if (kind === 'bend') setBend(Math.round((ratio * 2 - 1) * 2 * 10) / 10);
    else setMod(Math.round(ratio * 100) / 100);
  };

  const fxRows: Array<{ id: PianoFxName; label: string }> = [
    { id: 'reverb', label: 'Cosmic / Hall Space Reverb' },
    { id: 'delay', label: 'Stereo Ping-Pong Delay' },
    { id: 'phaser', label: 'Phaser' },
    { id: 'flanger', label: 'Flanger' },
    { id: 'bitcrush', label: 'Bitcrusher' },
    { id: 'formant', label: 'Formant Shifter' },
  ];

  const goBack = () => {
    if (onBack) onBack();
    else closeDetachedModuleWindow();
  };
  const closeModule = () => {
    if (onBack) onBack();
    else closeDetachedModuleWindow();
  };
  void narrow;

  return (
    <div className={`module-view piano-view ${embedded ? 'module-view--embedded' : ''} ${trayOpen ? '' : 'is-tray-closed'}`}>
      <header className="module-topbar">
        <div className="module-topbar__left">
          <div className="module-title">
            <span className="module-title__badge">
              <Keyboard size={17} />
            </span>
            <div>
              <h1>STUDIO TASTIERA</h1>
              <p>Workstation synth · {preset.label} · {NOTE_NAMES[seqRoot % 12]}{Math.floor(seqRoot / 12) - 1} root</p>
            </div>
          </div>
        </div>
        <div className="module-topbar__right">
          <span className="module-chip is-active module-chip--hide-phone" title="Tempo arpeggiatore e sequencer">
            <AudioWaveform size={13} /> {bpm} BPM
          </span>
          <span className="module-chip module-chip--hide-phone" title="Tonalità tastiera">
            {noteName(baseMidi)} – {noteName(rangeEnd)}
          </span>
          <button
            type="button"
            className={`module-chip module-chip--tray ${trayOpen ? '' : 'is-active'}`}
            onClick={() => setTrayOpen((open) => !open)}
            title={trayOpen ? 'Chiudi a tendina i pannelli laterali e libera la tastiera' : 'Riapri i pannelli laterali'}
            aria-pressed={!trayOpen}
          >
            {trayOpen ? <ChevronUp size={13} /> : <ChevronDown size={13} />}
            <span className="module-chip__label">{trayOpen ? 'Tenda Controlli' : 'Tastiera Libera'}</span>
          </button>
          <button
            type="button"
            className={`module-chip module-chip--hide-phone ${fullscreen ? 'is-active' : ''}`}
            onClick={async () => setFullscreen(await toggleAppFullscreen())}
            title="Schermo intero (F11)"
          >
            {fullscreen ? <Minimize size={13} /> : <Maximize size={13} />} SCHERMO INTERO
          </button>
          <button type="button" className="module-chip module-chip--primary" onClick={goBack}>
            <ArrowLeft size={13} /> Torna alla Consolle DJ
          </button>
          <button type="button" className="module-chip module-chip--close" onClick={closeModule}>
            <X size={13} /> Chiudi
          </button>
        </div>
      </header>

      <div className="piano-layout">
        <aside className="piano-panel piano-panel--left">
          <div className="piano-panel__title">
            <span>Banchi strumentali</span>
            <small>{SYNTH_PRESETS.length}</small>
          </div>
          <div className="piano-bank-list">
            {SYNTH_PRESETS.map((item, index) => (
              <button
                key={item.id}
                type="button"
                className={`piano-bank-btn ${presetId === item.id ? 'is-active' : ''}`}
                onClick={() => selectPreset(item.id)}
                aria-pressed={presetId === item.id}
                title={`${item.label} · ${item.group}`}
              >
                <span className="piano-bank-btn__num">{String(index + 1).padStart(2, '0')}</span>
                <span>{item.label}</span>
              </button>
            ))}
          </div>
          <div className="piano-session-card">
            <div className="piano-panel__title">
              <span>Banco attivo</span>
              <small>{preset.group}</small>
            </div>
            <strong>{preset.label}</strong>
            <p>
              {preset.drums
                ? 'Drum kit elettronico: kick, snare, clap, hat e tom mappati sulla tastiera.'
                : `${preset.oscs.length} oscillatori · ${Math.round(engine.getAdsr().release * 1000)} ms release · filtro ${Math.round(cutoff)}`}
            </p>
            <div className="piano-session-tags">
              <span>3 ottave</span>
              <span>MIDI / PC / Touch</span>
              <span className={arpOn ? 'is-on' : ''}>Arp {arpOn ? 'ON' : 'OFF'}</span>
              <span className={seqOn ? 'is-on' : ''}>Seq {seqOn ? 'ON' : 'OFF'}</span>
            </div>
          </div>
          <div className="piano-panel__title">
            <span>Voce & Vocoder</span>
          </div>
          <div className="piano-grid-2">
            <button
              type="button"
              className={`piano-fx-btn ${micReady ? 'is-active' : ''}`}
              onClick={() => void toggleMic()}
            >
              {micReady ? '● Mic ON' : '○ Mic Live'}
            </button>
            <button
              type="button"
              className={`piano-fx-btn ${vocoder ? 'is-active' : ''}`}
              onClick={() => void toggleVocoder()}
            >
              Vocoder / Auto-Tune
            </button>
          </div>
          <div className={`piano-mic-status ${micError ? 'is-error' : ''}`}>
            {micError
              ? micError
              : vocoder
                ? 'Vocoder & Auto-Tune live attivo: la voce modula il carrier del synth.'
                : micReady
                  ? 'Microfono attivo: la voce viene mixata sul master.'
                  : 'Attiva il microfono per vocoder e auto-tune live.'}
          </div>
          <div className="piano-mic-status" style={{ minHeight: 30 }}>
            {micNote ? (
              <span>
                Nota: <strong style={{ color: 'var(--accent)' }}>{micNote.note}</strong> ·{' '}
                {micNote.cents > 0 ? '+' : ''}
                {micNote.cents}¢
              </span>
            ) : (
              <span>Analizzatore intonazione: in attesa di voce…</span>
            )}
          </div>
        </aside>

        <section className="piano-panel piano-panel--center">
          <div className="piano-panel__title">
            <span>{preset.label}</span>
            <small>
              <Sparkles size={10} style={{ display: 'inline', marginRight: 3 }} />
              {preset.group}
            </small>
          </div>
          <div className="piano-stage">
            <div className="piano-wheels">
              <div className="piano-wheel">
                <span className="piano-wheel__label">PITCH</span>
                <div
                  className="piano-wheel__track"
                  role="slider"
                  aria-label="Pitch Bend"
                  aria-valuemin={-2}
                  aria-valuemax={2}
                  aria-valuenow={bend}
                  onPointerDown={(event) => {
                    event.currentTarget.setPointerCapture(event.pointerId);
                    updateWheel('bend', event.clientY, event.currentTarget.getBoundingClientRect());
                  }}
                  onPointerMove={(event) => {
                    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
                      updateWheel('bend', event.clientY, event.currentTarget.getBoundingClientRect());
                    }
                  }}
                  onPointerUp={(event) => {
                    event.currentTarget.releasePointerCapture(event.pointerId);
                    setBend(0);
                  }}
                  onPointerCancel={() => setBend(0)}
                >
                  <div className="piano-wheel__fill" style={{ height: `${((bend + 2) / 4) * 100}%` }} />
                </div>
                <span className="piano-wheel__value">{bend >= 0 ? '+' : ''}{bend.toFixed(1)}</span>
              </div>
              <div className="piano-wheel">
                <span className="piano-wheel__label">MOD</span>
                <div
                  className="piano-wheel__track"
                  role="slider"
                  aria-label="Modulation Wheel"
                  aria-valuemin={0}
                  aria-valuemax={1}
                  aria-valuenow={mod}
                  onPointerDown={(event) => {
                    event.currentTarget.setPointerCapture(event.pointerId);
                    updateWheel('mod', event.clientY, event.currentTarget.getBoundingClientRect());
                  }}
                  onPointerMove={(event) => {
                    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
                      updateWheel('mod', event.clientY, event.currentTarget.getBoundingClientRect());
                    }
                  }}
                >
                  <div className="piano-wheel__fill" style={{ height: `${mod * 100}%` }} />
                </div>
                <span className="piano-wheel__value">{Math.round(mod * 100)}%</span>
              </div>
            </div>
            <div className="piano-keys-wrap">
              <div className="piano-keyboard" aria-label="Tastiera musicale multy-ottava">
                {whiteKeys.map((midi) => (
                  <div
                    key={midi}
                    className={`piano-key-white ${downKeys.has(midi) ? 'is-down' : ''}`}
                    role="button"
                    aria-label={noteName(midi)}
                    onPointerDown={(event) => {
                      event.preventDefault();
                      pressNote(midi, 0.9);
                    }}
                    onPointerUp={() => releaseNote(midi)}
                    onPointerLeave={() => {
                      if (downKeys.has(midi)) releaseNote(midi);
                    }}
                    onPointerCancel={() => releaseNote(midi)}
                  >
                    {midi % 12 === 0 ? noteName(midi) : ''}
                  </div>
                ))}
                {blackKeys.map(({ midi, leftPct }) => (
                  <div
                    key={midi}
                    className={`piano-key-black ${downKeys.has(midi) ? 'is-down' : ''}`}
                    style={{ left: `${leftPct}%` }}
                    role="button"
                    aria-label={noteName(midi)}
                    onPointerDown={(event) => {
                      event.preventDefault();
                      event.stopPropagation();
                      pressNote(midi, 0.9);
                    }}
                    onPointerUp={(event) => {
                      event.stopPropagation();
                      releaseNote(midi);
                    }}
                    onPointerLeave={() => {
                      if (downKeys.has(midi)) releaseNote(midi);
                    }}
                    onPointerCancel={() => releaseNote(midi)}
                  />
                ))}
              </div>
              <div className="piano-keyboard__hint">
                <span>
                  Mouse / touch / MIDI / PC: <kbd>A W S E D F T G Y H U J K</kbd> · Ottava <kbd>Z</kbd> <kbd>X</kbd>
                </span>
                <span>Sustain Space · Pitch bend ±2 st · Mod wheel</span>
              </div>
            </div>
          </div>
        </section>

        <aside className="piano-panel piano-panel--right">
          <div className="piano-panel__title">
            <span>Effetti & Modifica</span>
            <small>spaziali</small>
          </div>
          <div className="piano-control-group">
            {fxRows.map((row) => (
              <label key={row.id} className="piano-slider-row">
                <span title={row.label}>{row.label}</span>
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={Math.round(fx[row.id] * 100)}
                  onChange={(event) => {
                    const value = Number(event.target.value) / 100;
                    setFx((prev) => ({ ...prev, [row.id]: value }));
                  }}
                  aria-label={row.label}
                />
                <em>{Math.round(fx[row.id] * 100)}%</em>
              </label>
            ))}
          </div>
          <div className="piano-panel__title" style={{ marginTop: 2 }}>
            <span>Filtro & ADSR</span>
          </div>
          <div className="piano-control-group">
            <label className="piano-slider-row">
              <span>Cutoff</span>
              <input
                type="range"
                min={0}
                max={100}
                value={Math.round(cutoff)}
                onChange={(event) => setCutoff(Number(event.target.value))}
                aria-label="Cutoff filtro"
              />
              <em>{Math.round(cutoff)}</em>
            </label>
            <label className="piano-slider-row">
              <span>Resonance</span>
              <input
                type="range"
                min={0}
                max={100}
                value={Math.round(resonance)}
                onChange={(event) => setResonance(Number(event.target.value))}
                aria-label="Risonanza filtro"
              />
              <em>{Math.round(resonance)}</em>
            </label>
            <label className="piano-slider-row">
              <span>Attack</span>
              <input
                type="range"
                min={2}
                max={1500}
                value={Math.round(adsr.attack * 1000)}
                onChange={(event) => setAdsr((prev) => ({ ...prev, attack: Number(event.target.value) / 1000 }))}
                aria-label="Attack"
              />
              <em>{Math.round(adsr.attack * 1000)}</em>
            </label>
            <label className="piano-slider-row">
              <span>Decay</span>
              <input
                type="range"
                min={20}
                max={2500}
                value={Math.round(adsr.decay * 1000)}
                onChange={(event) => setAdsr((prev) => ({ ...prev, decay: Number(event.target.value) / 1000 }))}
                aria-label="Decay"
              />
              <em>{Math.round(adsr.decay * 1000)}</em>
            </label>
            <label className="piano-slider-row">
              <span>Sustain</span>
              <input
                type="range"
                min={0}
                max={100}
                value={Math.round(adsr.sustain * 100)}
                onChange={(event) => setAdsr((prev) => ({ ...prev, sustain: Number(event.target.value) / 100 }))}
                aria-label="Sustain"
              />
              <em>{Math.round(adsr.sustain * 100)}</em>
            </label>
            <label className="piano-slider-row">
              <span>Release</span>
              <input
                type="range"
                min={30}
                max={2500}
                value={Math.round(adsr.release * 1000)}
                onChange={(event) => setAdsr((prev) => ({ ...prev, release: Number(event.target.value) / 1000 }))}
                aria-label="Release"
              />
              <em>{Math.round(adsr.release * 1000)}</em>
            </label>
          </div>
        </aside>

        <div className="piano-bottom">
          <div className="piano-transport">
            <button
              type="button"
              className={`module-chip ${sustain ? 'is-active' : ''}`}
              onClick={() => setSustain((v) => !v)}
              title="Sustain pedale"
            >
              Sustain
            </button>
            <div className="piano-octave">
              <button
                type="button"
                className="module-chip"
                onClick={() => setOctave((v) => clamp(v - 1, 1, 6))}
                aria-label="Ottava giù"
              >
                −
              </button>
              <span>OTT {octave}</span>
              <button
                type="button"
                className="module-chip"
                onClick={() => setOctave((v) => clamp(v + 1, 1, 6))}
                aria-label="Ottava su"
              >
                +
              </button>
            </div>
            <button
              type="button"
              className={`module-chip ${arpOn ? 'is-active' : ''}`}
              onClick={() => setArpOn((v) => !v)}
              title="Arpeggiatore sincronizzato BPM"
            >
              {arpOn ? <Square size={12} /> : <Play size={12} />} Arp
            </button>
            <select
              value={arpDivision}
              onChange={(event) => setArpDivision(event.target.value as '8' | '16' | '32')}
              aria-label="Divisione arpeggiatore"
              className="kpro-input"
              style={{ width: 62, flex: 'none' }}
            >
              <option value="8">1/8</option>
              <option value="16">1/16</option>
              <option value="32">1/32</option>
            </select>
            <label className="piano-slider-row" style={{ width: 96 }}>
              <span style={{ width: 26 }}>BPM</span>
              <input
                type="range"
                min={60}
                max={200}
                value={bpm}
                onChange={(event) => setBpm(Number(event.target.value))}
                aria-label="BPM arpeggiatore e sequencer"
              />
              <em>{bpm}</em>
            </label>
          </div>

          <div className="piano-sequencer">
            <div className="piano-panel__title">
              <span>Step Sequencer · 16 step</span>
              <small>
                Root {noteName(seqRoot)} · click attiva step, tasto destro cambia nota
              </small>
            </div>
            <div className="piano-step-grid">
              {seqSteps.map((step, index) => (
                <button
                  key={index}
                  type="button"
                  className={`piano-step ${step.on ? 'is-on' : ''} ${currentStep === index ? 'is-current' : ''}`}
                  onClick={() =>
                    setSeqSteps((prev) =>
                      prev.map((item, i) => (i === index ? { ...item, on: !item.on } : item)),
                    )
                  }
                  onContextMenu={(event) => {
                    event.preventDefault();
                    setSeqSteps((prev) =>
                      prev.map((item, i) =>
                        i === index
                          ? { ...item, offsetIndex: (item.offsetIndex + 1) % SEQ_OFFSETS.length }
                          : item,
                      ),
                    );
                  }}
                  aria-pressed={step.on}
                  title={`Step ${index + 1} · ${noteName(seqRoot + SEQ_OFFSETS[step.offsetIndex])}`}
                >
                  {index + 1}
                  <small>{NOTE_NAMES[(seqRoot + SEQ_OFFSETS[step.offsetIndex]) % 12]}</small>
                </button>
              ))}
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
              <button
                type="button"
                className={`module-chip ${seqOn ? 'is-active' : ''}`}
                onClick={() => {
                  if (!seqOn) void engine.resume();
                  setSeqOn((v) => !v);
                }}
                title="Avvia sequencer"
              >
                {seqOn ? <Square size={12} /> : <Play size={12} />} {seqOn ? 'Ferma' : 'Play Seq'}
              </button>
              <button
                type="button"
                className="module-chip"
                onClick={() => setSeqRoot(60)}
                title="Reset root C4"
              >
                <StepForward size={12} /> Root C4
              </button>
              <button
                type="button"
                className="module-chip"
                onClick={() => setSeqSteps(EMPTY_STEPS.map((s) => ({ ...s })))}
              >
                <Circle size={12} /> Pulisci
              </button>
              <span className="kpro-topbar-toggle">
                <Mic size={11} /> {micReady ? (vocoder ? 'Vocoder live' : 'Mic live') : <><MicOff size={11} /> Mic off</>}
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
