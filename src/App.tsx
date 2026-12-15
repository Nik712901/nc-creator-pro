import { DJEngineProvider } from '@/context/DJEngineContext';
import { ConsoleProvider } from '@/ui/store/ConsoleProvider';
import NcStudio from '@/ui/components/NcStudio';

export default function App() {
  return (
    <DJEngineProvider>
      <ConsoleProvider>
        <NcStudio />
      </ConsoleProvider>
    </DJEngineProvider>
  );
}
