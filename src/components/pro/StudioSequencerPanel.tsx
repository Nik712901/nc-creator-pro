import { useEffect, useRef, useState } from 'react';
import { AudioWaveform, Disc3, Play, Square, Trash2, Zap } from 'lucide-react';
import { cn } from '@/utils/cn';
import type { DJEngine } from '@/engine/DJEngine';
import type { DeckKey } from '@/types';

const STEPS = 16;
const TRACK_COUNT = 8;
const PATTERN_IDS = ['A', 'B', 'C', 'D'] as const;
type PatternId = (typeof PATTERN_IDS)[number];

interface TrackDef {
  id: string;
  short: string;
  kind: 'kick' | 'snare' | 'clap' | 'closedHat' | 'openHat' | 'perc' | 'bass' | 'lead';
}

const TRACKS: TrackDef[] = [
  { id: 'Kick', short: 'KICK', kind: 'kick' },
  { id: 'Snare', short: 'SNR', kind: 'snare' },
  { id: 'Clap', short: 'CLAP', kind: 'clap' },
  { id: 'Closed Hat', short: 'CH', kind: 'closedHat' },
  { id: 'Open Hat', short: 'OH', kind: 'openHat' },
  { id: 'Perc', short: 'PERC', kind: 'perc' },
  { id: 'Bassline', short: 'BASS', kind: 'bass' },
  { id: 'Lead Synth', short: 'LEAD', kind: 'lead' },
];

const BASS_PATTERNS = [55, 55, 55, 55, 57.32, 55, 52.91, 55];
const LEAD_PATTERNS = [261.63, 329.63, 392, 523.25, 493.88, 440, 329.63, 392];

function encodeWav(buffer: AudioBuffer): Blob {
  const numCh = Math.min(2, buffer.numberOfChannels);
  const sampleRate = buffer.sampleRate;
  const dataLength = buffer.length * numCh * 2;
  const ab = new ArrayBuffer(44 + dataLength);
  const view = new DataView(ab);
  const writeStr = (offset: number, text: string) => {
    for (let i = 0; i < text.length; i += 1) view.setUint8(offset + i, text.charCodeAt(i));
  };
  writeStr(0, 'RIFF');
  view.setUint32(4, 36 + dataLength, true);
  writeStr(8, 'WAVE');
  writeStr(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, numCh, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * numCh * 2, true);
  view.setUint16(32, numCh * 2, true);
  view.setUint16(34, 16, true);
  writeStr(36, 'data');
  view.setUint32(40, dataLength, true);
  const channels: Float32Array[] = [];
  for (let c = 0; c < numCh; c += 1) channels.push(buffer.getChannelData(c));
  let offset = 44;
  for (let i = 0; i < buffer.length; i += 1) {
    for (let c = 0; c < numCh; c += 1) {
      const sample = Math.max(-1, Math.min(1, channels[c][i]));
      view.setInt16(offset, sample < 0 ? sample * 0x8000 : sample * 0x7fff, true);
      offset += 2;
    }
  }
  return new Blob([ab], { type: 'audio/wav' });
}

interface StudioSequencerPanelProps {
  engine: DJEngine;
  className?: string;
  compact?: boolean;
}

/**
 * Pannello Studio & Sequencer compatto (16 Step · 8 Tracce + Live Loop).
 * Pensato per la colonna destra della consolle: tasti 3D grandi, LED che
 * lampeggiano sul passo corrente e trasporto sempre visibile.
 */
