import { useEffect, useState } from 'react';
import { Timer, Flag } from 'lucide-react';
import Modal from '@/components/common/Modal';
import { cn } from '@/utils/cn';
import type { DeckKey, POI } from '@/types';

interface BpmPoiEditorProps {
  open: boolean;
  deckKey: DeckKey;
  bpm: number;
  onClose: () => void;
  onSave: (deckKey: DeckKey, bpm: number, pois: POI[]) => void;
}

const POI_LIST: { id: POI['id']; label: string; color: string }[] = [
  { id: 'intro', label: 'Intro', color: '#00f3ff' },
  { id: 'verse', label: 'Strofa', color: '#bc13fe' },
  { id: 'chorus', label: 'Ritornello', color: '#10b981' },
  { id: 'drop', label: 'Drop', color: '#f59e0b' },
];

const BEATS = 16;

/** Editor BPM, griglia battiti e gestione POI (Intro / Strofa / Ritornello / Drop). */
export default function BpmPoiEditor({ open, deckKey, bpm, onClose, onSave }: BpmPoiEditorProps) {
  const [bpmValue, setBpmValue] = useState(bpm);
  const [taps, setTaps] = useState<number[]>([]);
  const [pois, setPois] = useState<POI[]>([
    { id: 'intro', label: 'Intro', beat: 0, enabled: true },
    { id: 'verse', label: 'Strofa', beat: 16, enabled: true },
    { id: 'chorus', label: 'Ritornello', beat: 32, enabled: true },
    { id: 'drop', label: 'Drop', beat: 48, enabled: false },
  ]);
  const [selectedPoiId] = useState<POI['id']>('drop');

  useEffect(() => {
    if (open) {
      setBpmValue(bpm);
      setTaps([]);
    }
  }, [open, bpm]);

  const handleTap = () => {
    const now = Date.now();
    setTaps((prev) => [...prev.slice(-7), now]);
  };

  const tapBpm = (() => {
    const recent = taps.slice(-2);
    if (recent.length < 2) return bpmValue;
    const delta = (recent[1] - recent[0]) / 1000;
    const interval = Math.max(0.05, delta);
    return Math.round((60 / interval) * 10) / 10;
  })();

  const commitBpm = (next: number) => {
    const clamped = Math.max(40, Math.min(240, next));
    setBpmValue(clamped);
    return clamped;
  };

  const handleSave = () => {
    onSave(deckKey, bpmValue, pois);
    onClose();
  };

  const updatePoi = (id: POI['id'], patch: Partial<POI>) => {
    setPois((prev) => prev.map((poi) => (poi.id === id ? { ...poi, ...patch } : poi)));
  };

  const handleGridSelect = (beat: number) => {
    const poi = pois.find((item) => item.id === selectedPoiId);
    if (!poi) return;
    updatePoi(poi.id, { beat });
  };

  return (
    <Modal open={open} onClose={onClose} title={`BPM / POI · Deck ${deckKey}`}>
      <div className="flex flex-col gap-3">
        {/* BPM */}
        <div className="rounded-md border border-white/10 bg-black/40 p-2 flex flex-col gap-1.5">
          <span className="flex items-center gap-1 text-xs font-extrabold uppercase tracking-wider text-white/50">
            <Timer size={12} className="text-spatial-cyan" />
            Tempo
          </span>
          <div className="flex items-center gap-2">
            <input
              type="number"
              min={40}
              max={240}
              value={bpmValue}
              onChange={(e) => setBpmValue(Number(e.target.value) || 40)}
              className="w-20 h-8 rounded-md bg-black/60 border border-white/15 text-white font-mono text-[11px] text-center outline-none focus:border-spatial-cyan/60"
              aria-label="BPM deck"
            />
            <span className="text-xs font-extrabold font-mono text-white/50 uppercase">BPM</span>
            <div className="flex gap-1 ml-auto">
              <button
                type="button"
                onClick={() => commitBpm(bpmValue / 2)}
                className="h-7 px-2 rounded-md text-xs font-extrabold uppercase tracking-wider text-white/70 border border-white/15 bg-white/5 hover:text-white/90 active:scale-95 transition-all"
                aria-label="Sottopasso BPM"
              >
                /2
              </button>
              <button
                type="button"
                onClick={() => commitBpm(bpmValue * 2)}
                className="h-7 px-2 rounded-md text-xs font-extrabold uppercase tracking-wider text-white/70 border border-white/15 bg-white/5 hover:text-white/90 active:scale-95 transition-all"
                aria-label="Doppio BPM"
              >
                x2
              </button>
              <button
                type="button"
                onClick={handleTap}
                className="h-7 px-2 rounded-md text-xs font-extrabold uppercase tracking-wider text-spatial-cyan border border-spatial-cyan/40 bg-spatial-cyan/10 hover:bg-spatial-cyan/20 active:scale-95 transition-all"
                aria-label="TAP Tempo"
              >
                TAP {taps.length > 1 ? tapBpm.toFixed(1) : ''}
              </button>
            </div>
          </div>
        </div>

        {/* Griglia battiti */}
        <div className="rounded-md border border-white/10 bg-black/40 p-2">
          <span className="text-xs font-extrabold uppercase tracking-wider text-white/50">Griglia Battiti</span>
          <div className="mt-1.5 grid grid-cols-8 gap-1">
            {Array.from({ length: BEATS }, (_, index) => (
              <button
                key={index}
                type="button"
                onClick={() => handleGridSelect(index)}
                className={cn(
                  'h-5 rounded-sm border text-xs font-extrabold font-mono flex items-center justify-center transition-all active:scale-95',
                  index === (pois.find((p) => p.id === selectedPoiId)?.beat ?? -1)
                    ? 'border-spatial-cyan/70 bg-spatial-cyan/20 text-spatial-cyan'
                    : index % 4 === 0
                      ? 'border-spatial-cyan/40 text-spatial-cyan'
                      : 'border-white/10 text-white/50 hover:text-white/80',
                )}
              >
                {index + 1}
              </button>
            ))}
          </div>
        </div>

        {/* POI */}
        <div className="rounded-md border border-white/10 bg-black/40 p-2 flex flex-col gap-1.5">
          <span className="flex items-center gap-1 text-xs font-extrabold uppercase tracking-wider text-white/50">
            <Flag size={12} className="text-amber-400" />
            Punti di Interesse
          </span>
          <div className="flex flex-col gap-1">
            {POI_LIST.map((poi) => (
              <div key={poi.id} className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => updatePoi(poi.id, { enabled: !pois.find((p) => p.id === poi.id)?.enabled })}
                  className={cn(
                    'w-6 h-5 rounded text-xs font-black border transition-all active:scale-95',
                    pois.find((p) => p.id === poi.id)?.enabled
                      ? 'text-black border-transparent'
                      : 'text-white/40 border-white/15 bg-white/5',
                  )}
                  style={{
                    background: pois.find((p) => p.id === poi.id)?.enabled ? poi.color : undefined,
                  }}
                  aria-label={`Attiva POI ${poi.label}`}
                  aria-pressed={pois.find((p) => p.id === poi.id)?.enabled}
                >
                  {poi.id === 'intro' ? 'IN' : poi.id === 'verse' ? 'ST' : poi.id === 'chorus' ? 'CH' : 'DR'}
                </button>
                <span className="text-xs font-extrabold uppercase tracking-wider" style={{ color: poi.color }}>
                  {poi.label}
                </span>
                <input
                  type="number"
                  min={0}
                  max={BEATS}
                  value={pois.find((p) => p.id === poi.id)?.beat ?? 0}
                  onChange={(e) => updatePoi(poi.id, { beat: Math.max(0, Number(e.target.value) || 0) })}
                  className="w-12 h-5 rounded bg-black/60 border border-white/15 text-white font-mono text-xs font-extrabold text-center outline-none focus:border-spatial-cyan/60"
                  aria-label={`Beat punto di interesse ${poi.label}`}
                />
                <span className="text-xs font-extrabold font-mono text-white/35">beat</span>
              </div>
            ))}
          </div>
        </div>

        <div className="flex items-center justify-end gap-2 pt-1">
          <button
            type="button"
            onClick={onClose}
            className="px-3 py-1.5 rounded-md text-xs font-extrabold uppercase tracking-wider text-white/60 border border-white/15 bg-white/5 hover:text-white/90 active:scale-95 transition-all"
          >
            Annulla
          </button>
          <button
            type="button"
            onClick={handleSave}
            className="px-3 py-1.5 rounded-md text-xs font-extrabold uppercase tracking-wider text-black bg-spatial-cyan hover:bg-spatial-cyan/90 active:scale-95 transition-all"
          >
            Salva BPM/POI
          </button>
        </div>
      </div>
    </Modal>
  );
}
