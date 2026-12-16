import { useEffect, useRef } from 'react';
import { AudioWaveform, Grid3X3, SlidersHorizontal } from 'lucide-react';
import { useConsole } from '@/ui/store/ConsoleContext';
import type { CenterTab } from '@/ui/types';
import MixerTab from './MixerTab';
import SamplerTab from './SamplerTab';
import DualWaveform from '@/ui/components/DualWaveform';
import CrossfaderDock from './CrossfaderDock';

const TABS: Array<{ id: CenterTab; label: string; Icon: typeof SlidersHorizontal }> = [
  { id: 'mixer', label: 'Mixer', Icon: SlidersHorizontal },
  { id: 'waveform', label: 'Waveform', Icon: AudioWaveform },
  { id: 'sampler', label: 'Sampler', Icon: Grid3X3 },
];

export default function CenterColumn({ studio }: { studio: boolean }) {
  const { centerTab, setCenterTab, engine } = useConsole();
  const columnRef = useRef<HTMLElement>(null);

  // Reattività audio del master -> CSS custom properties sulla colonna centrale.
  useEffect(() => {
    let raf = 0;
    let level = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const dt = Math.min(0.1, (now - last) / 1000);
      last = now;
      const active = engine.isContextRunning() && engine.isAnyPlaying();
      const data = active ? engine.getMasterReactivity() : { level: 0, bass: 0, beat: 0 };
      level = data.level > level ? data.level : Math.max(data.level, level - dt * 2.4);
      const el = columnRef.current;
      if (el) {
        el.style.setProperty('--master-level', level.toFixed(3));
        el.style.setProperty('--master-bass', data.bass.toFixed(3));
        el.style.setProperty('--master-beat', data.beat.toFixed(3));
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [engine]);

  return (
    <aside
      ref={columnRef}
      className={`center-column center-column--${studio ? 'studio' : 'classic'}`}
      aria-label="Colonna centrale mixer"
    >
      <div className="center-tabs" role="tablist" aria-label="Sezione centrale">
        {TABS.map(({ id, label, Icon }) => (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={centerTab === id}
            className={`center-tab ${centerTab === id ? 'is-active' : ''}`}
            onClick={() => setCenterTab(id)}
            title={label}
          >
            <Icon size={17} />
            <span>{label}</span>
          </button>
        ))}
      </div>

      <div className="center-content">
        {centerTab === 'mixer' && <MixerTab studio={studio} />}
        {centerTab === 'waveform' && (
          <div className="waveform-tab">
            <div className="center-panel-title">
              <span>
                <AudioWaveform size={13} /> WAVEFORM
              </span>
              <small>Doppia traccia · click per seek</small>
            </div>
            <DualWaveform />
          </div>
        )}
        {centerTab === 'sampler' && <SamplerTab />}
      </div>

      <CrossfaderDock />
    </aside>
  );
}
