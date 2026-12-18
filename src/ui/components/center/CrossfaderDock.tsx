import { useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, ChevronUp, SlidersHorizontal, Zap } from 'lucide-react';
import HorizontalSlider from '@/ui/components/controls/HorizontalSlider';
import AutomixPopover from '@/ui/components/center/AutomixPopover';
import useMediaQuery, { MOBILE_POPOVER_QUERY } from '@/ui/hooks/useMediaQuery';
import { useConsole } from '@/ui/store/ConsoleContext';
import { CROSSFADER_FX_OPTIONS } from '@/ui/types';

interface CrossfaderDockProps {
  compact?: boolean;
  /** Frecce ◀ ▶ ai lati del crossfader (mobile/tablet). */
  arrows?: boolean;
  /** Nasconde il tasto menu (es. barra inferiore Starter portrait). */
  hideMenu?: boolean;
}

export default function CrossfaderDock({ compact = false, arrows = false, hideMenu = false }: CrossfaderDockProps) {
  const { crossfader, setCrossfader, crossfaderFx, setCrossfaderFx, mixNow } = useConsole();
  const [open, setOpen] = useState(false);
  const wrapRef = useRef<HTMLDivElement>(null);
  const isMobile = useMediaQuery(MOBILE_POPOVER_QUERY);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: PointerEvent) => {
      if (
        wrapRef.current &&
        !wrapRef.current.contains(event.target as Node) &&
        !(event.target instanceof Element && event.target.closest('.automix-pop-layer'))
      ) {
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

  const nudge = (direction: -1 | 1) => setCrossfader(Math.max(-1, Math.min(1, crossfader + direction * 0.2)));

  return (
    <div className={`xfader-dock ${compact ? 'xfader-dock--compact' : ''} ${arrows ? 'xfader-dock--arrows' : ''}`}>
      <div className="xfader-main">
        {arrows && (
          <button
            type="button"
            className="xfader-arrow xfader-arrow--left"
            onClick={() => setCrossfader(-1)}
            onDoubleClick={() => nudge(-1)}
            title="Crossfader tutto su Deck A"
            aria-label="Crossfader verso Deck A"
          >
            <ChevronLeft size={14} />
          </button>
        )}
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
        {arrows && (
          <button
            type="button"
            className="xfader-arrow xfader-arrow--right"
            onClick={() => setCrossfader(1)}
            onDoubleClick={() => nudge(1)}
            title="Crossfader tutto su Deck B"
            aria-label="Crossfader verso Deck B"
          >
            <ChevronRight size={14} />
          </button>
        )}
      </div>

      {!hideMenu && (
        <div className="xfader-menu-wrap" ref={wrapRef}>
          <button
            type="button"
            className={`xfader-menu-btn ${open ? 'is-open' : ''} ${crossfaderFx !== 'off' ? 'has-fx' : ''}`}
            onClick={() => setOpen((value) => !value)}
            aria-expanded={open}
            aria-haspopup="menu"
            title="AutoMix, Crossfader FX e Mix adesso"
          >
            <SlidersHorizontal size={13} />
            <span className="xfader-menu-btn__text">
              {crossfaderFx === 'off' ? (compact && isMobile ? 'AutoMix ⌄' : 'Crossfader FX') : `FX ${crossfaderFx.toUpperCase()}`}
            </span>
            <ChevronUp size={13} className={open ? 'rot-down' : ''} />
          </button>

          {open &&
            (compact && isMobile ? (
              <AutomixPopover onClose={() => setOpen(false)} />
            ) : (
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
            ))}
        </div>
      )}
    </div>
  );
}
