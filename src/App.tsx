import { useEffect, useState } from 'react';
import { DJEngineProvider } from '@/context/DJEngineContext';
import { ConsoleProvider } from '@/ui/store/ConsoleProvider';
import NcStudio from '@/ui/components/NcStudio';
import PianoStudioView from '@/ui/views/PianoStudioView';
import KaraokeProView from '@/ui/views/KaraokeProView';

function standaloneModule(): string | null {
  if (typeof window === 'undefined') return null;
  const params = new URLSearchParams(window.location.search);
  return params.get('module');
}

export default function App() {
  const [moduleId, setModuleId] = useState<string | null>(() => standaloneModule());

  useEffect(() => {
    const sync = () => setModuleId(standaloneModule());
    window.addEventListener('popstate', sync);
    window.addEventListener('nc-history-change', sync as EventListener);
    return () => {
      window.removeEventListener('popstate', sync);
      window.removeEventListener('nc-history-change', sync as EventListener);
    };
  }, []);

  const isPiano = moduleId === 'piano' || moduleId === 'tastiera';
  const isKaraoke = moduleId === 'video' || moduleId === 'karaoke';

  useEffect(() => {
    if (!isPiano && !isKaraoke) return;
    try {
      const saved = localStorage.getItem('nc-ui-theme');
      if (saved) document.documentElement.setAttribute('data-theme', saved);
    } catch {
      // storage non disponibile
    }
  }, [isPiano, isKaraoke]);

  if (isPiano) {
    return <PianoStudioView />;
  }
  if (isKaraoke) {
    return <KaraokeProView />;
  }

  return (
    <DJEngineProvider>
      <ConsoleProvider>
        <NcStudio />
      </ConsoleProvider>
    </DJEngineProvider>
  );
}
