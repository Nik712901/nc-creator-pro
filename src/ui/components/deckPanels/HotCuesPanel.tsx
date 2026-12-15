import { useConsole } from '@/ui/store/ConsoleContext';
import type { DeckSide } from '@/ui/types';
import { formatTime } from '@/ui/types';

export default function HotCuesPanel({ side }: { side: DeckSide }) {
  const { decks, toggleHotCue, clearHotCue } = useConsole();
  const hotCues = decks[side].hotCues;

  return (
    <div className="hotcues-panel">
      {hotCues.map((cue, index) => {
        const set = cue !== null && cue !== undefined;
        return (
          <div key={index} className={`hotcue-wrap ${set ? 'is-set' : ''}`}>
            <button
              type="button"
              className={`hotcue-pad ${set ? 'is-set' : ''}`}
              onClick={() => toggleHotCue(side, index)}
              onContextMenu={(event) => {
                event.preventDefault();
                if (set) clearHotCue(side, index);
              }}
              title={set ? 'Click: salta al cue · Tasto destro: cancella' : 'Click: imposta hot cue'}
            >
              <span className="hotcue-num">{index + 1}</span>
              <span className="hotcue-time">{set ? formatTime(cue) : '—'}</span>
            </button>
            {set && (
              <button
                type="button"
                className="hotcue-clear"
                onClick={(event) => {
                  event.stopPropagation();
                  clearHotCue(side, index);
                }}
                aria-label={`Cancella hot cue ${index + 1}`}
                title="Cancella"
              >
                ×
              </button>
            )}
          </div>
        );
      })}
    </div>
  );
}
