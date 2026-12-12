import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { cn } from '@/utils/cn';
import { applyDockInsets } from '@/utils/dockInsets';

export type ConsoleSide = 'left' | 'right' | 'top' | 'bottom';

export interface ConsoleDock {
  title: string;
  content: ReactNode;
  onDetach?: () => void;
  /** Classe extra sul pannello (es. larghezza/altezza custom). */
  panelClassName?: string;
}

interface ConsoleStageProps {
  /** Consolle centrale: Deck A + Mixer + Deck B + waveform/browser. */
  children: ReactNode;
  docks: Record<ConsoleSide, ConsoleDock>;
  open: Record<ConsoleSide, boolean>;
  onToggle: (side: ConsoleSide) => void;
  onClose: (side: ConsoleSide) => void;
  labels: Record<ConsoleSide, string>;
  /** Larghezza minima confortevole dei pannelli laterali (default 280px). */
  sideWidth?: number;
  /** Altezza dei pannelli superiore/inferiore. */
  edgeHeight?: number;
  /** Dimensioni di progetto della consolle (scalate in modo uniforme). */
  designWidth?: number;
  designHeight?: number;
  className?: string;
}

/** I 4 lati, in ordine di rendering. */
const SIDES: ConsoleSide[] = ['left', 'right', 'top', 'bottom'];

const MIN_SIDE_W = 280;
const MAX_SIDE_W = 420;
const DEFAULT_EDGE_H = 236;
const DEFAULT_DESIGN_W = 1640;
const DEFAULT_DESIGN_H = 1000;

function clamp(value: number, min: number, max: number) {
  return Math.max(min, Math.min(max, value));
}

/**
 * Regia a 4 lati che si aprono realmente VERSO L'ESTERNO.
 *
 * - Electron: `applyDockInsets` allarga la BrowserWindow della misura esatta
 *   del pannello (x verso sinistra per il lato sinistro, larghezza verso
 *   destra per il destro, altezza in alto/in basso per gli altri due).
 *   Il blocco centrale (Deck A + Mixer + Deck B) resta sempre alla stessa
 *   dimensione: la finestra cresce, la consolle no.
 * - Web (localhost / Vercel): la finestra non può crescere, quindi il blocco
 *   centrale viene scalato in modo proporzionale (uniforme, mai deformato)
 *   dentro lo spazio rimasto. I pannelli laterali mantengono sempre una
 *   larghezza minima di 280px e i testi non vengono mai tagliati.
 */
