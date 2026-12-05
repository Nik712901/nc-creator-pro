import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Mic2,
  Repeat,
  Square,
  Sparkles,
  Upload,
  AudioLines,
} from 'lucide-react';
import { useDJEngine } from '@/context/DJEngineContext';
import { AcapellaPlayer } from '@/engine/AcapellaPlayer';
import { HybridVocalEngine } from '@/engine/HybridVocal';
import {
  VOCAL_FILES,
  parseBpmFromFileName,
  type VocalFileOption,
  type VocalPadSource,
} from '@/engine/vocalPads';
import {
  getVocalSettings,
  subscribeVocalSettings,
  updateVocalSettings,
} from '@/engine/vocalSettingsStore';
import { cn } from '@/utils/cn';

type VocalFilter = 'all' | 'mp3' | 'choir' | 'epic';
type VocalCategory = 'choir' | 'epic' | 'vocal';

const FILTERS: Array<{ id: VocalFilter; label: string }> = [
  { id: 'all', label: 'TUTTE' },
  { id: 'mp3', label: 'VOCAL MP3' },
  { id: 'choir', label: 'CORISTE' },
  { id: 'epic', label: 'EPIC' },
];

const PAD_COLORS = ['#f472b6', '#22d3ee', '#c084fc', '#34d399', '#fbbf24', '#fb7185', '#818cf8', '#f9a8d4'];

/** Nomi brevi e leggibili per i file in public/vocals/ (wav + mp3). */
const SHORT_NAMES: Record<string, string> = {
  '01-pink-floyd-soul.wav': 'Pink Floyd Soul',
  '02-trance-euphoria.wav': 'Trance Euphoria',
  '03-progressive-ahoh.wav': 'Progressive Ah-Oh',
  '04-celestial-angelic.wav': 'Celestial Angel',
  '05-techno-siren.wav': 'Techno Siren',
  '06-house-harmonies.wav': 'House Harmonies',
  '07-balearic-soprano.wav': 'Balearic Soprano',
  '08-festival-chop.wav': 'Festival Chop',
  'amsleybeats-female-vocals-120bpm-a-minor-277705.mp3': 'Female Vocals 120',
  'chrysalyn-emotional-slideshow-track-melancholic-instrumental-with-female-hum-577616.mp3': 'Melancholic Hum',
  'chrysalyn-mystic-hauntingly-beautiful-choir-ambient-608403.mp3': 'Mystic Choir',
  'eryliaa-soft-female-voice-vulnerable-love-confession-641835.mp3': 'Soft Confession',
  'freesound_community-aaahh-14422.mp3': 'Aaahh',
  'freesound_community-angelic-voice-81921.mp3': 'Angelic Voice',
  'freesound_community-dream-vocal-pad-25888.mp3': 'Dream Vocal Pad',
  'freesound_community-female-vocal-chops-29989.mp3': 'Vocal Chops',
  'freesound_community-female-vocal-cut-ups-collage-58303.mp3': 'Vocal Cut-Ups',
  'freesound_community-hey-hey-hey-yeah-46419.mp3': 'Hey Hey Yeah',
  'openmindaudio-epic-cinematic-anthem-wolves-running-through-the-anthem-1-preview-492700.mp3': 'Epic Wolves',
  'openmindaudio-female-vocal-epic-trailer-the-gate-opens-for-no-mercy-preview-492709.mp3': 'Epic Gate Opens',
  'universfield-angry-female-144242.mp3': 'Angry Female',
};

const EPIC_RE = /(epic|cinematic|trailer|anthem|wolves|no.?mercy|gate|finale|dramatic|orchestr|cvsm)/i;
const CHOIR_RE = /(choir|harmon|vocal|aaahh|angelic|soprano|chop|female|voice|hum|coriste|sing|hey)/i;

