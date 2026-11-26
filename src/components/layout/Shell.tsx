import type { ReactNode } from 'react';
import { useBreakpoint } from '@/hooks/useMediaQuery';
import { type ViewMode } from '@/utils/theme';
import TopBar from './TopBar';

interface ShellProps {
  activeMode: ViewMode;
  onModeChange: (mode: ViewMode) => void;
  children: ReactNode;
}

export default function Shell({
  activeMode,
  onModeChange,
  children,
}: ShellProps) {
  const { isMobile } = useBreakpoint();

  return (
    <div className="flex flex-col h-screen max-w-full overflow-hidden">
      <TopBar activeMode={activeMode} onModeChange={onModeChange} />
      <div className="flex-1 overflow-hidden relative">{children}</div>
      {isMobile && activeMode !== 'dj-stems' && (
        <div className="absolute bottom-4 left-1/2 -translate-x-1/2 glass-panel px-4 py-2 rounded-full z-50">
          <p className="text-xs text-spatial-cyan/70 font-medium uppercase tracking-wider">
            Passa a DJ &amp; Stems per i controlli audio
          </p>
        </div>
      )}
    </div>
  );
}
