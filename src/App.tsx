import { DJThemeProvider } from '@/context/DJThemeContext';
import { DJEngineProvider } from '@/context/DJEngineContext';
import { ViewportZoomProvider } from '@/context/ViewportZoomContext';
import { JogZoomProvider } from '@/context/JogZoomContext';
import { TextScaleProvider } from '@/context/TextScaleContext';
import { InterfaceModeProvider } from '@/context/InterfaceModeContext';
import { PerformanceModeProvider, usePerformanceMode } from '@/context/PerformanceModeContext';
import { GlobalDeckProvider } from '@/context/GlobalDeckContext';
import { MasterVolumeProvider } from '@/context/MasterVolumeContext';
import { ProjectProvider } from '@/context/ProjectContext';
import { LanguageProvider } from '@/context/LanguageContext';
import { SettingsProvider } from '@/context/SettingsContext';
import { ConsentProvider } from '@/context/ConsentContext';
import { LicenseProvider } from '@/licensing/LicenseContext';
import Shell from '@/components/layout/Shell';
import ProConsoleView from '@/views/ProConsoleView';
import StudioSequencerView from '@/views/StudioSequencerView';
import StudioDesktopView from '@/views/StudioDesktopView';
import SettingsPanel from '@/components/settings/SettingsPanel';
import GuideCoach from '@/components/settings/GuideCoach';
import ConsentGate from '@/components/legal/ConsentGate';
import LicenseCenter from '@/components/licensing/LicenseCenter';
import TrialExpiredGate from '@/components/licensing/TrialExpiredGate';
import LayoutLicenseGuard from '@/components/licensing/LayoutLicenseGuard';
import DetachedModuleView from '@/views/DetachedModuleView';
import KaraokeWindowView from '@/views/KaraokeWindowView';
import type { DetachedModuleId } from '@/utils/detachedWindows';

const DETACHED_MODULES: DetachedModuleId[] = ['piano', 'vocals', 'fx', 'video', 'library'];

function readDetachedModule(): DetachedModuleId | null {
  if (typeof window === 'undefined') return null;
  const value = new URLSearchParams(window.location.search).get('module');
  return DETACHED_MODULES.includes(value as DetachedModuleId) ? (value as DetachedModuleId) : null;
}

function AppContent() {
  const { layout, setLayout, setMode, mode } = usePerformanceMode();
  const detachedModule = readDetachedModule();

  if (detachedModule) {
    // Il Karaoke/Video vive SOLO nel secondo schermo dedicato.
    if (detachedModule === 'video') return <KaraokeWindowView />;
    return <DetachedModuleView moduleId={detachedModule} />;
  }

  const renderView = () => {
    if (layout === 'studio') {
      return <StudioSequencerView onBack={() => setMode('classic')} />;
    }
    if (mode === 'studio-desktop') {
      return <StudioDesktopView video={layout === 'video'} automix={layout === 'automix'} />;
    }
    return (
      <ProConsoleView
        video={layout === 'video'}
        automix={layout === 'automix'}
      />
    );
  };

  return (
    <>
      <LayoutLicenseGuard layout={layout} onLayoutChange={setLayout} />
      <Shell layout={layout} onLayoutChange={setLayout}>
        {renderView()}
      </Shell>
      <SettingsPanel />
      <GuideCoach />
      <ConsentGate />
    </>
  );
}

export default function App() {
  return (
    <ConsentProvider>
      <LicenseProvider>
        <DJThemeProvider>
          <DJEngineProvider>
            <MasterVolumeProvider>
              <InterfaceModeProvider>
                <ProjectProvider>
                  <ViewportZoomProvider>
                    <JogZoomProvider>
                      <TextScaleProvider>
                        <LanguageProvider>
                          <SettingsProvider>
                            <PerformanceModeProvider>
                              <GlobalDeckProvider>
                                <AppContent />
                              </GlobalDeckProvider>
                            </PerformanceModeProvider>
                          </SettingsProvider>
                        </LanguageProvider>
                      </TextScaleProvider>
                    </JogZoomProvider>
                  </ViewportZoomProvider>
                </ProjectProvider>
              </InterfaceModeProvider>
            </MasterVolumeProvider>
          </DJEngineProvider>
        </DJThemeProvider>
        <LicenseCenter />
        <TrialExpiredGate />
      </LicenseProvider>
    </ConsentProvider>
  );
}
