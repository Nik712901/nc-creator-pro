import { useEffect, useMemo, useRef, useState } from 'react';
import { Disc3, FileAudio, Music2, Play, Plus, Upload, Video, X } from 'lucide-react';
import { useDJEngine } from '@/context/DJEngineContext';
import { ClubFxEngine, type ClubFxId } from '@/engine/ClubFx';
import { createLibraryTrack, formatDuration } from '@/utils/library';
import { closeDetachedModuleWindow } from '@/utils/detachedWindows';
import { isElectronDesktop, type DetachedModuleId } from '@/utils/detachedWindows';
import PianoSynthBar from '@/components/pro/PianoSynthBar';
import VocalPanel from '@/components/pro/VocalPanel';
import { cn } from '@/utils/cn';
import type { LibraryTrack } from '@/types';

interface DetachedModuleViewProps {
  moduleId: DetachedModuleId;
}

const CLUB_PADS: Array<{ id: ClubFxId; label: string; color: string }> = [
  { id: 'trance-riser', label: 'RISER', color: '#00f3ff' },
  { id: 'house-pump', label: 'PUMP', color: '#f59e0b' },
  { id: 'techno-rumble', label: 'RUMBLE', color: '#10b981' },
  { id: 'euphoria-sweep', label: 'SWEEP', color: '#bc13fe' },
  { id: 'sub-impact', label: 'SUB', color: '#38bdf8' },
  { id: 'white-noise', label: 'NOISE', color: '#e879f9' },
  { id: 'stutter', label: 'STUTTER', color: '#fb7185' },
  { id: 'vinyl-brake', label: 'BRAKE', color: '#a3e635' },
];

const STEMS = [
  { id: 'vocal', label: 'VOCAL', color: '#00f3ff' },
  { id: 'instr', label: 'INSTR', color: '#bc13fe' },
  { id: 'bass', label: 'BASS', color: '#10b981' },
  { id: 'kick', label: 'KICK', color: '#f59e0b' },
] as const;

function WindowShell({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="flex h-full min-h-0 w-full flex-col bg-[#0a0f1d] text-white" data-testid="detached-module">
      <header className="flex h-11 shrink-0 items-center gap-2 border-b border-white/10 bg-black/40 px-2">
        <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br from-spatial-cyan to-spatial-purple text-black">
          <Disc3 size={14} />
        </span>
        <span className="min-w-0 flex-1 truncate text-[11px] font-black uppercase tracking-widest text-white">
          {title}
        </span>
        <button
          type="button"
          onClick={() => closeDetachedModuleWindow()}
          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-white/12 bg-white/5 text-white/60 active:scale-95"
          aria-label="Chiudi finestra"
        >
          <X size={15} />
        </button>
      </header>
      <div className="min-h-0 flex-1 overflow-auto overscroll-contain">{children}</div>
      <footer className="shrink-0 border-t border-white/10 bg-black/30 px-2 py-1 text-[9px] font-bold uppercase tracking-widest text-white/30">
        {isElectronDesktop() ? 'Finestra desktop affiancabile' : 'Finestra modulo'} · DJ.NC.AY v2.0
      </footer>
    </div>
  );
}

function PianoModule() {
  return (
    <div className="min-w-[720px] p-2">
      <PianoSynthBar />
    </div>
  );
}

function VocalsModule() {
  return (
    <div className="p-2">
      <VocalPanel touch />
    </div>
  );
}

