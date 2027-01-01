/**
 * Braccio giradischi realistico (stile Technics SL-1200 + testina Ortofon
 * Concorde): perno metallico con vite e anello neon, contrappeso cilindrico,
 * tubo cromato a S con riflesso speculare, testina affusolata con puntina LED.
 *
 * Fisica: in standby il braccio e verticale fuori dal piatto (restAngle -30),
 * in play ruota sul solco da -10 (bordo esterno) a +35 (interno) seguendo
 * progress 0..1. La transizione e gestita via CSS con un leggero overshoot.
 */
import { useId } from 'react';

export interface TonearmProps {
  size: 'large' | 'compact';
  color: string;
  isPlaying: boolean;
  /** Avanzamento brano 0..1 (0 = solco esterno, 1 = centro disco). */
  progress: number;
  /** Energia basse frequenze 0..1 per luce/ombra dinamica. */
  bassLevel?: number;
}

/** Coordinate del perno nel viewBox 100x100 (alto a destra, fuori dal vinile). */
const PIVOT_X = 93;
const PIVOT_Y = 6;
/** Rotazione locale del tubo: il disegno base punta in basso (90deg). */
const BASE_ANGLE = 25;

function clamp01(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.max(0, Math.min(1, value));
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

export function Tonearm({
  size,
  color,
  isPlaying,
  progress,
  bassLevel = 0,
}: TonearmProps) {
  const uid = useId().replace(/:/g, '');
  const chromeId = `ta-chrome-${uid}`;
  const metalId = `ta-metal-${uid}`;
  const pivotBaseId = `ta-pivbase-${uid}`;
  const pivotHubId = `ta-pivhub-${uid}`;
  const bodyId = `ta-body-${uid}`;
  const shadowId = `ta-shadow-${uid}`;

  const isCompact = size === 'compact';
  const p = clamp01(progress);
  const bass = clamp01(bassLevel);

  const restAngle = -30;
  const playAngle = lerp(-10, 35, p);
  const angle = isPlaying ? playAngle : restAngle;

  const glow = (isCompact ? 2.2 : 2.8) + bass * 2.2;
  const stylusHaloOpacity = 0.28 + bass * 0.5 + (isPlaying ? 0.18 : 0);
  const shadowOpacity = 0.28 + bass * 0.24 + (isPlaying ? 0.08 : 0);

  return (
    <div
      className={`tonearm-root tonearm-${size}`}
      aria-hidden="true"
      style={{
        transform: `rotate(${angle.toFixed(2)}deg)`,
        transformOrigin: `${PIVOT_X}% ${PIVOT_Y}%`,
        color,
      }}
    >
      <svg viewBox="0 0 100 100" preserveAspectRatio="xMidYMid meet">
        <defs>
          {/* Cromatura con banda speculare per il tubo a S */}
          <linearGradient id={chromeId} x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#3a3f45" />
            <stop offset="16%" stopColor="#f8fafc" />
            <stop offset="32%" stopColor="#b3bac1" />
            <stop offset="48%" stopColor="#555c63" />
            <stop offset="64%" stopColor="#f1f4f7" />
            <stop offset="82%" stopColor="#8b9299" />
            <stop offset="100%" stopColor="#262a2e" />
          </linearGradient>

          {/* Metallo scuro tornito per contrappeso e raccordi */}
          <linearGradient id={metalId} x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#0d0f11" />
            <stop offset="18%" stopColor="#3f454c" />
            <stop offset="38%" stopColor="#cfd5da" />
            <stop offset="52%" stopColor="#6f767d" />
            <stop offset="78%" stopColor="#1a1d20" />
            <stop offset="100%" stopColor="#050607" />
          </linearGradient>

          {/* Base metallica lucida del perno */}
          <radialGradient id={pivotBaseId} cx="34%" cy="28%" r="72%">
            <stop offset="0%" stopColor="#ffffff" />
            <stop offset="28%" stopColor="#c8cdd2" />
            <stop offset="62%" stopColor="#6a7178" />
            <stop offset="100%" stopColor="#16191c" />
          </radialGradient>

          {/* Vite centrale del perno */}
          <radialGradient id={pivotHubId} cx="36%" cy="30%" r="70%">
            <stop offset="0%" stopColor="#f6f8fa" />
            <stop offset="45%" stopColor="#9aa1a8" />
            <stop offset="100%" stopColor="#25292d" />
          </radialGradient>

          {/* Corpo testina Ortofon Concorde */}
          <linearGradient id={bodyId} x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#4a5057" />
            <stop offset="28%" stopColor="#202429" />
            <stop offset="72%" stopColor="#101215" />
            <stop offset="100%" stopColor="#060708" />
          </linearGradient>

          <filter id={shadowId} x="-60%" y="-60%" width="220%" height="220%">
            <feGaussianBlur stdDeviation={isCompact ? 1.35 : 1.7} />
          </filter>
        </defs>

        {/* Base fissa del perno con anello neon e vite */}
        <g className="tonearm-pivot">
          <circle cx={PIVOT_X} cy={PIVOT_Y} r="5.35" fill="#0b0d0f" opacity="0.6" />
          <circle
            cx={PIVOT_X}
            cy={PIVOT_Y}
            r="5.05"
            fill={`url(#${pivotBaseId})`}
            stroke="#080a0c"
            strokeWidth="0.7"
          />
          <circle
            cx={PIVOT_X}
            cy={PIVOT_Y}
            r="4.35"
            fill="none"
            stroke={color}
            strokeWidth="0.95"
            style={{ filter: `drop-shadow(0 0 ${glow}px ${color})` }}
          />
          <circle
            cx={PIVOT_X}
            cy={PIVOT_Y}
            r="2.9"
            fill={`url(#${pivotHubId})`}
            stroke="#15181b"
            strokeWidth="0.5"
          />
          <line
            x1={PIVOT_X - 1.75}
            y1={PIVOT_Y + 0.95}
            x2={PIVOT_X + 1.75}
            y2={PIVOT_Y - 0.95}
            stroke="#0b0d0f"
            strokeWidth="1.05"
            strokeLinecap="round"
          />
          <circle cx={PIVOT_X - 0.85} cy={PIVOT_Y - 0.95} r="0.42" fill="rgba(255,255,255,0.85)" />
          {/* Leva di sollevamento (cue lever) */}
          <path
            d={`M ${PIVOT_X + 4.1} ${PIVOT_Y + 3.4} L ${PIVOT_X + 6.1} ${PIVOT_Y + 6.4}`}
            stroke={`url(#${chromeId})`}
            strokeWidth="1.35"
            strokeLinecap="round"
          />
          <circle cx={PIVOT_X + 6.2} cy={PIVOT_Y + 6.55} r="0.8" fill="#d8dde1" stroke="#17191c" strokeWidth="0.3" />
        </g>

        {/* Gruppo braccio: disegnato verticale e ruotato di BASE_ANGLE sul perno */}
        <g transform={`rotate(${BASE_ANGLE} ${PIVOT_X} ${PIVOT_Y})`}>
          {/* Ombra dinamica proiettata sul piatto */}
          <g
            className="tonearm-shadow"
            transform="translate(2.7 3.3)"
            opacity={shadowOpacity}
            filter={`url(#${shadowId})`}
          >
            <rect x="90.1" y="-4.7" width="5.8" height="7" rx="2.3" fill="#000" />
            <path
              d="M 93 10.8 L 93 16.5 C 96.6 19.2, 96.8 23.8, 93 26.8 C 89.2 29.8, 89.4 34.4, 93 37.2 L 93 41.8"
              fill="none"
              stroke="#000"
              strokeWidth="4.2"
              strokeLinecap="round"
            />
            <path
              d="M 90.2 42.4 C 89.3 44.2, 89.6 46.6, 91.2 48.8 L 93 51 L 94.8 48.8 C 96.4 46.6, 96.7 44.2, 95.8 42.4 C 95.3 41.5, 94.2 41, 93 41 C 91.8 41, 90.7 41.5, 90.2 42.4 Z"
              fill="#000"
            />
            <ellipse cx="93" cy="52" rx="5.4" ry="2.3" fill="#000" />
          </g>

          {/* Contrappeso cilindrico dietro il perno */}
          <rect x="90.1" y="-4.6" width="5.8" height="6.8" rx="2.3" fill={`url(#${metalId})`} stroke="rgba(255,255,255,0.18)" strokeWidth="0.35" />
          <rect x="91.25" y="-3.8" width="0.85" height="5.2" rx="0.42" fill="rgba(255,255,255,0.32)" />
          <rect x="93.85" y="-3.6" width="0.6" height="4.8" rx="0.3" fill="rgba(0,0,0,0.45)" />
          <rect x="90.8" y="1.25" width="4.4" height="1.35" rx="0.65" fill="#b9c0c7" stroke="#202428" strokeWidth="0.25" />
          <line x1="91.6" y1="-3.6" x2="91.6" y2="1.2" stroke="rgba(0,0,0,0.4)" strokeWidth="0.35" />
          <line x1="94.3" y1="-3.6" x2="94.3" y2="1.2" stroke="rgba(255,255,255,0.2)" strokeWidth="0.35" />

          {/* Tubo cromato a S (stile Technics SL-1200) con riflesso speculare */}
          <path
            d="M 93 10.8 L 93 16.5 C 96.6 19.2, 96.8 23.8, 93 26.8 C 89.2 29.8, 89.4 34.4, 93 37.2 L 93 41.8"
            fill="none"
            stroke="#0c0e10"
            strokeWidth={isCompact ? 4.05 : 3.8}
            strokeLinecap="round"
            opacity="0.92"
          />
          <path
            d="M 93 10.8 L 93 16.5 C 96.6 19.2, 96.8 23.8, 93 26.8 C 89.2 29.8, 89.4 34.4, 93 37.2 L 93 41.8"
            fill="none"
            stroke={`url(#${chromeId})`}
            strokeWidth={isCompact ? 2.85 : 2.65}
            strokeLinecap="round"
          />
          <path
            d="M 92.25 12.2 L 92.25 16.2 C 95.5 19.2, 95.7 23.6, 92.3 26.8 C 88.7 30, 88.9 34.2, 92.2 37.1 L 92.2 41.2"
            fill="none"
            stroke="rgba(255,255,255,0.62)"
            strokeWidth={isCompact ? 0.55 : 0.65}
            strokeLinecap="round"
          />
          <path
            d="M 94.15 14.4 L 94.15 16.9 C 96.3 19.5, 96.5 23.4, 93.9 26.1"
            fill="none"
            stroke="rgba(0,0,0,0.38)"
            strokeWidth="0.5"
            strokeLinecap="round"
          />

          {/* Collare metallico della testina */}
          <rect x="90.55" y="39.3" width="4.9" height="2.4" rx="0.85" fill={`url(#${metalId})`} stroke="#0d0f11" strokeWidth="0.35" />
          <rect x="91.3" y="39.65" width="0.75" height="1.7" rx="0.35" fill="rgba(255,255,255,0.42)" />

          {/* Testina Ortofon Concorde affusolata */}
          <path
            d="M 90.2 42.4 C 89.25 44.2, 89.6 46.6, 91.2 48.8 L 93 51 L 94.8 48.8 C 96.4 46.6, 96.75 44.2, 95.8 42.4 C 95.3 41.5, 94.2 41, 93 41 C 91.8 41, 90.7 41.5, 90.2 42.4 Z"
            fill={`url(#${bodyId})`}
            stroke="rgba(255,255,255,0.22)"
            strokeWidth="0.35"
          />
          {/* Fascia colore + riflesso lucido sulla testina */}
          <path
            d="M 90.85 42.65 C 90.45 44.3, 90.8 46.2, 92 48.2"
            fill="none"
            stroke={color}
            strokeWidth="1.05"
            strokeLinecap="round"
            opacity="0.92"
            style={{ filter: `drop-shadow(0 0 1.6px ${color})` }}
          />
          <path
            d="M 94.55 42.8 C 94.85 44.3, 94.5 46.1, 93.55 47.9"
            fill="none"
            stroke="rgba(255,255,255,0.32)"
            strokeWidth="0.5"
            strokeLinecap="round"
          />
          <rect x="90.65" y="42.65" width="4.7" height="1.05" rx="0.5" fill={color} opacity="0.82" />

          {/* Cantilever e puntina LED */}
          <line x1="93" y1="50.6" x2="93" y2="52" stroke="#e7ebee" strokeWidth="0.72" strokeLinecap="round" />
          <g className={`stylus-led${isPlaying ? ' playing' : ''}`}>
            <circle
              cx="93"
              cy="52.15"
              r={isCompact ? 1.8 : 2.1}
              fill={color}
              opacity={stylusHaloOpacity}
              style={{ filter: `drop-shadow(0 0 ${glow}px ${color})` }}
            />
            <circle cx="93" cy="52.15" r="0.68" fill="#ffffff" stroke={color} strokeWidth="0.28" />
          </g>
        </g>
      </svg>
    </div>
  );
}

export default Tonearm;
