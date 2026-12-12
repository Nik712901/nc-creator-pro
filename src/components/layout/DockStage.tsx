import { useCallback, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { cn } from '@/utils/cn';
import { applyDockInsets } from '@/utils/dockInsets';

export type DockSide = 'left' | 'right' | 'top' | 'bottom';

type StageVariant = 'regia' | 'overlay' | 'sheet';

interface DockStageProps {
  /** regia = desktop fisso e centrato, overlay = tablet, sheet = smartphone. */
  variant?: StageVariant;
  /** Consolle centrale: non viene mai compressa dai dock. */
  core: ReactNode;
  dockLeft: ReactNode;
  dockRight: ReactNode;
  dockTop: ReactNode;
  dockBottom: ReactNode;
  open: Record<DockSide, boolean>;
  onToggle: (side: DockSide) => void;
  labels: Record<DockSide, string>;
}

/** Dimensione base della consolle: scala uniforme, mai deformata. */
export const CORE_W = 1120;
export const CORE_H = 560;
export const DOCK_SIDE_W = 300;
export const DOCK_EDGE_H = 230;

function clamp(value: number, min: number, max: number) {
  return Math.max(min, Math.min(max, value));
}

/**
 * Regia a 4 lati: la consolle centrale resta ferma, i dock scorrono
 * verso l'esterno (translate3d) senza comprimere deck e mixer.
 * Su Electron i bordi della finestra vengono allargati via IPC; sul Web la
 * consolle viene scalata in modo uniforme dentro lo spazio rimasto, con i
 * pannelli laterali sempre larghi almeno 280px.
 */
export default function DockStage({
  variant = 'regia',
  core,
  dockLeft,
  dockRight,
  dockTop,
  dockBottom,
  open,
  onToggle,
  labels,
}: DockStageProps) {
  const stageRef = useRef<HTMLDivElement>(null);
  const [stage, setStage] = useState({ w: 0, h: 0 });
  const isRegia = variant === 'regia';
  const isSheet = variant === 'sheet';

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

  // Desktop nativo: allarga/stringe i bordi reali della finestra.
  useEffect(() => {
    if (variant !== 'regia') return;
    applyDockInsets({
      left: open.left ? DOCK_SIDE_W : 0,
      right: open.right ? DOCK_SIDE_W : 0,
      top: open.top ? DOCK_EDGE_H : 0,
      bottom: open.bottom ? DOCK_EDGE_H : 0,
    });
  }, [variant, open.left, open.right, open.top, open.bottom]);

  // Rilascia la finestra quando la Regia viene smontata.
  useEffect(() => {
    if (variant !== 'regia') return;
    return () => applyDockInsets({ left: 0, right: 0, top: 0, bottom: 0 });
  }, [variant]);

  const toggle = useCallback((side: DockSide) => onToggle(side), [onToggle]);

  const handle = (side: DockSide) => {
    if (open[side] || isSheet) return null;
    return (
      <button
        key={side}
        type="button"
        data-dock-handle={side}
        onClick={() => toggle(side)}
        className={cn('regia-handle', `regia-handle-${side}`)}
        aria-label={labels[side]}
        title={labels[side]}
      >
        {labels[side]}
      </button>
    );
  };

  // Solo in Regia: la consolle si adatta allo spazio non occupato dai dock.
  const leftInset = isRegia && open.left ? DOCK_SIDE_W : 0;
  const rightInset = isRegia && open.right ? DOCK_SIDE_W : 0;
  const topInset = isRegia && open.top ? DOCK_EDGE_H : 0;
  const bottomInset = isRegia && open.bottom ? DOCK_EDGE_H : 0;
  const availableW = Math.max(1, stage.w - leftInset - rightInset);
  const availableH = Math.max(1, stage.h - topInset - bottomInset);
  const scale = isRegia
    ? clamp(Math.min(1, availableW / CORE_W, availableH / CORE_H), 0.35, 1)
    : 1;
  const shiftX = (leftInset - rightInset) / 2;
  const shiftY = (topInset - bottomInset) / 2;

  return (
    <div
      ref={stageRef}
      className={cn('regia-stage', `regia-${variant}`)}
      data-regia-stage
      data-variant={variant}
      data-console-scale={scale.toFixed(3)}
    >
      <div className="regia-core-wrap">
        <div
          className="regia-core"
          data-core-frame
          style={
            isRegia
              ? {
                  width: CORE_W,
                  height: CORE_H,
                  transform: `translate3d(${shiftX}px, ${shiftY}px, 0) scale(${scale})`,
                }
              : undefined
          }
        >
          {core}
        </div>
      </div>

      <aside
        data-dock="left"
        aria-hidden={!open.left}
        className={cn('regia-dock regia-dock-left', open.left && 'is-open')}
        style={isSheet ? undefined : { width: DOCK_SIDE_W }}
      >
        <div className="regia-dock-inner">{dockLeft}</div>
      </aside>

      <aside
        data-dock="right"
        aria-hidden={!open.right}
        className={cn('regia-dock regia-dock-right', open.right && 'is-open')}
        style={isSheet ? undefined : { width: DOCK_SIDE_W }}
      >
        <div className="regia-dock-inner">{dockRight}</div>
      </aside>

      <aside
        data-dock="top"
        aria-hidden={!open.top}
        className={cn('regia-dock regia-dock-top', open.top && 'is-open')}
        style={isSheet ? undefined : { height: DOCK_EDGE_H }}
      >
        <div className="regia-dock-inner">{dockTop}</div>
      </aside>

      <aside
        data-dock="bottom"
        aria-hidden={!open.bottom}
        className={cn('regia-dock regia-dock-bottom', open.bottom && 'is-open')}
        style={isSheet ? undefined : { height: DOCK_EDGE_H }}
      >
        <div className="regia-dock-inner">{dockBottom}</div>
      </aside>

      {handle('left')}
      {handle('right')}
      {handle('top')}
      {handle('bottom')}

      {isSheet && (
        <div className="regia-sheet-bar" role="toolbar" aria-label="Moduli">
          {(['left', 'top', 'bottom', 'right'] as DockSide[]).map((side) => (
            <button
              key={side}
              type="button"
              data-dock-handle={side}
              onClick={() => toggle(side)}
              aria-pressed={open[side]}
              className={cn('regia-sheet-tab', open[side] && 'is-open')}
            >
              {labels[side]}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
