import { useConsole } from '@/ui/store/ConsoleContext';
import TopBar from './TopBar';
import LogoMenu from './LogoMenu';
import ClassicStudioView from '@/ui/views/ClassicStudioView';
import StarterView from '@/ui/views/StarterView';
import AutomixView from '@/ui/views/AutomixView';
import PianoStudioView from '@/ui/views/PianoStudioView';
import KaraokeProView from '@/ui/views/KaraokeProView';
import SettingsModal from './modals/SettingsModal';
import MidiModal from './modals/MidiModal';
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
  const { mode, modal, closeModal, toasts } = useConsole();

  const moduleOpen = modal === 'karaoke' || modal === 'tastiera';

  return (
    <div className={`nc-app nc-mode-${mode} ${moduleOpen ? 'nc-app--module-open' : ''}`}>
      <TopBar />

      <main className="nc-main">
        {mode === 'starter' && <StarterView />}
        {mode === 'automix' && <AutomixView />}
        {(mode === 'classic' || mode === 'studio') && <ClassicStudioView studio={mode === 'studio'} />}
      </main>

      <LogoMenu />
      {modal === 'settings' && <SettingsModal />}
      {modal === 'midi' && <MidiModal />}
      {modal === 'karaoke' && <KaraokeProView embedded onBack={closeModal} />}
      {modal === 'tastiera' && <PianoStudioView embedded onBack={closeModal} />}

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
