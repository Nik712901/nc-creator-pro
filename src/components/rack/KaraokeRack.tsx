/**
 * Rack KARAOKE VIDEO (compatto): input file/link + player + mini playlist.
 */
import { useKaraoke, type KaraokeMediaKind } from '@/context/KaraokeContext';
import { KaraokePlayer } from '@/components/rack/KaraokePlayer';
import { KaraokeControls } from '@/components/rack/KaraokeControls';

function kindBadge(kind: KaraokeMediaKind): string {
  if (kind === 'youtube') return 'YT';
  if (kind === 'midi') return 'MID';
  if (kind === 'audio') return 'AUD';
  return 'VID';
}

export function KaraokeRack() {
  const { items, currentIndex, select, remove } = useKaraoke();

  return (
    <div className="flex h-full flex-col gap-2">
      <div className="flex items-center justify-between">
        <span className="label-micro">KARAOKE VIDEO</span>
        <span className="label-micro text-white/35">{items.length} PEZZI</span>
      </div>

      <KaraokeControls compact />

      {/* Player */}
      <KaraokePlayer compact className="min-h-0 flex-1" />

      {/* Mini playlist */}
      {items.length > 0 && (
        <div className="nc-scroll max-h-20 shrink-0 overflow-y-auto rounded-md border border-white/10">
          {items.map((item, index) => {
            const active = index === currentIndex;
            return (
              <div
                key={item.id}
                className={`group flex items-center gap-2 px-2 py-1 text-[10px] transition ${
                  active ? 'bg-deckb/15 text-deckb' : 'text-white/60 hover:bg-white/5'
                }`}
              >
                <button type="button" onClick={() => select(index)} className="flex min-w-0 flex-1 items-center gap-1.5 text-left">
                  <span className="truncate">{item.title}</span>
                </button>
                {item.lyrics.length > 0 && (
                  <span className="shrink-0 rounded border border-deckb/40 px-1 text-[7px] font-bold tracking-wider text-deckb">
                    LRC
                  </span>
                )}
                <span className="label-micro shrink-0">{kindBadge(item.mediaKind)}</span>
                <button
                  type="button"
                  onClick={() => remove(item.id)}
                  className="shrink-0 text-white/30 opacity-0 transition hover:text-neon-red group-hover:opacity-100"
                  aria-label="Rimuovi"
                >
                  <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round">
                    <line x1="18" y1="6" x2="6" y2="18" />
                    <line x1="6" y1="6" x2="18" y2="18" />
                  </svg>
                </button>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
