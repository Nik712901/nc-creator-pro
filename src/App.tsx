import { useState } from 'react';
import Shell from '@/components/layout/Shell';
import DJStemsView from '@/views/DJStemsView';
import StudioSequencerView from '@/views/StudioSequencerView';
import AICopilotView from '@/views/AICopilotView';
import type { ViewMode } from '@/utils/theme';

export default function App() {
  const [activeMode, setActiveMode] = useState<ViewMode>('dj-stems');

  const renderView = () => {
    switch (activeMode) {
      case 'studio-sequencer':
        return <StudioSequencerView />;
      case 'ai-copilot':
        return <AICopilotView />;
      case 'dj-stems':
      default:
        return <DJStemsView />;
    }
  };

  return (
    <Shell activeMode={activeMode} onModeChange={setActiveMode}>
      {renderView()}
    </Shell>
  );
}