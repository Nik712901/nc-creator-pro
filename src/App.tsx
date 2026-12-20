import { useEffect, useMemo, useState } from 'react';
import { Capacitor } from '@capacitor/core';
import { DJEngineProvider } from '@/context/DJEngineContext';
import { InterfaceModeProvider, getViteAppTarget } from '@/context/InterfaceModeContext';
import { MasterVolumeProvider } from '@/context/MasterVolumeContext';
import { ProjectProvider } from '@/context/ProjectContext';
import { GlobalDeckProvider } from '@/context/GlobalDeckContext';
import { LanguageProvider } from '@/context/LanguageContext';
import { PerformanceModeProvider } from '@/context/PerformanceModeContext';
import { LicenseProvider } from '@/licensing/LicenseContext';
import { ErrorBoundary } from '@/components/common/ErrorBoundary';
import { ViewportZoomProvider } from '@/context/ViewportZoomContext';
import { JogZoomProvider } from '@/context/JogZoomContext';
import ProConsoleView from '@/views/ProConsoleView';
import PianoStudioView from '@/ui/views/PianoStudioView';
import KaraokeProView from '@/ui/views/KaraokeProView';
import StarterView from '@/ui/views/StarterView';
import SmartphoneHardwareView from '@/components/touch/SmartphoneHardwareView';

function standaloneModule(): string | null {
  if (typeof window === 'undefined') return null;
  const params = new URLSearchParams(window.location.search);
  return params.get('module');
}

/** true quando il bridge desktop Electron è presente (.exe Windows, macOS, Linux). */
function hasDesktopBridge(): boolean {
  if (typeof window === 'undefined') return false;
  return Boolean(window.electronAPI || window.ncDesktop);
}

/**
 * Rende la vista appropriata in base a VITE_APP_TARGET:
 * - 'phone': StarterView + SmartphoneHardwareView
 * - 'tablet': ClassicProView (forzato)
 * - 'auto': rilevamento standard (ProConsoleView)
 */
function AppContent() {
  const target = getViteAppTarget();
  const isPhone = target === 'phone';
  const isTablet = target === 'tablet';

  // Rilevamento deterministico: mai touch-based (niente maxTouchPoints/ontouchstart).
  const [isMobileLayout, setIsMobileLayout] = useState(() => {
    if (typeof window === 'undefined') return false;
    if (hasDesktopBridge()) return false;
    try {
      if (Capacitor.isNativePlatform()) return true;
    } catch {
      // Capacitor assente (web puro): si valuta solo la larghezza.
    }
    return window.innerWidth < 1024;
  });

  useEffect(() => {
    const update = () => {
      if (typeof window === 'undefined') return;
      if (hasDesktopBridge()) return;
      setIsMobileLayout(window.innerWidth < 1024);
    };
    window.addEventListener('resize', update);
    window.addEventListener('orientationchange', update);
    return () => {
      window.removeEventListener('resize', update);
      window.removeEventListener('orientationchange', update);
    };
  }, [hasDesktopBridge]);

  // Renderizza la vista appropriata in base al target
  if (isPhone) {
    // Phone mode: StarterView con SmartphoneHardwareView
    return (
      <LicenseProvider>
        <InterfaceModeProvider>
          <DJEngineProvider>
            <MasterVolumeProvider>
              <ProjectProvider>
                <GlobalDeckProvider>
                  <LanguageProvider>
                    <PerformanceModeProvider>
                      <ErrorBoundary>
                        <ViewportZoomProvider>
                          <JogZoomProvider>
                            <StarterView />
                          </JogZoomProvider>
                        </ViewportZoomProvider>
                      </ErrorBoundary>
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

  if (isTablet) {
    // Tablet mode: ClassicProView with tablet-specific props
    return (
      <LicenseProvider>
        <InterfaceModeProvider>
          <DJEngineProvider>
            <MasterVolumeProvider>
              <ProjectProvider>
                <GlobalDeckProvider>
                  <LanguageProvider>
                    <PerformanceModeProvider>
                      <ErrorBoundary>
                        <ProConsoleView />
                      </ErrorBoundary>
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

  // Auto / Desktop / Web mode standard: ProConsoleView
  return (
    <LicenseProvider>
      <InterfaceModeProvider>
        <DJEngineProvider>
          <MasterVolumeProvider>
            <ProjectProvider>
              <GlobalDeckProvider>
                <LanguageProvider>
                  <PerformanceModeProvider>
                    <ErrorBoundary>
                      <ViewportZoomProvider>
                        <JogZoomProvider>
                          <ProConsoleView />
                        </JogZoomProvider>
                      </ViewportZoomProvider>
                    </ErrorBoundary>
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