function categoryOf(file: VocalFileOption): VocalCategory {
  const haystack = `${file.name} ${file.label}`;
  if (EPIC_RE.test(haystack)) return 'epic';
  if (CHOIR_RE.test(haystack)) return 'choir';
  return 'vocal';
}

function shortNameFor(file: VocalFileOption): string {
  const mapped = SHORT_NAMES[file.name];
  if (mapped) return mapped;
  const cleaned = file.name
    .replace(/\.[^.]+$/, '')
    .replace(/^(freesound[_-]?community|openmindaudio|chrysalyn|eryliaa|amsleybeats|universfield)[_-]?/i, '')
    .replace(/[_-]?\d{4,}$/g, '')
    .replace(/[_-]+/g, ' ')
    .replace(/\b(preview|track|official|audio|original|mix|remix)\b/gi, '')
    .replace(/\s{2,}/g, ' ')
    .trim();
  const words = cleaned.split(' ').filter(Boolean).slice(0, 2).join(' ');
  return words ? words.replace(/\b\w/g, (char) => char.toUpperCase()) : file.label;
}

interface VocalDirectPanelProps {
  musicalKey?: string;
  bpm?: number;
  className?: string;
}

/**
 * Griglia Diretta Pulsanti Vocali 1-Touch.
 * Nessuna tendina: tutti i file di public/vocals/ (e gli eventuali caricamenti)
 * sono pulsanti tattili a 2 colonne, pronti a partire sincronizzati al BPM.
 */
