import { useConsole } from '@/ui/store/ConsoleContext';
import TopBar from './TopBar';
import LogoMenu from './LogoMenu';
import ClassicStudioView from '@/ui/views/ClassicStudioView';
import StarterView from '@/ui/views/StarterView';
import AutomixView from '@/ui/views/AutomixView';
import SettingsModal from './modals/SettingsModal';
import MidiModal from './modals/MidiModal';
import KaraokeModal from './modals/KaraokeModal';
import type { ToastMessage } from '@/ui/types';

function ToastRow({ toast }: { toast: ToastMessage }) {
  const icons: Record<ToastMessage['tone'], string> = {
    info: 'i',
    success: '✓',
    warn: '!',
    danger: '×',
  };
  return (
    <div className={`toast toast--${toast.tone}`} role="status">
      <span className="toast__icon">{icons[toast.tone]}</span>
      <span>{toast.text}</span>
    </div>
  );
}

export default function NcStudio() {
  const { mode, modal, toasts } = useConsole();

  return (
    <div className={`nc-app nc-mode-${mode}`}>
      <TopBar />

      <main className="nc-main">
        {mode === 'starter' && <StarterView />}
        {mode === 'automix' && <AutomixView />}
        {(mode === 'classic' || mode === 'studio') && <ClassicStudioView studio={mode === 'studio'} />}
      </main>

      <LogoMenu />
      {modal === 'settings' && <SettingsModal />}
      {modal === 'midi' && <MidiModal />}
      {modal === 'karaoke' && <KaraokeModal />}

      {toasts.length > 0 && (
        <div className="toast-stack" aria-live="polite">
          {toasts.map((toast) => (
            <ToastRow key={toast.id} toast={toast} />
          ))}
        </div>
      )}
    </div>
  );
}
