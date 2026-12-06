import { useState } from 'react';
import Shell from '@/components/layout/Shell';
import ProConsoleView from '@/views/ProConsoleView';
import StudioSequencerView from '@/views/StudioSequencerView';
import { DJThemeProvider } from '@/context/DJThemeContext';
import { DJEngineProvider } from '@/context/DJEngineContext';
import { ViewportZoomProvider } from '@/context/ViewportZoomContext';
import { JogZoomProvider } from '@/context/JogZoomContext';
import { TextScaleProvider } from '@/context/TextScaleContext';
import { InterfaceModeProvider } from '@/context/InterfaceModeContext';
import { MasterVolumeProvider } from '@/context/MasterVolumeContext';
import { ProjectProvider } from '@/context/ProjectContext';
import { LanguageProvider } from '@/context/LanguageContext';
import { SettingsProvider } from '@/context/SettingsContext';
import { ConsentProvider } from '@/context/ConsentContext';
import { LicenseProvider } from '@/licensing/LicenseContext';
import SettingsPanel from '@/components/settings/SettingsPanel';
import GuideCoach from '@/components/settings/GuideCoach';
import ConsentGate from '@/components/legal/ConsentGate';
import LicenseCenter from '@/components/licensing/LicenseCenter';
import TrialExpiredGate from '@/components/licensing/TrialExpiredGate';
import LayoutLicenseGuard from '@/components/licensing/LayoutLicenseGuard';
import { type LayoutId } from '@/utils/theme';

export default function App() {
  const [layout, setLayout] = useState<LayoutId>('2-deck');

  const renderView = () => {
    if (layout === 'studio') {
      return <StudioSequencerView onBack={() => setLayout('2-deck')} />;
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
                            <LayoutLicenseGuard layout={layout} onLayoutChange={setLayout} />
                            <Shell layout={layout} onLayoutChange={setLayout}>
                              {renderView()}
                            </Shell>
                            <SettingsPanel />
                            <GuideCoach />
                            <ConsentGate />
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