function FxStemsModule() {
  const engine = useDJEngine();
  const club = useMemo(() => new ClubFxEngine(engine), [engine]);
  const [stems, setStems] = useState<Record<string, boolean>>({
    vocal: true,
    instr: true,
    bass: true,
    kick: true,
  });

  return (
    <div className="flex flex-col gap-3 p-2.5">
      <section>
        <h3 className="mb-1.5 text-[10px] font-black uppercase tracking-widest text-white/45">
          8 Pad Effetti Club
        </h3>
        <div className="grid grid-cols-4 grid-rows-2 gap-1.5">
          {CLUB_PADS.map((pad) => (
            <button
              key={pad.id}
              type="button"
              onPointerDown={(event) => {
                event.preventDefault();
                void club.play(pad.id);
              }}
              className="flex min-h-[64px] items-center justify-center rounded-xl border text-[9px] font-black uppercase tracking-wider active:scale-95"
              style={{
                borderColor: `${pad.color}77`,
                background: `linear-gradient(160deg, ${pad.color}22, rgba(0,0,0,0.55))`,
                color: pad.color,
              }}
            >
              {pad.label}
            </button>
          ))}
        </div>
      </section>

      <section>
        <h3 className="mb-1.5 text-[10px] font-black uppercase tracking-widest text-white/45">
          Stems Deck A
        </h3>
        <div className="grid grid-cols-4 gap-1.5">
          {STEMS.map((stem) => {
            const active = stems[stem.id];
            return (
              <button
                key={stem.id}
                type="button"
                onClick={() => {
                  const next = !active;
                  if (stem.id === 'vocal') engine.setVocalIsolation('A', next);
                  setStems((current) => ({ ...current, [stem.id]: next }));
                }}
                aria-pressed={active}
                className={cn(
                  'min-h-[54px] rounded-xl border text-[9px] font-black uppercase tracking-wider active:scale-95',
                  active ? 'text-black' : 'border-white/12 bg-white/5 text-white/45',
                )}
                style={active ? { background: stem.color, borderColor: stem.color } : undefined}
              >
                {stem.label}
              </button>
            );
          })}
        </div>
      </section>
    </div>
  );
}

function VideoModule() {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [src, setSrc] = useState<string | null>(null);
  const [name, setName] = useState<string | null>(null);

  useEffect(() => {
    return () => {
      if (src) URL.revokeObjectURL(src);
    };
  }, [src]);

  return (
    <div className="flex h-full min-h-[420px] flex-col gap-2 p-2.5">
      <button
        type="button"
        onClick={() => inputRef.current?.click()}
        className="flex items-center gap-3 rounded-2xl border-2 border-dashed border-fuchsia-400/45 bg-fuchsia-500/[0.07] px-3 py-2.5 text-left active:scale-[0.99]"
      >
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-fuchsia-400 to-violet-600 text-white">
          <Upload size={18} />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-[11px] font-black uppercase tracking-wider text-white">
            Carica video / karaoke
          </span>
          <span className="block truncate text-[9px] font-bold uppercase tracking-widest text-white/40">
            MP4 · WEBM · MOV dal dispositivo
          </span>
        </span>
        <Video size={17} className="shrink-0 text-fuchsia-300" />
      </button>
      <input
        ref={inputRef}
        type="file"
        accept="video/*,.mp4,.webm,.mov"
        className="hidden"
        onChange={(event) => {
          const file = event.target.files?.[0];
          if (!file) return;
          if (src) URL.revokeObjectURL(src);
          setSrc(URL.createObjectURL(file));
          setName(file.name);
          event.target.value = '';
        }}
      />
      <div className="relative min-h-[280px] flex-1 overflow-hidden rounded-2xl border border-white/12 bg-black">
        {src ? (
          <video src={src} controls autoPlay className="h-full w-full object-contain" />
        ) : (
          <div className="flex h-full flex-col items-center justify-center gap-2 text-center">
            <Video size={42} className="text-white/15" />
            <p className="text-xs font-black uppercase tracking-widest text-white/35">
              Video / Karaoke
            </p>
            <p className="text-[10px] text-white/25">Carica un file per iniziare</p>
          </div>
        )}
      </div>
      {name && (
        <p className="truncate text-[10px] font-bold uppercase tracking-wider text-white/40">{name}</p>
      )}
    </div>
  );
}

