/**
 * Pannello dropdown FX PIATTO (top bar): toggle BORDO FLUO, modalita bordo
 * DECK | FLUO | SOLID e palette griffata di 8 colori.
 * Il contenitore usa i vincoli espliciti di ancoraggio (absolute, right 0,
 * top calc(100% + 8px), 300px, z 9999, overflow visible) per non essere
 * mai tagliato dalla top bar o dal bordo viewport.
 */
import {
  BORDO_FLUO_COLORS,
  BORDO_FLUO_MODES,
} from '@/store/DjStore';
import { useDjStore } from '@/store/DjStore';

const LIGHT_COLORS = new Set(['#39ff14', '#00f5ff', '#ffb300', '#ffffff', '#ff6ec7']);

export function BoltIcon({ size = 12 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="currentColor"
      aria-hidden="true"
      className="shrink-0"
    >
      <polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2" />
    </svg>
  );
}

export function FxPiattoPanel() {
  const {
    bordoFluoEnabled,
    bordoFluoMode,
    bordoFluoColor,
    toggleBordoFluo,
    setBordoFluoMode,
    setBordoFluoColor,
  } = useDjStore();

  const selectedColor = BORDO_FLUO_COLORS.find((color) => color.hex === bordoFluoColor);

  return (
    <div
      data-fx-piatto-panel="true"
      role="dialog"
      aria-label="FX PIATTO"
      onPointerDown={(event) => event.stopPropagation()}
      style={{
        position: 'absolute',
        right: 0,
        top: 'calc(100% + 8px)',
        width: '300px',
        maxWidth: 'calc(100vw - 24px)',
        zIndex: 9999,
        overflow: 'visible',
      }}
      className="rounded-xl border border-white/15 bg-ink-800 p-3 shadow-2xl"
    >
      {/* Intestazione */}
      <div className="mb-2.5 flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          <span style={{ color: bordoFluoColor }} className="flex items-center">
            <BoltIcon size={13} />
          </span>
          <span className="font-display text-[11px] font-bold tracking-[0.14em] text-white">
            FX PIATTO
          </span>
        </div>
        <span
          className="rounded-full px-1.5 py-0.5 text-[8px] font-extrabold tracking-wider"
          style={
            bordoFluoEnabled
              ? {
                  color: bordoFluoColor,
                  background: `color-mix(in srgb, ${bordoFluoColor} 16%, transparent)`,
                  border: `1px solid color-mix(in srgb, ${bordoFluoColor} 55%, transparent)`,
                }
              : { color: 'rgba(255,255,255,0.4)', background: 'rgba(255,255,255,0.05)', border: '1px solid rgba(255,255,255,0.1)' }
          }
        >
          {bordoFluoEnabled ? 'ON' : 'OFF'}
        </span>
      </div>

      {/* Toggle BORDO FLUO */}
      <div className="mb-2.5 flex items-center justify-between gap-2 rounded-lg border border-white/10 bg-black/25 px-2.5 py-2">
        <span className="text-[10px] font-bold tracking-wider text-white/80">BORDO FLUO</span>
        <button
          type="button"
          role="switch"
          aria-checked={bordoFluoEnabled}
          aria-label="BORDO FLUO"
          onClick={toggleBordoFluo}
          className="relative flex h-5 w-9 shrink-0 items-center rounded-full border px-0.5 transition"
          style={
            bordoFluoEnabled
              ? {
                  background: `color-mix(in srgb, ${bordoFluoColor} 28%, transparent)`,
                  borderColor: bordoFluoColor,
                  boxShadow: `0 0 10px -2px ${bordoFluoColor}`,
                }
              : { background: 'rgba(255,255,255,0.06)', borderColor: 'rgba(255,255,255,0.15)' }
          }
        >
          <span
            className="h-3.5 w-3.5 rounded-full transition-transform duration-150"
            style={{
              transform: bordoFluoEnabled ? 'translateX(16px)' : 'translateX(0)',
              background: bordoFluoEnabled ? bordoFluoColor : 'rgba(255,255,255,0.45)',
              boxShadow: bordoFluoEnabled ? `0 0 8px ${bordoFluoColor}` : 'none',
            }}
          />
        </button>
      </div>

      {/* Modalita bordo */}
      <div className="mb-1.5 text-[8.5px] font-bold tracking-[0.16em] text-white/45">
        MODALITÀ BORDO
      </div>
      <div className="mb-2.5 grid grid-cols-3 gap-1" role="group" aria-label="Modalità bordo">
        {BORDO_FLUO_MODES.map((mode) => {
          const active = bordoFluoMode === mode;
          return (
            <button
              key={mode}
              type="button"
              onClick={() => setBordoFluoMode(mode)}
              aria-pressed={active}
              className="rounded-md border px-1.5 py-1.5 text-[9.5px] font-extrabold tracking-wider transition"
              style={
                active
                  ? {
                      color: bordoFluoColor,
                      background: `color-mix(in srgb, ${bordoFluoColor} 16%, transparent)`,
                      borderColor: bordoFluoColor,
                      boxShadow: `0 0 10px -3px ${bordoFluoColor}`,
                    }
                  : {
                      color: 'rgba(255,255,255,0.55)',
                      background: 'rgba(255,255,255,0.04)',
                      borderColor: 'rgba(255,255,255,0.1)',
                    }
              }
            >
              {mode}
            </button>
          );
        })}
      </div>

      {/* Palette colori */}
      <div className="mb-1.5 flex items-center justify-between gap-2">
        <span className="text-[8.5px] font-bold tracking-[0.16em] text-white/45">COLORE</span>
        <span className="truncate text-[9px] font-bold" style={{ color: bordoFluoColor }}>
          {selectedColor ? `${selectedColor.name} · ${selectedColor.hex}` : bordoFluoColor}
        </span>
      </div>
      <div
        role="group"
        aria-label="Colore bordo fluo"
        data-fx-piatto-palette="true"
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          gap: '6px',
          maxWidth: '100%',
          overflow: 'visible',
        }}
      >
        {BORDO_FLUO_COLORS.map((color) => {
          const selected = bordoFluoColor.toLowerCase() === color.hex;
          const checkColor = LIGHT_COLORS.has(color.hex) ? '#0b0f14' : '#ffffff';
          return (
            <button
              key={color.hex}
              type="button"
              title={color.name}
              aria-label={color.name}
              aria-pressed={selected}
              data-color-hex={color.hex}
              data-color-name={color.name}
              onClick={() => setBordoFluoColor(color.hex)}
              style={{
                width: '24px',
                height: '24px',
                borderRadius: '50%',
                flex: '0 0 auto',
                background: color.hex,
                border: '1px solid rgba(255,255,255,0.28)',
                boxShadow: selected
                  ? `inset 0 0 0 2px rgba(8,12,18,0.55), 0 0 0 2px ${color.hex}, 0 0 12px ${color.hex}`
                  : `0 0 8px -2px ${color.hex}`,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                padding: 0,
                cursor: 'pointer',
                overflow: 'visible',
              }}
            >
              {selected && (
                <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke={checkColor} strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <polyline points="20 6 9 17 4 12" />
                </svg>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}
