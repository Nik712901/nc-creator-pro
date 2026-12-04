import { Bot, FolderOpen, Library, Sparkles, Star, Wand2 } from 'lucide-react';
import { cn } from '@/utils/cn';

interface AiCopilotBarProps {
  libraryCount: number;
  favoritesCount: number;
  advice?: string;
  onLibrary?: () => void;
  onFavorites?: () => void;
  onFolder?: () => void;
  onSuggest?: () => void;
  className?: string;
}

export default function AiCopilotBar({
  libraryCount,
  favoritesCount,
  advice,
  onLibrary,
  onFavorites,
  onFolder,
  onSuggest,
  className,
}: AiCopilotBarProps) {
  const btn =
    'shrink-0 inline-flex items-center gap-1 h-5 px-1.5 rounded border border-emerald-400/30 bg-emerald-500/10 text-[10px] font-black uppercase tracking-wider text-emerald-200 hover:bg-emerald-500/20 active:scale-95 transition-all leading-none';

  return (
    <div
      className={cn(
        'relative flex items-center gap-2 w-full min-w-0 h-7 px-2 rounded-md border border-emerald-400/35 bg-gradient-to-r from-emerald-500/20 via-emerald-400/10 to-transparent shrink-0 overflow-hidden',
        className,
      )}
    >
      <span className="inline-flex items-center shrink-0 whitespace-nowrap text-[10px] font-black uppercase tracking-widest text-emerald-300">
        <Sparkles size={11} className="text-emerald-300 shrink-0 mr-1" />
        AI CO-PILOT
      </span>
      <span className="flex-1 min-w-0 truncate text-white/90 text-[10px] font-extrabold leading-none">
        <span className="font-mono text-emerald-200">{libraryCount}</span> brani ·{' '}
        <span className="font-mono text-amber-200">⭐ {favoritesCount}</span> preferiti ·{' '}
        <span className="text-emerald-100/85">{advice ?? 'Analisi armonica AI pronta.'}</span>
      </span>
      <div className="hidden md:flex items-center gap-1 shrink-0">
        <button type="button" className={btn} onClick={onLibrary}><Library size={10} /> LIBRERIA</button>
        <button type="button" className={btn} onClick={onFavorites}><Star size={10} /> PREFERITI</button>
        <button type="button" className={btn} onClick={onFolder}><FolderOpen size={10} /> CARTELLA</button>
        <button type="button" className={btn} onClick={onSuggest}><Wand2 size={10} /> SUGGERISCI</button>
      </div>
      <div className="flex md:hidden items-center gap-1 shrink-0">
        <button type="button" className={btn} onClick={onLibrary} aria-label="Libreria"><Library size={10} /></button>
        <button type="button" className={btn} onClick={onFavorites} aria-label="Preferiti"><Star size={10} /></button>
        <button type="button" className={btn} onClick={onFolder} aria-label="Cartella"><FolderOpen size={10} /></button>
        <button type="button" className={btn} onClick={onSuggest} aria-label="Suggerisci"><Wand2 size={10} /></button>
      </div>
      <span className="hidden lg:inline-flex shrink-0 items-center gap-1 whitespace-nowrap text-[10px] font-extrabold font-mono text-emerald-300/80">
        <Bot size={11} />
      </span>
    </div>
  );
}