function LibraryModule() {
  const [tracks, setTracks] = useState<LibraryTrack[]>([]);
  const [preview, setPreview] = useState<{ url: string; title: string } | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    return () => {
      if (preview) URL.revokeObjectURL(preview.url);
    };
  }, [preview]);

  const addFiles = async (files: FileList | null) => {
    const list = Array.from(files ?? []);
    if (list.length === 0) return;
    const parsed = await Promise.all(list.map((file) => createLibraryTrack(file)));
    setTracks((current) => {
      const ids = new Set(current.map((track) => track.id));
      return [...current, ...parsed.filter((track) => !ids.has(track.id))];
    });
  };

  return (
    <div className="flex flex-col gap-2 p-2.5">
      <button
        type="button"
        onClick={() => inputRef.current?.click()}
        className="flex items-center gap-3 rounded-2xl border-2 border-dashed border-spatial-cyan/45 bg-spatial-cyan/[0.07] px-3 py-2.5 text-left active:scale-[0.99]"
      >
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-spatial-cyan to-spatial-purple text-black">
          <Plus size={20} />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-[11px] font-black uppercase tracking-wider text-white">
            Carica MP3 / WAV / VIDEO
          </span>
          <span className="block text-[9px] font-bold uppercase tracking-widest text-white/40">
            Dal dispositivo · Android, iPad, PC
          </span>
        </span>
        <Music2 size={17} className="shrink-0 text-spatial-cyan" />
      </button>
      <input
        ref={inputRef}
        type="file"
        accept="audio/*,video/*,.mp3,.wav,.flac,.m4a,.ogg,.mp4"
        multiple
        className="hidden"
        onChange={(event) => {
          void addFiles(event.target.files);
          event.target.value = '';
        }}
      />

      {preview && (
        <div className="rounded-xl border border-spatial-cyan/35 bg-black/50 p-2">
          <p className="mb-1 truncate text-[10px] font-black uppercase tracking-wider text-spatial-cyan">
            {preview.title}
          </p>
          <audio src={preview.url} controls autoPlay className="w-full" />
        </div>
      )}

      <div className="space-y-1">
        {tracks.length === 0 ? (
          <div className="flex flex-col items-center gap-1 py-10 text-center">
            <FileAudio size={34} className="text-white/15" />
            <p className="text-[10px] font-black uppercase tracking-widest text-white/35">
              Libreria vuota
            </p>
            <p className="text-[10px] text-white/25">Aggiungi i tuoi brani con il pulsante +</p>
          </div>
        ) : (
          tracks.map((track) => (
            <button
              key={track.id}
              type="button"
              onClick={() => {
                if (preview) URL.revokeObjectURL(preview.url);
                setPreview({ url: URL.createObjectURL(track.file), title: track.title });
              }}
              className="flex w-full items-center gap-2 rounded-xl border border-white/10 bg-white/[0.03] px-2.5 py-2 text-left active:scale-[0.99]"
            >
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-spatial-cyan/15 text-spatial-cyan">
                <Play size={13} />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-xs font-extrabold text-white">{track.title}</span>
                <span className="block truncate text-[10px] text-white/40">
                  {track.artist} · {track.bpm.toFixed(0)} BPM · {track.key} · {formatDuration(track.duration)}
                </span>
              </span>
            </button>
          ))
        )}
      </div>
    </div>
  );
}

const TITLES: Record<DetachedModuleId, string> = {
  piano: '🎹 Pianoforte / Synth',
  vocals: '🎤 Vocali 1-Touch',
  fx: '🎛️ Effetti & Stems',
  video: '📺 Video / Karaoke',
  library: '📁 Libreria Brani',
};

/** Vista standalone usata dalle finestre figlie Electron / popup web. */
export default function DetachedModuleView({ moduleId }: DetachedModuleViewProps) {
  return (
    <div className="app-shell">
      <WindowShell title={TITLES[moduleId] ?? 'DJ.NC.AY'}>
        {moduleId === 'piano' && <PianoModule />}
        {moduleId === 'vocals' && <VocalsModule />}
        {moduleId === 'fx' && <FxStemsModule />}
        {moduleId === 'video' && <VideoModule />}
        {moduleId === 'library' && <LibraryModule />}
      </WindowShell>
    </div>
  );
}
