import { useEffect, useRef, useState } from 'react';
import { ChevronUp, SlidersHorizontal, Zap } from 'lucide-react';
import HorizontalSlider from '@/ui/components/controls/HorizontalSlider';
import { useConsole } from '@/ui/store/ConsoleContext';
import { CROSSFADER_FX_OPTIONS } from '@/ui/types';

export default function CrossfaderDock({ compact = false }: { compact?: boolean }) {
  const { crossfader, setCrossfader, crossfaderFx, setCrossfaderFx, mixNow } = useConsole();
  const [open, setOpen] = useState(false);
  const wrapRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: PointerEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false);
    };
    window.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('keydown', onKey);
    };
  }, [open]);

  return (
    <div className={`xfader-dock ${compact ? 'xfader-dock--compact' : ''}`}>
      <div className="xfader-main">
        <span className="xfader-side xfader-side--a">A</span>
        <HorizontalSlider
          value={crossfader}
          min={-1}
          max={1}
          step={0.01}
          defaultValue={0}
          bipolar
          onChange={setCrossfader}
          color="var(--accent)"
          ariaLabel="Crossfader"
          className="xfader-slider"
        />
        <span className="xfader-side xfader-side--b">B</span>
      </div>

      <div className="xfader-menu-wrap" ref={wrapRef}>
        <button
          type="button"
          className={`xfader-menu-btn ${open ? 'is-open' : ''} ${crossfaderFx !== 'off' ? 'has-fx' : ''}`}
          onClick={() => setOpen((value) => !value)}
          aria-expanded={open}
          aria-haspopup="menu"
          title="Crossfader FX e Mix adesso"
        >
          <SlidersHorizontal size={13} />
          <span className="xfader-menu-btn__text">
            {crossfaderFx === 'off' ? 'Crossfader FX' : `FX ${crossfaderFx.toUpperCase()}`}
          </span>
          <ChevronUp size={13} className={open ? 'rot-down' : ''} />
        </button>

        {open && (
          <div className="xfader-popover" role="menu">
            <div className="xfader-popover__title">CROSSFADER FX</div>
            <div className="xfader-fx-grid">
              {CROSSFADER_FX_OPTIONS.map((option) => (
                <button
                  key={option.id}
                  type="button"
                  role="menuitemradio"
                  aria-checked={crossfaderFx === option.id}
                  className={`xfader-fx-btn ${crossfaderFx === option.id ? 'is-active' : ''}`}
                  onClick={() => setCrossfaderFx(option.id)}
                >
                  {option.label}
                </button>
              ))}
            </div>
            <div className="xfader-popover__divider" />
            <button
              type="button"
              className="mix-now-btn"
              role="menuitem"
              onClick={() => {
                setOpen(false);
                void mixNow();
              }}
            >
              <Zap size={14} />
              <span>MIX ADESSO</span>
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
