import { MonitorPlay, Disc3 } from 'lucide-react';
import { cn } from '@/utils/cn';

interface VideoMonitorProps {
  title: string | null;
  className?: string;
}

export default function VideoMonitor({ title, className }: VideoMonitorProps) {
  return (
    <div className={cn('deck-slot flex flex-col gap-1 p-2 min-h-0', className)}>
      <div className="flex items-center justify-between shrink-0">
        <span className="flex items-center gap-1 text-xs font-extrabold uppercase tracking-widest text-white/60">
          <MonitorPlay size={12} className="text-spatial-cyan" />
          Video / Karaoke
        </span>
        <span className="flex items-center gap-1 text-xs font-extrabold font-mono text-red-400/80">
          <span className="w-1.5 h-1.5 rounded-full bg-red-500 animate-pulse" />
          OUT
        </span>
      </div>

      <div className="flex-1 min-h-[64px] relative rounded-md border border-white/10 bg-black overflow-hidden">
        <div
          className="absolute inset-0 opacity-60"
          style={{
            background:
              'radial-gradient(circle at 30% 20%, rgba(0,243,255,0.25), transparent 55%), radial-gradient(circle at 75% 75%, rgba(188,19,254,0.28), transparent 55%)',
          }}
        />
        <div
          className="absolute inset-0 opacity-20"
          style={{
            background: 'repeating-linear-gradient(0deg, rgba(255,255,255,0.16) 0px, rgba(255,255,255,0.16) 1px, transparent 1px, transparent 3px)',
          }}
        />
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-1 px-2 text-center">
          <Disc3 size={20} className="text-white/35" />
          <span className="text-xs font-extrabold text-white/50 leading-tight line-clamp-2">{title ?? 'Nessun video caricato'}</span>
        </div>
        <span className="absolute left-1.5 top-1.5 text-xs font-extrabold font-mono text-white/40">1080p</span>
        <span className="absolute right-1.5 bottom-1.5 text-xs font-extrabold font-mono text-white/40">STEREO</span>
      </div>
    </div>
  );
}