export default function VocalDirectPanel({
  musicalKey = '08A',
  bpm = 128,
  className,
}: VocalDirectPanelProps) {
  const engine = useDJEngine();
  const initial = getVocalSettings();

  const [filter, setFilter] = useState<VocalFilter>('all');
  const [customFiles, setCustomFiles] = useState<VocalFileOption[]>([]);
  const [activeIndex, setActiveIndex] = useState<number | null>(null);
  const [pitch, setPitch] = useState(initial.pitch);
  const [reverb, setReverb] = useState(initial.reverb);
  const [loop, setLoop] = useState(initial.loop);
  const [lyrics, setLyrics] = useState(initial.lyricText);
  const [singing, setSinging] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const objectUrlsRef = useRef<string[]>([]);

  const files = useMemo(() => [...VOCAL_FILES, ...customFiles], [customFiles]);

  const sourceRecord = useMemo<Record<number, VocalPadSource>>(() => {
    const record: Record<number, VocalPadSource> = {};
    files.forEach((file, index) => {
      record[index] = {
        url: file.url,
        sampleBpm: file.sampleBpm,
        title: shortNameFor(file),
        custom: customFiles.includes(file),
      };
    });
    return record;
  }, [files, customFiles]);

  const acapellaRef = useRef<AcapellaPlayer | null>(null);
  if (!acapellaRef.current) {
    acapellaRef.current = new AcapellaPlayer(engine, {}, {
      onPadEnded: () => setActiveIndex(null),
    });
  }
  const acapella = acapellaRef.current;

  const hybridRef = useRef<HybridVocalEngine | null>(null);
  if (!hybridRef.current) hybridRef.current = new HybridVocalEngine(engine);
  const hybrid = hybridRef.current;

  useEffect(() => {
    acapella.setSources(sourceRecord);
  }, [sourceRecord, acapella]);

  useEffect(() => {
    acapella.setBpm(bpm);
    hybrid.setBpm(bpm);
  }, [bpm, acapella, hybrid]);

  useEffect(() => {
    acapella.setPitch(pitch);
    hybrid.setPitch(pitch);
  }, [pitch, acapella, hybrid]);

  useEffect(() => {
    acapella.setReverb(reverb / 100);
    hybrid.setReverb(reverb / 100);
  }, [reverb, acapella, hybrid]);

  useEffect(() => {
    const echo = getVocalSettings().echo;
    acapella.setEcho(echo / 100);
    hybrid.setEcho(echo / 100);
  }, [acapella, hybrid]);

  useEffect(() => {
    acapella.setLoop(loop);
  }, [loop, acapella]);

  useEffect(() => {
    updateVocalSettings({ pitch, reverb, loop, lyricText: lyrics });
  }, [pitch, reverb, loop, lyrics]);

  useEffect(
    () =>
      subscribeVocalSettings((settings) => {
        setPitch(settings.pitch);
        setReverb(settings.reverb);
        setLoop(settings.loop);
        setLyrics(settings.lyricText);
      }),
    [],
  );

  useEffect(
    () => () => {
      hybrid.dispose();
      acapella.dispose();
      objectUrlsRef.current.forEach((url) => URL.revokeObjectURL(url));
      objectUrlsRef.current = [];
    },
    [hybrid, acapella],
  );

  const stopAll = () => {
    void engine.unlock();
    hybrid.stopCurrent();
    acapella.stopAll();
    setActiveIndex(null);
    setSinging(false);
    setNotice('⏹ STOP VOCAL: voce e loop fermati');
  };

  const playFile = async (index: number) => {
    void engine.unlock();
    setNotice(null);
    const started = await acapella.playPad(index);
    setActiveIndex(started ? index : null);
  };

  const singOnBeat = async () => {
    void engine.unlock();
    const settings = getVocalSettings();
    setSinging(true);
    try {
      await hybrid.speak({
        text: lyrics.trim() || 'Euphoria',
        mode: 'native',
        voice: settings.voice,
        style: settings.style,
        key: musicalKey,
        bpm,
        loop,
        onEnded: () => setSinging(false),
      });
    } catch {
      setSinging(false);
      setNotice('SING ON BEAT non disponibile: riprova dopo aver attivato l’audio');
    }
  };

  const handleUpload = (file: File | undefined) => {
    if (!file) return;
    const valid = /\.(mp3|wav)$/i.test(file.name) || file.type === 'audio/mpeg' || file.type === 'audio/wav';
    if (!valid) {
      setNotice('Formato non supportato: carica un file .MP3 o .WAV');
      return;
    }
    const url = URL.createObjectURL(file);
    objectUrlsRef.current.push(url);
    const option: VocalFileOption = {
      name: file.name,
      url,
      sampleBpm: parseBpmFromFileName(file.name, bpm),
      label: file.name.replace(/\.[^.]+$/, ''),
    };
    setCustomFiles((prev) => [...prev, option]);
    setFilter('all');
    setNotice(`+ CARICA: "${shortNameFor(option)}" pronto nella griglia`);
  };

  const visible = files
    .map((file, index) => ({ file, index, category: categoryOf(file) }))
    .filter(({ file, category }) => {
      if (filter === 'all') return true;
      if (filter === 'mp3') return /\.mp3$/i.test(file.name);
      return category === filter;
    });

  return (
    <div className={cn('flex flex-row gap-2 h-full min-h-0', className)}>
      {/* ZONA SINISTRA (28%): STOP, FILTRI, CONTROLLI, CARICA. */}
      <div className="w-[28%] shrink-0 flex flex-col gap-1.5 min-h-0 min-w-0">
      {/* STOP sempre in cima, immediato. */}
      <button
        type="button"
        onClick={stopAll}
        className="shrink-0 w-full min-h-9 rounded-lg border-2 border-rose-300/70 bg-rose-600/85 text-white text-xs font-black uppercase tracking-widest inline-flex items-center justify-center gap-1.5 shadow-[0_0_16px_rgba(244,63,94,0.45)] active:scale-[0.98] transition-all"
        aria-label="Ferma immediatamente voce e loop"
      >
        <Square size={12} fill="currentColor" />
        ⏹ STOP VOCAL
      </button>

      {/* Filtri rapidi */}
      <div className="grid grid-cols-4 gap-1 shrink-0" role="tablist" aria-label="Filtra vocali">
        {FILTERS.map((item) => {
          const active = filter === item.id;
          return (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setFilter(item.id)}
              className={cn(
                'min-h-6 rounded-md border text-xs font-black uppercase tracking-wider transition-all active:scale-95 truncate px-0.5',
                active
                  ? 'border-fuchsia-300 bg-fuchsia-500/30 text-white shadow-[0_0_10px_rgba(232,121,249,0.3)]'
                  : 'border-white/12 bg-black/40 text-white/50 hover:text-white/85',
              )}
            >
              {item.label}
            </button>
          );
        })}
      </div>

      {/* Controlli compatti */}
      <div className="shrink-0 rounded-lg border border-white/10 bg-black/40 p-1.5 flex flex-col gap-1">
        <div className="flex items-center gap-1.5 min-w-0">
          <span className="w-9 shrink-0 text-xs font-black uppercase tracking-wider text-white/50">PITCH</span>
          <input
            type="range"
            min={-6}
            max={6}
            step={1}
            value={pitch}
            onChange={(event) => setPitch(Number(event.target.value))}
            className="flex-1 min-w-0 accent-fuchsia-400"
            aria-label="Pitch vocale"
          />
          <span className="w-8 shrink-0 text-right text-xs font-extrabold font-mono text-white/55">
            {pitch > 0 ? '+' : ''}
            {pitch}
          </span>
        </div>
        <div className="flex items-center gap-1.5 min-w-0">
          <span className="w-9 shrink-0 text-xs font-black uppercase tracking-wider text-white/50">REVERB</span>
          <input
            type="range"
            min={0}
            max={100}
            value={reverb}
            onChange={(event) => setReverb(Number(event.target.value))}
            className="flex-1 min-w-0 accent-cyan-400"
            aria-label="Space reverb"
          />
          <span className="w-8 shrink-0 text-right text-xs font-extrabold font-mono text-white/55">{reverb}%</span>
        </div>
        <div className="flex items-center gap-1.5 min-w-0">
          <button
            type="button"
            onClick={() => setLoop((value) => !value)}
            className={cn(
              'flex-1 min-h-6 rounded-md border text-xs font-black uppercase tracking-wider inline-flex items-center justify-center gap-1 active:scale-95',
              loop
                ? 'border-emerald-300 bg-emerald-500/25 text-emerald-100 shadow-[0_0_10px_rgba(16,185,129,0.3)]'
                : 'border-white/15 bg-black/50 text-white/55',
            )}
            aria-pressed={loop}
          >
            <Repeat size={12} />
            LOOP {loop ? 'ON' : 'OFF'}
          </button>
          <span className="shrink-0 text-xs font-extrabold font-mono text-white/30">
            {Math.round(bpm)} BPM · {files.length} FILE
          </span>
        </div>
      </div>

      {/* SING ON BEAT + CARICA */}
      <div className="shrink-0 rounded-lg border border-amber-400/25 bg-amber-500/5 p-1.5 flex flex-col gap-1">
        <div className="flex items-center gap-1 min-w-0">
          <input
            type="text"
            value={lyrics}
            onChange={(event) => setLyrics(event.target.value)}
            placeholder="Testo da cantare…"
            className="flex-1 min-w-0 h-7 rounded-md border border-fuchsia-400/30 bg-black/60 px-1.5 text-xs font-extrabold text-white/90 placeholder:text-white/30 outline-none focus:border-fuchsia-400/70"
            aria-label="Testo per SING ON BEAT"
          />
          <button
            type="button"
            onClick={() => void singOnBeat()}
            className={cn(
              'shrink-0 min-h-7 px-1.5 rounded-md border text-xs font-black uppercase tracking-wider inline-flex items-center gap-1 whitespace-nowrap active:scale-95',
              singing
                ? 'border-emerald-300 bg-emerald-500/25 text-white shadow-[0_0_12px_rgba(16,185,129,0.4)]'
                : 'border-amber-400/50 bg-amber-500/15 text-amber-200',
            )}
          >
            <Sparkles size={12} />
            SING ON BEAT
          </button>
        </div>
        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          className="w-full min-h-6 rounded-md border border-cyan-400/35 bg-cyan-500/10 text-xs font-black uppercase tracking-wider text-cyan-200 inline-flex items-center justify-center gap-1 whitespace-nowrap active:scale-95"
        >
          <Upload size={12} />
          + CARICA MP3 / WAV
        </button>
        <input
          ref={fileInputRef}
          type="file"
          accept=".mp3,.wav,audio/mpeg,audio/wav,audio/x-wav"
          className="hidden"
          onChange={(event) => {
            handleUpload(event.target.files?.[0]);
            event.target.value = '';
          }}
          aria-label="Carica un vocale MP3 o WAV"
        />
      </div>

      </div>

      {/* ZONA DESTRA (72%): griglia completa voci + coriste. */}
      <div className="w-[72%] shrink-0 min-h-0 overflow-y-auto overflow-x-hidden pr-0.5">
        <div className="grid grid-cols-4 gap-1.5 pb-2">
          {visible.map(({ file, index }) => {
            const active = activeIndex === index;
            const color = PAD_COLORS[index % PAD_COLORS.length];
            return (
              <button
                key={`${file.name}-${index}`}
                type="button"
                onClick={() => void playFile(index)}
                className={cn(
                  'relative min-h-[52px] rounded-lg border-2 px-1.5 py-1 text-left transition-all active:scale-[0.97] touch-manipulation',
                  active ? 'text-black active-hardware-blink' : 'text-white/80',
                )}
                style={{
                  borderColor: active ? color : `${color}55`,
                  background: active
                    ? `linear-gradient(160deg, ${color}, ${color}cc)`
                    : `linear-gradient(160deg, ${color}1f, rgba(0,0,0,0.7))`,
                  boxShadow: active ? `0 0 16px ${color}99` : 'inset 0 1px 0 rgba(255,255,255,0.06)',
                  ...(active ? ({ ['--blink-color' as string]: color } as React.CSSProperties) : {}),
                }}
                aria-pressed={active}
                aria-label={`${active ? 'Ferma' : 'Riproduci'} ${shortNameFor(file)}`}
              >
                <span className="flex items-center gap-1 min-w-0">
                  {active ? (
                    <AudioLines size={12} className="shrink-0 animate-pulse" />
                  ) : (
                    <Mic2 size={12} className="shrink-0 opacity-70" />
                  )}
                  <span className="min-w-0 flex-1 block text-xs font-extrabold uppercase tracking-wide leading-tight whitespace-nowrap overflow-hidden text-ellipsis">
                    {shortNameFor(file).split(/\s+/).slice(0, 2).join(' ')}
                  </span>
                </span>
                <span
                  className={cn(
                    'mt-0.5 flex items-center justify-between gap-1 text-xs font-extrabold font-mono uppercase',
                    active ? 'text-black/65' : 'text-white/40',
                  )}
                >
                  <span>{file.sampleBpm} BPM</span>
                  <span>{/\.mp3$/i.test(file.name) ? 'MP3' : 'WAV'}</span>
                </span>
                {active && (
                  <span
                    className="absolute top-1 right-1 h-1.5 w-1.5 rounded-full animate-pulse"
                    style={{ background: '#000', boxShadow: `0 0 6px ${color}` }}
                  />
                )}
              </button>
            );
          })}
        </div>
        {visible.length === 0 && (
          <p className="px-1 py-3 text-center text-xs font-extrabold font-mono text-white/35">
            Nessun file in questa categoria.
          </p>
        )}
        </div>

      {notice && (
        <p className="shrink-0 text-xs font-extrabold font-mono text-cyan-200/75 leading-tight">{notice}</p>
      )}
    </div>
  );
}
