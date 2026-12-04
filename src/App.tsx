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
    <DJThemeProvider>
      <DJEngineProvider>
        <MasterVolumeProvider>
          <InterfaceModeProvider>
            <ProjectProvider>
              <ViewportZoomProvider>
                <JogZoomProvider>
                  <TextScaleProvider>
                    <Shell layout={layout} onLayoutChange={setLayout}>
                      {renderView()}
                    </Shell>
                  </TextScaleProvider>
                </JogZoomProvider>
              </ViewportZoomProvider>
            </ProjectProvider>
          </InterfaceModeProvider>
        </MasterVolumeProvider>
      </DJEngineProvider>
    </DJThemeProvider>
  );
}