export default function StudioSequencerPanel({
  engine,
  className,
  compact = false,
}: StudioSequencerPanelProps) {
  const [pattern, setPattern] = useState<PatternId>('A');
  const [steps, setSteps] = useState<boolean[][]>(() =>
    Array.from({ length: TRACK_COUNT }, () => Array.from({ length: STEPS }, () => false)),
  );
  const [playing, setPlaying] = useState(false);
  const [bpm, setBpm] = useState(128);
  const [swing, setSwing] = useState(0);
  const [currentStep, setCurrentStep] = useState(-1);
  const [recording, setRecording] = useState(false);
  const [exporting, setExporting] = useState(false);

  const stepsRef = useRef(steps);
  stepsRef.current = steps;
  const swingRef = useRef(swing);
  swingRef.current = swing;
  const bpmRef = useRef(bpm);
  bpmRef.current = bpm;
  const stepIndexRef = useRef(0);
  const nodeRef = useRef<ScriptProcessorNode | null>(null);
  const captureRef = useRef<{ frames: number; channels: Float32Array[] }>({
    frames: 0,
    channels: [new Float32Array(0), new Float32Array(0)],
  });

  const getCtx = () => ({ ctx: engine.getContext(), master: engine.getMasterInput() });

  const scheduleTone = (
    ctx: AudioContext,
    master: GainNode,
    type: OscillatorType,
    freq: number,
    when: number,
    peak: number,
    cutoff: number,
    resonance: number,
    attack: number,
    release: number,
  ) => {
    const osc = ctx.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, when);
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = cutoff;
    filter.Q.value = resonance;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0, when);
    gain.gain.linearRampToValueAtTime(peak, when + Math.max(attack, 0.001));
    gain.gain.setValueAtTime(peak, when + Math.max(attack, 0.001));
    gain.gain.exponentialRampToValueAtTime(0.0001, when + Math.max(attack + release, 0.02));
    osc.connect(filter);
    filter.connect(gain);
    gain.connect(master);
    osc.start(when);
    osc.stop(when + Math.max(attack + release, 0.02) + 0.05);
  };

  const scheduleNoise = (
    ctx: AudioContext,
    master: GainNode,
    when: number,
    duration: number,
    type: BiquadFilterType,
    freq: number,
    peak: number,
  ) => {
    const length = Math.floor(ctx.sampleRate * duration);
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i += 1) data[i] = Math.random() * 2 - 1;
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = type;
    filter.frequency.value = freq;
    filter.Q.value = 0.9;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0, when);
    gain.gain.linearRampToValueAtTime(peak, when + 0.004);
    gain.gain.exponentialRampToValueAtTime(0.001, when + duration);
    source.connect(filter);
    filter.connect(gain);
    gain.connect(master);
    source.start(when);
    source.stop(when + duration + 0.05);
  };

  const scheduleStepSound = (kind: TrackDef['kind'], note: number | undefined, when: number) => {
    const { ctx, master } = getCtx();
    const t = Math.max(when, ctx.currentTime + 0.005);
    switch (kind) {
      case 'kick':
        scheduleTone(ctx, master, 'sine', 150, t, 0.9, 20000, 0.7, 0.005, 0.2);
        break;
      case 'snare':
        scheduleTone(ctx, master, 'triangle', 190, t, 0.5, 20000, 0.7, 0.005, 0.12);
        scheduleNoise(ctx, master, t, 0.18, 'bandpass', 1800, 0.5);
        break;
      case 'clap':
        for (let i = 0; i < 3; i += 1) scheduleNoise(ctx, master, t + i * 0.02, 0.06, 'bandpass', 1400, 0.45);
        break;
      case 'closedHat':
        scheduleNoise(ctx, master, t, 0.05, 'highpass', 7000, 0.4);
        break;
      case 'openHat':
        scheduleNoise(ctx, master, t, 0.3, 'highpass', 7000, 0.35);
        break;
      case 'perc':
        scheduleNoise(ctx, master, t, 0.05, 'lowpass', 1200, 0.3);
        break;
      case 'bass':
        scheduleTone(ctx, master, 'triangle', note ?? 55, t, 0.5, 1800, 0.7, 0.005, 0.18);
        break;
      case 'lead':
        scheduleTone(ctx, master, 'sawtooth', note ?? 261.63, t, 0.35, 4000, 0.7, 0.005, 0.12);
        break;
      default:
        break;
    }
  };

  // Step Sequencer scheduler (16th note con swing) + playhead visivo.
  useEffect(() => {
    if (!playing) return;
    let cancelled = false;
    let nextStepTime = 0;
    const timers = new Set<number>();

    const schedule = () => {
      if (cancelled) return;
      const { ctx } = getCtx();
      const stepDur = 60 / Math.max(1, bpmRef.current) / 4;
      if (nextStepTime === 0) nextStepTime = ctx.currentTime + 0.08;
      while (nextStepTime < ctx.currentTime + 0.12) {
        const step = stepIndexRef.current;
        const swingOffset = step % 2 === 1 ? (swingRef.current / 100) * stepDur * 0.5 : 0;
        const when = nextStepTime + swingOffset;
        TRACKS.forEach((track, trackIndex) => {
          if (!stepsRef.current[trackIndex]?.[step]) return;
          const note = track.kind === 'bass' ? BASS_PATTERNS[step] : track.kind === 'lead' ? LEAD_PATTERNS[step] : undefined;
          scheduleStepSound(track.kind, note, when);
        });
        const timer = window.setTimeout(() => {
          timers.delete(timer);
          if (!cancelled) setCurrentStep(step);
        }, Math.max(0, (when - ctx.currentTime) * 1000));
        timers.add(timer);
        stepIndexRef.current = (step + 1) % STEPS;
        nextStepTime += stepDur;
      }
    };

    schedule();
    const intervalId = window.setInterval(schedule, 25);
    return () => {
      cancelled = true;
      window.clearInterval(intervalId);
      timers.forEach((timer) => window.clearTimeout(timer));
      timers.clear();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [playing, engine]);

  useEffect(
    () => () => {
      if (nodeRef.current) {
        nodeRef.current.disconnect();
        nodeRef.current = null;
      }
    },
    [],
  );

  const stopPlayback = () => {
    setPlaying(false);
    stepIndexRef.current = 0;
    setCurrentStep(-1);
  };

  const handlePlayStop = () => {
    if (playing) {
      stopPlayback();
      return;
    }
    stepIndexRef.current = 0;
    setCurrentStep(-1);
    setPlaying(true);
  };

  const handleClear = () => {
    setSteps(Array.from({ length: TRACK_COUNT }, () => Array.from({ length: STEPS }, () => false)));
  };

  const handleGridToggle = (trackIndex: number, step: number) => {
    setSteps((prev) => {
      const next = prev.map((row) => [...row]);
      next[trackIndex][step] = !next[trackIndex][step];
      return next;
    });
  };

  const handleSyncBpm = () => {
    const deckKey: DeckKey = 'A';
    setBpm(engine.getBpm(deckKey) || 128);
  };

  const stopRecording = () => {
    const node = nodeRef.current;
    if (!node) {
      setRecording(false);
      return;
    }
    setRecording(false);
    setExporting(true);
    node.onaudioprocess = null;
    const ctx = node.context;
    const master = engine.getMasterInput();
    master.disconnect(node);
    node.disconnect();
    nodeRef.current = null;
    const capture = captureRef.current;
    if (capture.frames > 0) {
      const audioBuffer = ctx.createBuffer(2, capture.frames, ctx.sampleRate);
      const left = audioBuffer.getChannelData(0);
      const right = audioBuffer.getChannelData(1);
      left.set(capture.channels[0].subarray(0, capture.frames));
      right.set(capture.channels[1].subarray(0, capture.frames));
      const blob = encodeWav(audioBuffer);
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = 'nc-creator-live-loop.wav';
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      URL.revokeObjectURL(url);
    }
    window.setTimeout(() => setExporting(false), 800);
  };

  const startRecording = () => {
    const { ctx, master } = getCtx();
    const node = ctx.createScriptProcessor(1024, 2, 2);
    const channels: Float32Array[] = [new Float32Array(0), new Float32Array(0)];
    let frames = 0;
    captureRef.current = { frames: 0, channels };
    node.onaudioprocess = (event: AudioProcessingEvent) => {
      const input = event.inputBuffer;
      const framesAdded = input.length;
      const newLeft = new Float32Array(channels[0].length + framesAdded);
      newLeft.set(input.getChannelData(0), channels[0].length);
      const newRight = new Float32Array(channels[1].length + framesAdded);
      newRight.set(input.getChannelData(1), channels[1].length);
      channels[0] = newLeft;
      channels[1] = newRight;
      frames = channels[0].length;
      captureRef.current = { frames, channels };
    };
    master.connect(node);
    node.connect(ctx.destination);
    nodeRef.current = node;
    setRecording(true);
  };

  const handleRecord = () => {
    if (recording) stopRecording();
    else startRecording();
  };

  return (
    <div className={cn('deck-slot flex flex-col gap-1 p-2 min-h-0 overflow-hidden', className)}>
      {/* Header + trasporto */}
      <div className="flex items-center gap-1.5 min-w-0 shrink-0">
        <span className="flex items-center gap-1 min-w-0 flex-1 text-xs font-black uppercase tracking-widest text-white/65">
          <AudioWaveform size={12} className="text-spatial-cyan shrink-0" />
          <span className="truncate">Studio &amp; Sequencer</span>
        </span>
        <span className="hidden min-[420px]:inline text-xs font-extrabold font-mono text-white/35 shrink-0">16 STEP · 8 TRACK</span>
        <button
          type="button"
          onClick={handlePlayStop}
          className={cn(
            'shrink-0 inline-flex items-center gap-1 min-h-6 px-2 rounded-md border text-xs font-black uppercase tracking-wider active:scale-95 transition-all',
            playing
              ? 'bg-rose-500/20 text-rose-200 border-rose-400/55 shadow-[0_0_12px_rgba(244,63,94,0.35)] active-hardware-blink'
              : 'bg-spatial-cyan/12 text-spatial-cyan border-spatial-cyan/45',
          )}
          style={playing ? ({ ['--blink-color' as string]: 'rgba(244,63,94,0.95)' } as React.CSSProperties) : undefined}
          aria-label={playing ? 'Ferma sequencer' : 'Avvia sequencer'}
        >
          {playing ? <Square size={12} /> : <Play size={12} />}
          {playing ? 'STOP' : 'PLAY'}
        </button>
        <button
          type="button"
          onClick={handleClear}
          className="shrink-0 inline-flex items-center gap-1 min-h-6 px-1.5 rounded-md border border-white/15 bg-white/5 text-xs font-black uppercase tracking-wider text-white/55 hover:text-white active:scale-95"
          aria-label="Pulisci sequencer"
        >
          <Trash2 size={12} />
        </button>
      </div>

      {/* Pattern + BPM + Sync */}
      <div className="flex items-center gap-1 min-w-0 shrink-0">
        {PATTERN_IDS.map((id) => (
          <button
            key={id}
            type="button"
            onClick={() => setPattern(id)}
            className={cn(
              'flex-1 min-h-5 rounded border text-xs font-black uppercase tracking-wider transition-all active:scale-95',
              pattern === id
                ? 'bg-spatial-purple/20 text-fuchsia-200 border-spatial-purple/55'
                : 'text-white/40 border-white/10 bg-white/5 hover:text-white/75',
            )}
            aria-pressed={pattern === id}
          >
            {id}
          </button>
        ))}
        <button
          type="button"
          onClick={handleSyncBpm}
          className="shrink-0 min-h-5 px-1.5 rounded border border-spatial-cyan/40 bg-spatial-cyan/10 text-xs font-black uppercase tracking-wider text-spatial-cyan active:scale-95"
          aria-label="Sincronizza BPM dal deck A"
        >
          <Zap size={12} className="inline" /> SYNC
        </button>
        <span className="shrink-0 text-xs font-extrabold font-mono text-white/50 tabular-nums">{bpm.toFixed(0)} BPM</span>
      </div>

      {/* LED del passo corrente */}
      <div className="flex items-center gap-[2px] shrink-0 px-0.5">
        {Array.from({ length: STEPS }, (_, step) => (
          <span
            key={step}
            className={cn(
              'h-1.5 flex-1 rounded-full transition-all',
              currentStep === step
                ? 'bg-spatial-cyan shadow-[0_0_8px_#00f3ff]'
                : step % 4 === 0
                  ? 'bg-white/25'
                  : 'bg-white/10',
            )}
          />
        ))}
      </div>

      {/* Griglia 16 step × 8 tracce */}
      <div className="flex-1 min-h-0 flex flex-col gap-[2px]">
        {TRACKS.map((track, trackIndex) => (
          <div key={track.id} className="flex-1 min-h-0 flex items-center gap-1">
            <span className="w-8 shrink-0 text-xs font-black uppercase tracking-wider text-white/45 truncate">
              {track.short}
            </span>
            <div className="flex-1 min-w-0 h-full grid grid-cols-[repeat(16,minmax(0,1fr))] gap-[2px]">
              {Array.from({ length: STEPS }, (_, step) => {
                const active = steps[trackIndex][step];
                const cursor = playing && currentStep === step;
                return (
                  <button
                    key={step}
                    type="button"
                    onClick={() => handleGridToggle(trackIndex, step)}
                    data-on={active ? 'true' : 'false'}
                    data-cursor={cursor ? 'true' : 'false'}
                    className="seq-pad h-full w-full min-h-[10px]"
                    aria-label={`${track.id} step ${step + 1}`}
                    aria-pressed={active}
                  />
                );
              })}
            </div>
          </div>
        ))}
      </div>

      {/* Live Loop + Swing */}
      <div className="flex items-center gap-1.5 shrink-0 pt-1 border-t border-white/10 min-w-0">
        <button
          type="button"
          onClick={handleRecord}
          className={cn(
            'shrink-0 inline-flex items-center gap-1 min-h-6 px-1.5 rounded-md border text-xs font-black uppercase tracking-wider active:scale-95 transition-all',
            recording
              ? 'bg-rose-500/20 text-rose-200 border-rose-400/55 active-hardware-blink'
              : 'bg-emerald-500/12 text-emerald-200 border-emerald-400/40',
          )}
          style={recording ? ({ ['--blink-color' as string]: 'rgba(244,63,94,0.95)' } as React.CSSProperties) : undefined}
          aria-pressed={recording}
          aria-label="Registra Live Loop"
        >
          <span className={cn('w-1.5 h-1.5 rounded-full', recording ? 'bg-rose-400 animate-pulse' : 'bg-emerald-400')} />
          {recording ? 'REC…' : exporting ? 'EXPORT…' : 'LIVE LOOP'}
        </button>
        <Disc3 size={12} className={cn('shrink-0', recording ? 'text-rose-300' : 'text-white/30')} />
        <span className="hidden min-[380px]:inline shrink-0 text-xs font-extrabold font-mono text-white/35">SWING</span>
        <input
          type="range"
          min={0}
          max={100}
          value={swing}
          onChange={(event) => setSwing(Number(event.target.value))}
          className="flex-1 min-w-0 accent-spatial-cyan"
          aria-label="Swing"
        />
        <span className="shrink-0 text-xs font-extrabold font-mono text-white/40 tabular-nums">{swing}%</span>
        {!compact && (
          <span className="hidden min-[440px]:inline shrink-0 text-xs font-extrabold font-mono text-white/25">
            {playing ? 'RUN' : 'READY'}
          </span>
        )}
      </div>
    </div>
  );
}
