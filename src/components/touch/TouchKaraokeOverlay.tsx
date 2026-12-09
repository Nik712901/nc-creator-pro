import { useCallback, useEffect, useRef, useState } from 'react';
import { Maximize2, Minimize2, Mic, Upload, X } from 'lucide-react';
import VideoDeckScreen from '@/components/pro/VideoDeckScreen';
import { DECK_ACCENTS } from '@/components/pro/ProMixer';
import { getLiveVocalFx, VOICE_PRESETS, type VoicePresetId } from '@/engine/LiveVocalFx';
import { cn } from '@/utils/cn';
import type { DJEngine } from '@/engine/DJEngine';
import type { DeckKey, DeckTrack, ProDeckState } from '@/types';

interface TouchKaraokeOverlayProps {
  open: boolean;
  onClose: () => void;
  engine: DJEngine;
  deckKeys: DeckKey[];
  states: Record<DeckKey, ProDeckState>;
  tracks: Record<DeckKey, DeckTrack | null>;
  bpmFor: (deckKey: DeckKey) => number;
  videoUrls: Record<DeckKey, string | null>;
  musicalKey: string;
  onLoadFile?: (deckKey: DeckKey, file: File) => void;
}

/**
 * Schermata KARAOKE dedicata a 2 schermi per tablet/smartphone.
 * Video universale (MP4/WebM/MOV), Auto-Tune live e voice changer reali,
 * pulsante ⛶ fullscreen nativo.
 */
