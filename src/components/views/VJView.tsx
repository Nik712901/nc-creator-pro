/**
 * VJ MODE: visualizer a schermo intero reattivo al ritmo dei deck e collegato
 * al Crossfader. Tre modalità grafiche (NEBULA / SPECTRUM / TUNNEL) disegnate
 * su canvas: il contributo visivo di Deck A e Deck B è pesato dal crossfader.
 */
import { useRef, useState } from 'react';
import { useConsole } from '@/context/ConsoleContext';
import { useAnimationFrame } from '@/hooks/useAnimationFrame';
import { usePolledValue } from '@/hooks/usePolledValue';
import { Crossfader } from '@/components/controls/Crossfader';

const MODES = [
  { id: 'nebula', label: 'NEBULA' },
  { id: 'spectrum', label: 'SPECTRUM' },
  { id: 'tunnel', label: 'TUNNEL' },
] as const;

type VjMode = (typeof MODES)[number]['id'];

type RGB = [number, number, number];

function parseColor(color: string, fallback: RGB): RGB {
  const value = color.trim();
  const hex6 = value.match(/^#([0-9a-f]{6})$/i);
  if (hex6) {
    const n = parseInt(hex6[1], 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }
  const hex3 = value.match(/^#([0-9a-f]{3})$/i);
  if (hex3) {
    const c = hex3[1];
    return [
      parseInt(c[0] + c[0], 16),
      parseInt(c[1] + c[1], 16),
      parseInt(c[2] + c[2], 16),
    ];
  }
  const rgb = value.match(/^rgba?\(\s*(\d+)[,\s]+(\d+)[,\s]+(\d+)/i);
  if (rgb) return [Number(rgb[1]), Number(rgb[2]), Number(rgb[3])];
  return fallback;
}

function rgba(c: RGB, a = 1): string {
  return `rgba(${Math.round(c[0])},${Math.round(c[1])},${Math.round(c[2])},${a})`;
}

function mixColor(a: RGB, b: RGB, t: number): RGB {
  return [
    a[0] + (b[0] - a[0]) * t,
    a[1] + (b[1] - a[1]) * t,
    a[2] + (b[2] - a[2]) * t,
  ];
}

export function VJView() {
  const { engine, decks, crossfader, setCrossfader, setView, togglePlay } = useConsole();
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [mode, setMode] = useState<VjMode>('nebula');
  const modeRef = useRef<VjMode>(mode);
  modeRef.current = mode;

  const playingA = usePolledValue(() => engine.isDeckPlaying('A'), 250);
  const playingB = usePolledValue(() => engine.isDeckPlaying('B'), 250);

  useAnimationFrame((delta, elapsed) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const width = canvas.clientWidth;
    const height = canvas.clientHeight;
    if (width === 0 || height === 0) return;
    if (canvas.width !== Math.round(width * dpr) || canvas.height !== Math.round(height * dpr)) {
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const style = getComputedStyle(document.documentElement);
    const colorA = parseColor(style.getPropertyValue('--deck-a'), [204, 255, 0]);
    const colorB = parseColor(style.getPropertyValue('--deck-b'), [0, 245, 255]);
    const bg = parseColor(style.getPropertyValue('--wave-bg-2'), [4, 6, 2]);
    const fg = parseColor(style.getPropertyValue('--text'), [246, 255, 217]);

    const reactA = engine.getDeckReactivity('A');
    const reactB = engine.getDeckReactivity('B');
    // Peso dei deck determinato dal crossfader: -1 = solo A, +1 = solo B.
    const weightB = (crossfader + 1) / 2;
    const weightA = 1 - weightB;
    const level = reactA.level * weightA + reactB.level * weightB;
    const bass = reactA.bass * weightA + reactB.bass * weightB;
    const beat = Math.max(reactA.beat * Math.max(0.2, weightA), reactB.beat * Math.max(0.2, weightB));
    const blended = mixColor(colorA, colorB, weightB);

    // Sfondo con leggera scia per un effetto fluido.
    ctx.fillStyle = rgba(bg, 0.34);
    ctx.fillRect(0, 0, width, height);

    // Alone centrale che pulsa sul beat.
    const cx = width / 2;
    const cy = height / 2;
    const glowRadius = Math.max(width, height) * (0.28 + bass * 0.25 + beat * 0.08);
    const glow = ctx.createRadialGradient(cx, cy, 0, cx, cy, glowRadius);
    glow.addColorStop(0, rgba(blended, 0.22 + beat * 0.22));
    glow.addColorStop(0.5, rgba(mixColor(colorA, colorB, 0.5), 0.07));
    glow.addColorStop(1, rgba(bg, 0));
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, width, height);

    const currentMode = modeRef.current;
    if (currentMode === 'nebula') {
      drawNebula(ctx, width, height, elapsed, delta, level, bass, beat, colorA, colorB, weightB);
    } else if (currentMode === 'spectrum') {
      drawSpectrum(ctx, width, height, elapsed, level, bass, beat, colorA, colorB, weightB);
    } else {
      drawTunnel(ctx, width, height, elapsed, level, bass, beat, colorA, colorB, weightB);
    }

    // Cornice luminosa / scanline sul beat.
    if (beat > 0.02) {
      ctx.strokeStyle = rgba(blended, 0.25 + beat * 0.45);
      ctx.lineWidth = 2 + beat * 6;
      ctx.strokeRect(8, 8, width - 16, height - 16);
    }

    // Barra di stato minimale in basso (livello master pesato).
    const meterWidth = Math.min(180, width * 0.24);
    const meterX = width / 2 - meterWidth / 2;
    const meterY = height - 26;
    ctx.fillStyle = rgba(fg, 0.12);
    ctx.fillRect(meterX, meterY, meterWidth, 3);
    ctx.fillStyle = rgba(blended, 0.9);
    ctx.fillRect(meterX, meterY, meterWidth * Math.min(1, Math.max(0.02, level)), 3);
  });

  return (
    <div className="relative h-full w-full overflow-hidden bg-ink-950 text-white">
      <canvas ref={canvasRef} className="absolute inset-0 h-full w-full" />

      {/* Barra superiore */}
      <div className="pointer-events-none absolute inset-x-0 top-0 z-10 flex flex-wrap items-start justify-between gap-2 bg-gradient-to-b from-black/45 to-transparent p-3 sm:p-4">
        <div className="pointer-events-auto flex items-center gap-3">
          <span className="font-display text-base font-bold tracking-[0.25em] text-white sm:text-lg">
            VJ <span className="text-decka">MODE</span>
          </span>
          <div className="hidden flex-col gap-0.5 sm:flex">
            <span className="text-[10px] font-semibold tracking-wide" style={{ color: 'var(--deck-a)' }}>
              A · {decks.A.track ? decks.A.track.title : 'NESSUN BRANO'}
            </span>
            <span className="text-[10px] font-semibold tracking-wide" style={{ color: 'var(--deck-b)' }}>
              B · {decks.B.track ? decks.B.track.title : 'NESSUN BRANO'}
            </span>
          </div>
        </div>

        <div className="pointer-events-auto flex items-center gap-1.5">
          {MODES.map((item) => {
            const active = mode === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setMode(item.id)}
                className={`rounded-md border px-2.5 py-1.5 text-[10px] font-bold tracking-wider transition ${
                  active
                    ? 'border-decka bg-decka/15 text-decka'
                    : 'border-white/10 bg-white/5 text-white/55 hover:bg-white/10 hover:text-white'
                }`}
              >
                {item.label}
              </button>
            );
          })}
          <button
            type="button"
            onClick={() => setView('decks')}
            className="ml-1 rounded-md border border-white/15 bg-white/10 px-3 py-1.5 text-[10px] font-bold tracking-wider text-white/80 transition hover:bg-white/20 hover:text-white"
          >
            ESCI
          </button>
        </div>
      </div>

      {/* Controlli inferiori: trasporto rapido + crossfader */}
      <div className="absolute inset-x-0 bottom-0 z-10 flex justify-center p-3 sm:p-4">
        <div className="panel flex w-full max-w-xl flex-col gap-2.5 px-3 py-2.5 sm:flex-row sm:items-center sm:gap-4">
          <div className="flex items-center gap-1.5">
            <TransportPill
              label="A"
              playing={playingA}
              accent="var(--deck-a)"
              disabled={!decks.A.track}
              onClick={() => togglePlay('A')}
            />
            <TransportPill
              label="B"
              playing={playingB}
              accent="var(--deck-b)"
              disabled={!decks.B.track}
              onClick={() => togglePlay('B')}
            />
          </div>
          <div className="min-w-0 flex-1">
            <Crossfader value={crossfader} onChange={setCrossfader} />
          </div>
        </div>
      </div>
    </div>
  );
}

function TransportPill({
  label,
  playing,
  accent,
  disabled,
  onClick,
}: {
  label: string;
  playing: boolean;
  accent: string;
  disabled?: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      title={`Play/Pausa Deck ${label}`}
      className={`flex h-9 w-11 flex-col items-center justify-center rounded-md border text-[9px] font-bold tracking-wider transition ${
        disabled ? 'opacity-35' : ''
      }`}
      style={
        playing
          ? {
              background: accent,
              borderColor: accent,
              color: 'var(--on-accent)',
              boxShadow: `0 0 12px -3px ${accent}`,
            }
          : { borderColor: 'var(--line-strong)', background: 'var(--inset)', color: accent }
      }
    >
      <span className="text-[11px]">{playing ? '❚❚' : '▶'}</span>
      <span>{label}</span>
    </button>
  );
}

/* ------------------------------------------------------------------ */
/* Modalità grafiche                                                   */
/* ------------------------------------------------------------------ */

function drawNebula(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  elapsed: number,
  delta: number,
  level: number,
  bass: number,
  beat: number,
  colorA: RGB,
  colorB: RGB,
  weightB: number,
): void {
  const cx = width / 2;
  const cy = height / 2;
  const t = elapsed / 1000;
  const minDim = Math.min(width, height);
  const sweep = ((t * 0.35) % 1) * Math.PI * 2;

  // Onde concentriche
  for (let ring = 0; ring < 7; ring += 1) {
    const progress = ((t * (0.25 + bass * 0.4) + ring / 7) % 1);
    const radius = progress * minDim * 0.62 + beat * 14;
    const alpha = (1 - progress) * (0.25 + level * 0.55);
    const color = ring % 2 === 0 ? colorA : colorB;
    ctx.strokeStyle = rgba(mixColor(color, colorA, weightB * 0.25), alpha);
    ctx.lineWidth = 1.5 + bass * 3;
    ctx.beginPath();
    ctx.arc(cx, cy, Math.max(1, radius), 0, Math.PI * 2);
    ctx.stroke();
  }

  // Particelle orbitali: metà colorate Deck A, metà Deck B.
  const particleCount = 84;
  for (let i = 0; i < particleCount; i += 1) {
    const isB = i % 2 === 1;
    const weight = isB ? weightB : 1 - weightB;
    if (weight < 0.03) continue;
    const seed = i * 137.508;
    const angle = (seed * Math.PI) / 180 + t * (isB ? -0.35 : 0.28) * (0.5 + bass);
    const orbitBase = (0.12 + ((i * 53) % 100) / 260) * minDim;
    const wobble = Math.sin(t * (1.2 + (i % 5) * 0.22) + i) * (0.04 + bass * 0.12) * minDim;
    const radius = orbitBase * (0.75 + level * 0.35 + beat * 0.12) + wobble;
    const x = cx + Math.cos(angle) * radius;
    const y = cy + Math.sin(angle) * radius * 0.82;
    const size = (1.5 + ((i % 4) * 1.4) + level * 5 + beat * 4) * weight;
    const color = isB ? colorB : colorA;
    ctx.fillStyle = rgba(color, 0.35 + weight * 0.55);
    ctx.beginPath();
    ctx.arc(x, y, Math.max(0.6, size), 0, Math.PI * 2);
    ctx.fill();
  }

  // Raggio rotante
  ctx.strokeStyle = rgba(mixColor(colorA, colorB, weightB), 0.18 + beat * 0.3);
  ctx.lineWidth = 1 + beat * 2;
  ctx.beginPath();
  ctx.moveTo(cx, cy);
  ctx.lineTo(cx + Math.cos(sweep) * minDim * 0.58, cy + Math.sin(sweep) * minDim * 0.58);
  ctx.stroke();

  // Nucleo
  const coreRadius = minDim * (0.055 + bass * 0.07 + beat * 0.03);
  const core = ctx.createRadialGradient(cx, cy, 0, cx, cy, coreRadius * 2.2);
  core.addColorStop(0, rgba(mixColor(colorA, colorB, weightB), 0.95));
  core.addColorStop(0.5, rgba(mixColor(colorA, colorB, weightB), 0.35));
  core.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = core;
  ctx.beginPath();
  ctx.arc(cx, cy, coreRadius * 2.2 + delta * 0.001, 0, Math.PI * 2);
  ctx.fill();
}

function drawSpectrum(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  elapsed: number,
  level: number,
  bass: number,
  beat: number,
  colorA: RGB,
  colorB: RGB,
  weightB: number,
): void {
  const t = elapsed / 1000;
  const bars = 56;
  const gap = Math.max(2, width * 0.003);
  const totalW = width * 0.86;
  const barW = Math.max(2, (totalW - gap * (bars - 1)) / bars);
  const startX = (width - totalW) / 2;
  const midY = height * 0.5;
  const maxH = height * 0.32;

  // Linea centrale
  ctx.strokeStyle = rgba(mixColor(colorA, colorB, weightB), 0.25 + beat * 0.35);
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(startX, midY);
  ctx.lineTo(startX + totalW, midY);
  ctx.stroke();

  for (let i = 0; i < bars; i += 1) {
    const pos = i / (bars - 1);
    const color = mixColor(colorA, colorB, pos);
    const envelope = Math.sin(pos * Math.PI);
    const wave1 = 0.5 + 0.5 * Math.sin(t * 2.2 + i * 0.37);
    const wave2 = 0.5 + 0.5 * Math.sin(-t * 3.1 + i * 0.73 + 1.4);
    const energy = (wave1 * 0.55 + wave2 * 0.45) * (0.25 + level * 0.9) + bass * 0.35 * (i % 4 === 0 ? 1 : 0.5);
    const h = Math.max(2, (0.05 + energy * 0.75 + beat * 0.12) * maxH * (0.35 + envelope * 0.65));
    const x = startX + i * (barW + gap);
    const alpha = 0.35 + energy * 0.55;
    ctx.fillStyle = rgba(color, Math.min(1, alpha));
    const w = Math.max(1.5, barW);
    ctx.fillRect(x, midY - h, w, h);
    ctx.fillRect(x, midY + 2, w, h * 0.72);
  }

  // Onda sinusoidale sovrapposta
  ctx.strokeStyle = rgba(mixColor(colorA, colorB, weightB), 0.65);
  ctx.lineWidth = 2 + beat * 2;
  ctx.beginPath();
  for (let x = 0; x <= width; x += 6) {
    const p = x / width;
    const amp = (height * 0.1) * (0.35 + level * 0.9) * Math.sin(p * Math.PI);
    const y = midY + Math.sin(p * 18 + t * 3.4) * amp;
    if (x === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.stroke();
}

function drawTunnel(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  elapsed: number,
  level: number,
  bass: number,
  beat: number,
  colorA: RGB,
  colorB: RGB,
  weightB: number,
): void {
  const cx = width / 2;
  const cy = height / 2;
  const t = elapsed / 1000;
  const maxR = Math.hypot(width, height) * 0.55;

  // Raggi radiali rotanti
  const rays = 24;
  for (let i = 0; i < rays; i += 1) {
    const angle = (i / rays) * Math.PI * 2 + t * 0.25;
    const inner = maxR * (0.22 + bass * 0.08);
    const outer = maxR * (0.85 + level * 0.15);
    const color = i % 2 === 0 ? colorA : colorB;
    ctx.strokeStyle = rgba(mixColor(color, mixColor(colorA, colorB, weightB), weightB * 0.5), 0.1 + beat * 0.25);
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(angle) * inner, cy + Math.sin(angle) * inner);
    ctx.lineTo(cx + Math.cos(angle) * outer, cy + Math.sin(angle) * outer);
    ctx.stroke();
  }

  // Anelli in prospettiva (tunnel)
  const ringCount = 16;
  for (let i = 0; i < ringCount; i += 1) {
    const progress = (i / ringCount + t * (0.18 + bass * 0.5)) % 1;
    const radius = progress * maxR;
    const k = ringCount > 1 ? i / (ringCount - 1) : 0;
    const color = mixColor(mixColor(colorA, colorB, k), mixColor(colorA, colorB, weightB), 0.4);
    const alpha = (0.12 + (1 - progress) * 0.35) * (0.6 + level * 0.7);
    ctx.strokeStyle = rgba(color, Math.min(1, alpha));
    ctx.lineWidth = 1 + (1 - progress) * 2.2 + beat * 2;
    const sides = 4 + (i % 3);
    drawPolygon(ctx, cx, cy, Math.max(2, radius), sides, t * (i % 2 === 0 ? 0.4 : -0.3));
  }

  // Centro pulsante
  const r = maxR * (0.04 + bass * 0.07 + beat * 0.03);
  const center = ctx.createRadialGradient(cx, cy, 0, cx, cy, r * 2.5);
  center.addColorStop(0, rgba(mixColor(colorA, colorB, weightB), 0.9));
  center.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = center;
  ctx.beginPath();
  ctx.arc(cx, cy, r * 2.5, 0, Math.PI * 2);
  ctx.fill();
}

function drawPolygon(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  radius: number,
  sides: number,
  rotation: number,
): void {
  ctx.beginPath();
  for (let i = 0; i <= sides; i += 1) {
    const angle = rotation + (i / sides) * Math.PI * 2;
    const x = cx + Math.cos(angle) * radius;
    const y = cy + Math.sin(angle) * radius;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.stroke();
}
