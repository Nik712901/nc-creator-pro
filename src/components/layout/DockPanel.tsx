import { useEffect, useRef, useState, type ReactNode } from 'react';
import { cn } from '@/utils/cn';
import { applyDockInsets } from '@/utils/dockInsets';

export type DockPanelSide = 'left' | 'right' | 'top' | 'bottom';

interface DockPanelProps {
  side: DockPanelSide;
  isOpen: boolean;
  onClose: () => void;
  onOpen: () => void;
  onDetach?: () => void;
  title: string;
  className?: string;
  children: ReactNode;
}

const DOCK_SIDE_W = 300;
const DOCK_EDGE_H = 230;

export default function DockPanel({
  side,
  isOpen,
  onClose,
  onOpen,
  onDetach,
  title,
  className,
  children,
}: DockPanelProps) {
  const panelRef = useRef<HTMLDivElement>(null);
  const [_scale, _setScale] = useState(1);

  useEffect(() => {
    if (!isOpen) return;
    const insets = { left: 0, right: 0, top: 0, bottom: 0 };
    insets[side] = side === 'left' || side === 'right' ? DOCK_SIDE_W : DOCK_EDGE_H;
    applyDockInsets(insets);
    return () => applyDockInsets({ left: 0, right: 0, top: 0, bottom: 0 });
  }, [isOpen, side]);

  const panelStyle: React.CSSProperties = {
    width: side === 'left' || side === 'right' ? DOCK_SIDE_W : '100%',
    height: side === 'top' || side === 'bottom' ? DOCK_EDGE_H : '100%',
    maxWidth: side === 'left' || side === 'right' ? DOCK_SIDE_W : 'none',
    maxHeight: side === 'top' || side === 'bottom' ? DOCK_EDGE_H : 'none',
    transform: `translate3d(${isOpen ? 0 : (side === 'left' ? -104 : side === 'right' ? 104 : side === 'top' ? -104 : 104)}%, 0, 0)`,
    transition: 'transform 0.3s cubic-bezier(0.2, 0.8, 0.2, 1)',
  };

  const _handleStyle: React.CSSProperties = {
    position: 'fixed',
    zIndex: 40,
    [side === 'left' || side === 'right' ? 'top' : 'left']: '50%',
    [side === 'left' || side === 'right' ? 'left' : 'bottom']: side === 'bottom' ? 0 : 'auto',
    [side === 'left' ? 'left' : side === 'right' ? 'right' : 'auto']: side === 'left' || side === 'right' ? 6 : 'auto',
    transform: side === 'left' || side === 'right' ? 'translateY(-50%)' : 'translateX(-50%)',
    writingMode: side === 'left' || side === 'right' ? 'vertical-rl' : 'horizontal-tb',
  };

  return (
    <>
      {isOpen && (
        <aside
          ref={panelRef}
          data-dock={side}
          className={cn(
            'regia-dock',
            `regia-dock-${side}`,
            'is-open',
            'fixed',
            'z-30',
            'bg-[#0a0f1d]',
            'border',
            'border-white/10',
            'shadow-2xl',
            className
          )}
          style={{
            ...panelStyle,
            [side === 'left' ? 'left' : side === 'right' ? 'right' : 'auto']: 0,
            [side === 'top' ? 'top' : side === 'bottom' ? 'bottom' : 'auto']: 0,
            [side === 'left' || side === 'right' ? 'top' : 'left']: side === 'left' || side === 'right' ? 0 : '50%',
            [side === 'left' || side === 'right' ? 'height' : 'width']: '100%',
            [side === 'left' || side === 'right' ? 'width' : 'height']: 'auto',
            maxWidth: side === 'left' || side === 'right' ? DOCK_SIDE_W : '100%',
            maxHeight: side === 'top' || side === 'bottom' ? DOCK_EDGE_H : '100%',
            borderRadius: side === 'left' ? '0 16px 16px 0' : side === 'right' ? '16px 0 0 16px' : side === 'top' ? '0 0 16px 16px' : '16px 16px 0 0',
          }}
        >
          <div className="regia-dock-inner flex flex-col h-full overflow-hidden">
            <div className="flex items-center justify-between p-2 border-b border-white/10">
              <span className="text-xs font-black uppercase tracking-widest text-white/70">{title}</span>
              <div className="flex items-center gap-2">
                {onDetach && (
                  <button
                    type="button"
                    onClick={onDetach}
                    className="p-1 rounded hover:bg-white/10 transition-colors"
                    aria-label="Stacca finestra"
                    title="Stacca finestra"
                  >
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                      <path d="M15 3h6v6" />
                      <path d="M9 21H3v-6" />
                      <line x1="3" y1="3" x2="21" y2="21" />
                    </svg>
                  </button>
                )}
                <button
                  type="button"
                  onClick={onClose}
                  className="p-1 rounded hover:bg-white/10 transition-colors"
                  aria-label="Chiudi"
                  title="Chiudi"
                >
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <line x1="18" y1="6" x2="6" y2="18" />
                    <line x1="6" y1="6" x2="18" y2="18" />
                  </svg>
                </button>
              </div>
            </div>
            <div className="flex-1 overflow-auto p-4">
              {children}
            </div>
          </div>
        </aside>
      )}
      {!isOpen && (
        <button
          type="button"
          onClick={onOpen}
          className={cn(
            'regia-handle',
            `regia-handle-${side}`,
            'fixed',
            'z-40',
            'bg-black/80',
            'border',
            'border-white/10',
            'text-white/70',
            'px-2',
            'py-4',
            'rounded',
            'writing-mode: vertical-rl',
            'text-xs',
            'font-black',
            'uppercase',
            'tracking-widest',
            'hover:text-white',
            'hover:border-spatial-cyan/50'
          )}
          style={{
            [side === 'left' || side === 'right' ? 'top' : 'left']: '50%',
            [side === 'left' || side === 'right' ? 'left' : 'bottom']: side === 'bottom' ? 0 : 'auto',
            [side === 'left' ? 'left' : side === 'right' ? 'right' : 'auto']: side === 'left' || side === 'right' ? 0 : 'auto',
            [side === 'left' || side === 'right' ? 'right' : 'top']: side === 'left' || side === 'right' ? 'auto' : 0,
            transform: side === 'left' || side === 'right' ? 'translateY(-50%)' : 'translateX(-50%)',
            writingMode: side === 'left' || side === 'right' ? 'vertical-rl' : 'horizontal-tb',
          }}
        >
          ↗ {title.toUpperCase()}
        </button>
      )}
    </>
  );
}