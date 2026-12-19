import { useEffect, useMemo, useState } from 'react';
import { Capacitor } from '@capacitor/core';
import { DJEngineProvider } from '@/context/DJEngineContext';
import { ConsoleProvider } from '@/ui/store/ConsoleProvider';
import { InterfaceModeProvider, useInterfaceMode } from '@/context/InterfaceModeContext';
import { MasterVolumeProvider } from '@/context/MasterVolumeContext';
import { ProjectProvider } from '@/context/ProjectContext';
import { GlobalDeckProvider } from '@/context/GlobalDeckContext';
import { LanguageProvider } from '@/context/LanguageContext';
import { PerformanceModeProvider } from '@/context/PerformanceModeContext';
import { LicenseProvider } from '@/licensing/LicenseContext';
import { ErrorBoundary } from '@/components/common/ErrorBoundary';
import NcStudio from '@/ui/components/NcStudio';
import MobileConsoleView from '@/ui/views/MobileConsoleView';
import PianoStudioView from '@/ui/views/PianoStudioView';
import KaraokeProView from '@/ui/views/KaraokeProView';

function standaloneModule(): string | null {
  if (typeof window === 'undefined') return null;
  const params = new URLSearchParams(window.location.search);
  return params.get('module');
}

function isMobileOrTablet(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    if (Capacitor.isNativePlatform()) return true;
  } catch {}
  const width = window.innerWidth;
  const ua = navigator.userAgent || '';
  const touchPoints = (navigator.maxTouchPoints ?? 0) > 1;
  const coarse = window.matchMedia('(pointer: coarse)').matches;
  const noHover = window.matchMedia('(hover: none)').matches;
  const isMobileUA = /android|iphone|ipod|mobile/i.test(ua);
  const isTabletUA = /ipad|tablet/i.test(ua);
  return width < 1024 || (coarse && noHover) || isMobileUA || isTabletUA || touchPoints;
}

/** Providers stack richiesti da MobileConsoleView — include LicenseProvider per evitare crash useLicense */
function MobileProviders({ children }: { children: React.ReactNode }) {
  return (
    <LicenseProvider>
      <InterfaceModeProvider>
        <DJEngineProvider>
          <MasterVolumeProvider>
            <ProjectProvider>
              <GlobalDeckProvider>
                <LanguageProvider>
                  <PerformanceModeProvider>
                    <ConsoleProvider>{children}</ConsoleProvider>
                  </PerformanceModeProvider>
                </LanguageProvider>
              </GlobalDeckProvider>
            </ProjectProvider>
          </MasterVolumeProvider>
        </DJEngineProvider>
      </InterfaceModeProvider>
    </LicenseProvider>
  );
}

/** Providers stack per la vista desktop (NcStudio) */
function DesktopProviders({ children }: { children: React.ReactNode }) {
  return (
    <DJEngineProvider>
      <ConsoleProvider>{children}</ConsoleProvider>
    </DJEngineProvider>
  );
}

function AppContent() {
  const { resolved, deviceClass } = useInterfaceMode();
  const isMobileLayout = deviceClass === 'smartphone' || deviceClass === 'tablet' || resolved === 'touch';

  if (isMobileLayout) {
    return (
      <MobileProviders>
        <ErrorBoundary>
          <MobileConsoleView />
        </ErrorBoundary>
      </MobileProviders>
    );
  }

  return (
    <DesktopProviders>
      <ErrorBoundary>
        <NcStudio />
      </ErrorBoundary>
    </DesktopProviders>
  );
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
    <InterfaceModeProvider>
      <AppContent />
    </InterfaceModeProvider>
  );
}