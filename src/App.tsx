import { DJThemeProvider } from '@/context/DJThemeContext';
import { DJEngineProvider } from '@/context/DJEngineContext';
import { ViewportZoomProvider } from '@/context/ViewportZoomContext';
import { JogZoomProvider } from '@/context/JogZoomContext';
import { TextScaleProvider } from '@/context/TextScaleContext';
import { InterfaceModeProvider } from '@/context/InterfaceModeContext';
import { PerformanceModeProvider, usePerformanceMode } from '@/context/PerformanceModeContext';
import { MasterVolumeProvider } from '@/context/MasterVolumeContext';
import { ProjectProvider } from '@/context/ProjectContext';
import { LanguageProvider } from '@/context/LanguageContext';
import { SettingsProvider } from '@/context/SettingsContext';
import { ConsentProvider } from '@/context/ConsentContext';
import { LicenseProvider } from '@/licensing/LicenseContext';
import Shell from '@/components/layout/Shell';
import ProConsoleView from '@/views/ProConsoleView';
import StudioSequencerView from '@/views/StudioSequencerView';
import SettingsPanel from '@/components/settings/SettingsPanel';
import GuideCoach from '@/components/settings/GuideCoach';
import ConsentGate from '@/components/legal/ConsentGate';
import LicenseCenter from '@/components/licensing/LicenseCenter';
import TrialExpiredGate from '@/components/licensing/TrialExpiredGate';
import LayoutLicenseGuard from '@/components/licensing/LayoutLicenseGuard';

function AppContent() {
  const { layout, setLayout, setMode } = usePerformanceMode();

  const renderView = () => {
    if (layout === 'studio') {
      return <StudioSequencerView onBack={() => setMode('classic')} />;
    }
    return (
      <ProConsoleView
        layout={layout === '4-deck' ? '4' : '2'}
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
                              <AppContent />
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
