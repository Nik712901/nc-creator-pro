import { useEffect, useState, type ReactNode } from 'react';
import { type LayoutId } from '@/utils/theme';
import { useViewportZoom } from '@/context/ViewportZoomContext';
import { useInterfaceMode } from '@/context/InterfaceModeContext';
import TopBar from './TopBar';
import { cn } from '@/utils/cn';

interface ShellProps {
  layout: LayoutId;
  onLayoutChange: (layout: LayoutId) => void;
  children: ReactNode;
}

export default function Shell({ layout, onLayoutChange, children }: ShellProps) {
  const { zoom } = useViewportZoom();
  const { resolved, deviceClass } = useInterfaceMode();
  // Nei primi 250ms disattiva ogni transizione CSS: la consolle Desktop
  // deve comparire già nella posizione e scala definitive, senza sfarfallio.
  const [bootLocked, setBootLocked] = useState(true);

  useEffect(() => {
    const id = window.setTimeout(() => setBootLocked(false), 250);
    return () => window.clearTimeout(id);
  }, []);

  return (
    <div
      className={cn(
        'app-shell flex flex-col max-w-full overflow-hidden',
        `interface-${resolved}`,
        deviceClass === 'smartphone' && 'interface-smartphone',
        deviceClass === 'tablet' && 'interface-tablet',
        bootLocked && 'boot-lock transition-none',
      )}
    >
      <TopBar layout={layout} onLayoutChange={onLayoutChange} />
      <div className="zoom-scroll-container safe-x safe-bottom flex-1 min-h-0 relative">
        {/* Solo la console viene scalata: la barra resta fissa e sempre toccabile. */}
        <div
          className="w-full h-full origin-top-left will-change-transform"
          style={{ transform: `scale(${zoom})`, touchAction: 'manipulation' }}
        >
          {children}
        </div>
      </div>
    </div>
  );
}