export default function ConsoleStage({
  children,
  docks,
  open,
  onToggle,
  onClose,
  labels,
  sideWidth,
  edgeHeight = DEFAULT_EDGE_H,
  designWidth = DEFAULT_DESIGN_W,
  designHeight = DEFAULT_DESIGN_H,
  className,
}: ConsoleStageProps) {
  const stageRef = useRef<HTMLDivElement>(null);
  const [stage, setStage] = useState({ w: 0, h: 0 });

  const resolvedSideW =
    sideWidth ?? clamp(Math.round(designWidth * 0.21), MIN_SIDE_W, MAX_SIDE_W);
  const resolvedEdgeH = edgeHeight;

  // Misura lo stage (ResizeObserver: funziona anche quando Electron allarga
  // fisicamente la finestra).
  useLayoutEffect(() => {
    const el = stageRef.current;
    if (!el) return;
    const measure = () => {
      const rect = el.getBoundingClientRect();
      setStage((prev) =>
        Math.abs(prev.w - rect.width) < 0.5 && Math.abs(prev.h - rect.height) < 0.5
          ? prev
          : { w: rect.width, h: rect.height },
      );
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  // Desktop nativo: dilata/ripristina i bordi reali della finestra.
  useEffect(() => {
    applyDockInsets({
      left: open.left ? resolvedSideW : 0,
      right: open.right ? resolvedSideW : 0,
      top: open.top ? resolvedEdgeH : 0,
      bottom: open.bottom ? resolvedEdgeH : 0,
    });
  }, [open.left, open.right, open.top, open.bottom, resolvedSideW, resolvedEdgeH]);

  useEffect(
    () => () => applyDockInsets({ left: 0, right: 0, top: 0, bottom: 0 }),
    [],
  );

  const leftInset = open.left ? resolvedSideW : 0;
  const rightInset = open.right ? resolvedSideW : 0;
  const topInset = open.top ? resolvedEdgeH : 0;
  const bottomInset = open.bottom ? resolvedEdgeH : 0;

  const availableW = Math.max(1, stage.w - leftInset - rightInset);
  const availableH = Math.max(1, stage.h - topInset - bottomInset);
  // Scala uniforme: la consolle ha una dimensione di progetto fissa e viene
  // sempre scalata in modo proporzionale (mai deformata, mai tagliata).
  const scale =
    stage.w > 0 && stage.h > 0
      ? clamp(Math.min(availableW / designWidth, availableH / designHeight), 0.2, 1)
      : 1;
  const shiftX = (leftInset - rightInset) / 2;
  const shiftY = (topInset - bottomInset) / 2;

  const handleToggle = useCallback((side: ConsoleSide) => onToggle(side), [onToggle]);

  return (
    <div
      ref={stageRef}
      className={cn('console-stage relative h-full w-full min-h-0 min-w-0 overflow-hidden', className)}
      data-console-stage
      data-open-left={open.left || undefined}
      data-open-right={open.right || undefined}
      data-open-top={open.top || undefined}
      data-open-bottom={open.bottom || undefined}
      data-console-scale={scale.toFixed(3)}
    >
      {/* Piano d'appoggio studio (solo estetica, resta dietro la consolle). */}
      <div className="console-stage-floor pointer-events-none absolute inset-0" aria-hidden />

      <div className="console-stage-core-wrap absolute inset-0 flex items-center justify-center">
        <div
          data-core-frame
          className="console-stage-core relative"
          style={{
            width: designWidth,
            height: designHeight,
            transform: `translate3d(${shiftX}px, ${shiftY}px, 0) scale(${scale})`,
          }}
        >
          {children}
        </div>
      </div>

      {SIDES.map((side) => {
        const dock = docks[side];
        const isOpen = open[side];
        if (!isOpen) return null;
        const isVertical = side === 'left' || side === 'right';
        const style = isVertical
          ? {
              width: resolvedSideW,
              top: topInset,
              bottom: bottomInset,
            }
          : {
              height: resolvedEdgeH,
              left: leftInset,
              right: rightInset,
            };
        return (
          <aside
            key={side}
            data-dock={side}
            data-dock-open
            className={cn('console-dock', `console-dock-${side}`, dock.panelClassName)}
            style={style}
          >
            <div className="console-dock-header flex shrink-0 items-center gap-2 px-3 py-2">
              <span className="min-w-0 flex-1 break-words text-[9px] font-black uppercase leading-[1.25] tracking-[0.1em] text-white/70 line-clamp-2">
                {dock.title}
              </span>
              {dock.onDetach && (
                <button
                  type="button"
                  onClick={dock.onDetach}
                  className="console-dock-btn"
                  aria-label={`Stacca finestra ${dock.title}`}
                  title="Stacca finestra"
                >
                  ↗
                </button>
              )}
              <button
                type="button"
                onClick={() => onClose(side)}
                className="console-dock-btn"
                aria-label={`Chiudi ${dock.title}`}
                title="Chiudi pannello"
              >
                ✕
              </button>
            </div>
            <div className="console-dock-body min-h-0 flex-1 overflow-auto">{dock.content}</div>
          </aside>
        );
      })}

      {SIDES.map((side) =>
        open[side] ? null : (
          <button
            key={`handle-${side}`}
            type="button"
            data-dock-handle={side}
            onClick={() => handleToggle(side)}
            className={cn('console-dock-handle', `console-dock-handle-${side}`)}
            aria-label={labels[side]}
            title={labels[side]}
          >
            <span aria-hidden>↗</span>
            <span className="truncate">{labels[side]}</span>
          </button>
        ),
      )}
    </div>
  );
}