export default function TouchKaraokeOverlay({
  open,
  onClose,
  engine,
  deckKeys,
  states,
  tracks,
  bpmFor,
  videoUrls,
  musicalKey,
  onLoadFile,
}: TouchKaraokeOverlayProps) {
  const pair = deckKeys.slice(0, 2);
  const containerRef = useRef<HTMLDivElement>(null);
  const fileRefA = useRef<HTMLInputElement>(null);
  const fileRefB = useRef<HTMLInputElement>(null);
  const [autoTune, setAutoTune] = useState(true);
  const [preset, setPreset] = useState<VoicePresetId>('natural');
  const [micLive, setMicLive] = useState(false);
  const [micBusy, setMicBusy] = useState(false);
  const [micError, setMicError] = useState<string | null>(null);
  const [level, setLevel] = useState(0);
  const [note, setNote] = useState<{ detected: string | null; target: string | null }>({ detected: null, target: null });
  const [positions, setPositions] = useState<Record<DeckKey, number>>({ A: 0, B: 0, C: 0, D: 0 });
  const [isFullscreen, setIsFullscreen] = useState(false);

  const live = getLiveVocalFx(engine);

  useEffect(() => {
    live.setAutoTune(autoTune);
  }, [live, autoTune]);

  useEffect(() => {
    live.setPreset(preset);
  }, [live, preset]);

  useEffect(() => {
    live.setScale(musicalKey);
  }, [live, musicalKey]);

  useEffect(() => {
    if (!open) return;
    const id = window.setInterval(() => {
      setPositions({
        A: engine.getPosition('A'),
        B: engine.getPosition('B'),
        C: engine.getPosition('C'),
        D: engine.getPosition('D'),
      });
    }, 200);
    return () => window.clearInterval(id);
  }, [open, engine]);

  useEffect(() => {
    if (!micLive) {
      setLevel(0);
      setNote({ detected: null, target: null });
      return;
    }
    const id = window.setInterval(() => {
      const snap = live.getSnapshot();
      setLevel(snap.level);
      setNote({ detected: snap.detectedNote, target: snap.targetNote });
    }, 100);
    return () => window.clearInterval(id);
  }, [micLive, live]);

  useEffect(() => {
    const onChange = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', onChange);
    document.addEventListener('webkitfullscreenchange', onChange as EventListener);
    return () => {
      document.removeEventListener('fullscreenchange', onChange);
      document.removeEventListener('webkitfullscreenchange', onChange as EventListener);
    };
  }, []);

  const toggleMic = useCallback(async () => {
    if (micLive) {
      live.stop();
      setMicLive(false);
      setMicError(null);
      return;
    }
    setMicBusy(true);
    setMicError(null);
    live.setAutoTune(autoTune);
    live.setPreset(preset);
    live.setScale(musicalKey);
    const ok = await live.start();
    setMicBusy(false);
    setMicLive(ok);
    if (!ok) setMicError(live.error);
  }, [micLive, live, autoTune, preset, musicalKey]);

  const toggleFullscreen = useCallback(async () => {
    try {
      if (document.fullscreenElement) {
        await document.exitFullscreen();
      } else {
        await containerRef.current?.requestFullscreen();
      }
    } catch {
      /* Fullscreen non disponibile (iOS): resta a schermo intero CSS. */
    }
  }, []);

  if (!open) return null;

  const openVideoOut = () => window.dispatchEvent(new Event('nc:open-video-out'));

  return (
    <div
      ref={containerRef}
      className="fixed inset-0 z-[150] flex min-h-0 flex-col gap-1.5 overflow-y-auto bg-[#050914] p-1.5 pb-2 text-white"
      data-testid="touch-karaoke"
    >
      <header className="flex shrink-0 flex-wrap items-center gap-1.5 rounded-xl border border-amber-300/30 bg-black/50 px-2 py-1.5">
        <span className="text-sm font-black uppercase tracking-widest text-amber-200">📺 KARAOKE</span>
        <span className="rounded border border-white/15 bg-white/5 px-1.5 py-0.5 font-mono text-[9px] font-bold text-white/55">
          {musicalKey}
        </span>
        <div className="ml-auto flex items-center gap-1">
          <button
            type="button"
            onClick={() => void toggleMic()}
            disabled={micBusy}
            className={cn(
              'flex h-9 items-center gap-1 rounded-lg border px-2 text-[9px] font-black uppercase tracking-wider active:scale-95 disabled:opacity-50',
              micLive ? 'border-rose-300 bg-rose-500 text-white' : 'border-emerald-300 bg-emerald-400 text-black',
            )}
          >
            <Mic size={13} />
            {micBusy ? '…' : micLive ? 'MIC STOP' : 'MIC ON'}
          </button>
          <button
            type="button"
            onClick={() => void toggleFullscreen()}
            className="flex h-9 items-center gap-1 rounded-lg border border-white/15 bg-white/5 px-2 text-[9px] font-black uppercase tracking-wider text-white/70 active:scale-95"
            aria-label="Fullscreen Karaoke"
          >
            {isFullscreen ? <Minimize2 size={14} /> : <Maximize2 size={14} />}
            {isFullscreen ? 'EXIT' : 'FULL'}
          </button>
          <button
            type="button"
            onClick={() => {
              if (micLive) live.stop();
              setMicLive(false);
              onClose();
            }}
            className="flex h-9 w-9 items-center justify-center rounded-lg border border-white/15 bg-white/5 text-white/70 active:scale-95"
            aria-label="Chiudi Karaoke"
          >
            <X size={16} />
          </button>
        </div>
        {micError && (
          <p className="w-full text-[9px] font-bold leading-tight text-rose-300">{micError}</p>
        )}
      </header>

      <div className="flex shrink-0 items-center gap-1.5 rounded-xl border border-white/10 bg-black/40 px-2 py-1.5">
        <button
          type="button"
          onClick={() => setAutoTune((value) => !value)}
          aria-pressed={autoTune}
          className={cn(
            'flex h-9 shrink-0 items-center gap-1 rounded-lg border px-2 text-[9px] font-black uppercase tracking-wider active:scale-95',
            autoTune ? 'border-fuchsia-300 bg-fuchsia-400 text-black' : 'border-white/15 bg-white/5 text-white/55',
          )}
        >
          AUTO-TUNE {autoTune ? 'ON' : 'OFF'}
        </button>
        <div className="h-2 w-16 shrink-0 overflow-hidden rounded-full border border-white/10 bg-black/50">
          <div
            className="h-full rounded-full transition-[width] duration-75"
            style={{ width: `${Math.round(level * 100)}%`, background: 'linear-gradient(90deg,#22c55e,#facc15,#ef4444)' }}
          />
        </div>
        <span className="shrink-0 font-mono text-[9px] text-white/55">
          {micLive ? (note.detected ? `${note.detected}${note.target ? `→${note.target}` : ''}` : '…') : 'mic off'}
        </span>
        <div className="ml-auto flex min-w-0 gap-1 overflow-x-auto">
          {VOICE_PRESETS.map((option) => (
            <button
              key={option.id}
              type="button"
              onClick={() => setPreset(option.id)}
              aria-pressed={preset === option.id}
              className={cn(
                'flex h-9 shrink-0 items-center gap-1 rounded-lg border px-2 text-[9px] font-black uppercase tracking-wide active:scale-95',
                preset === option.id
                  ? 'border-cyan-300 bg-cyan-300 text-black'
                  : 'border-white/10 bg-white/5 text-white/60',
              )}
            >
              <span aria-hidden="true">{option.emoji}</span>
              {option.label}
            </button>
          ))}
        </div>
      </div>

      <div className="grid min-h-0 flex-1 grid-cols-1 gap-1.5 sm:grid-cols-2">
        {pair.map((deckKey) => (
          <VideoDeckScreen
            key={deckKey}
            deckKey={deckKey}
            accent={DECK_ACCENTS[deckKey]}
            title={tracks[deckKey]?.title ?? null}
            artist={null}
            bpm={bpmFor(deckKey)}
            isPlaying={states[deckKey].isPlaying}
            position={positions[deckKey]}
            duration={tracks[deckKey]?.duration ?? engine.getDuration(deckKey)}
            mediaSrc={videoUrls[deckKey]}
            onOpenExternal={openVideoOut}
            className="min-h-[220px]"
          />
        ))}
      </div>

      <div className="grid shrink-0 grid-cols-2 gap-1.5">
        {pair.map((deckKey, index) => (
          <div key={`load-${deckKey}`} className="flex items-center gap-1.5 rounded-xl border border-white/10 bg-black/40 px-2 py-1.5">
            <span className="text-[10px] font-black text-white/50">DECK {deckKey}</span>
            <button
              type="button"
              onClick={() => (index === 0 ? fileRefA.current : fileRefB.current)?.click()}
              className="ml-auto flex h-8 items-center gap-1 rounded-lg border border-spatial-cyan/40 bg-spatial-cyan/10 px-2 text-[9px] font-black uppercase tracking-wider text-spatial-cyan active:scale-95"
            >
              <Upload size={12} />
              CARICA VIDEO
            </button>
            <input
              ref={index === 0 ? fileRefA : fileRefB}
              type="file"
              accept="video/*,.mp4,.mov,.m4v,.webm,.mkv,.avi,audio/*,.mp3,.wav,.m4a,.aac,.flac,.ogg"
              className="hidden"
              onChange={(event) => {
                const file = event.target.files?.[0];
                if (file && onLoadFile) onLoadFile(deckKey, file);
                event.target.value = '';
              }}
            />
          </div>
        ))}
      </div>
    </div>
  );
}
