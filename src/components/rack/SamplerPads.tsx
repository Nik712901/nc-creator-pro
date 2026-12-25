/**
 * Rack SAMPLER: 12 pad con ICONE VISIVE (Air Horn, Siren, Explosion,
 * Applause, Saxo, Hands Up + drum/synth) triggerati con tap. Usa il
 * SamplerEngine del motore, che passa dalla catena master anti-clipping.
 */
import { useCallback, useRef, useState, type ReactNode } from 'react';
import { useConsole } from '@/context/ConsoleContext';
import { SamplerEngine, type SamplerId } from '@/engine/Sampler';

interface PadDef {
  id: SamplerId;
  label: string;
  color: string;
  icon: ReactNode;
}

const icon = {
  className: 'pad-icon',
  width: 16,
  height: 16,
  viewBox: '0 0 24 24',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 1.9,
  strokeLinecap: 'round' as const,
  strokeLinejoin: 'round' as const,
};

const PADS: PadDef[] = [
  {
    id: 'airhorn',
    label: 'AIR HORN',
    color: '#ff5c5c',
    icon: (
      <svg {...icon}>
        <path d="M3 10v4h4l6 5V5L7 10H3z" />
        <path d="M16 9c1.5 1 1.5 5 0 6" />
        <path d="M19 7c3 2.4 3 8.6 0 11" />
      </svg>
    ),
  },
  {
    id: 'siren',
    label: 'SIREN',
    color: '#ff9f1c',
    icon: (
      <svg {...icon}>
        <path d="M7 18v-5a5 5 0 0 1 10 0v5" />
        <rect x="5" y="18" width="14" height="3" rx="1" />
        <path d="M12 4V2M4.9 6.9 3.5 5.5M19.1 6.9l1.4-1.4" />
      </svg>
    ),
  },
  {
    id: 'explosion',
    label: 'EXPLOSION',
    color: '#ff3b30',
    icon: (
      <svg {...icon}>
        <path d="M12 2l1.8 5.4L19 5.6l-2.6 4.9L22 12l-5.6 1.5L19 18.4l-5.2-1.8L12 22l-1.8-5.4L5 18.4l2.6-4.9L2 12l5.6-1.5L5 5.6l5.2 1.8z" />
      </svg>
    ),
  },
  {
    id: 'applause',
    label: 'APPLAUSE',
    color: '#ffd60a',
    icon: (
      <svg {...icon}>
        <path d="M7 11V6a1.5 1.5 0 0 1 3 0v4" />
        <path d="M10 10V4.5a1.5 1.5 0 0 1 3 0V10" />
        <path d="M13 10V5.5a1.5 1.5 0 0 1 3 0V12" />
        <path d="M16 12v-1a1.5 1.5 0 0 1 3 0v3a7 7 0 0 1-7 7h-1a7 7 0 0 1-6-3.4L2.7 14a1.6 1.6 0 0 1 2.7-1.7L7 14" />
      </svg>
    ),
  },
  {
    id: 'saxo',
    label: 'SAXO',
    color: '#c77dff',
    icon: (
      <svg {...icon}>
        <path d="M9 3v9a5 5 0 0 0 10 0v-1" />
        <path d="M19 11h2v4a7 7 0 0 1-7 7h-2" />
        <path d="M6 3h6" />
        <circle cx="12" cy="8" r="0.6" fill="currentColor" />
        <circle cx="12" cy="11" r="0.6" fill="currentColor" />
      </svg>
    ),
  },
  {
    id: 'handsUp',
    label: 'HANDS UP',
    color: '#39ff14',
    icon: (
      <svg {...icon}>
        <path d="M8 13V5.5a1.5 1.5 0 0 1 3 0V12" />
        <path d="M11 12V4.5a1.5 1.5 0 0 1 3 0V12" />
        <path d="M14 12.5V6.5a1.5 1.5 0 0 1 3 0V14" />
        <path d="M17 14v-1.5a1.5 1.5 0 0 1 3 0V16a6 6 0 0 1-6 6h-2a6 6 0 0 1-5-2.7L4.5 16a1.6 1.6 0 0 1 2.6-1.8L8 15.5" />
      </svg>
    ),
  },
  {
    id: 'kick',
    label: 'KICK',
    color: '#f87171',
    icon: (
      <svg {...icon}>
        <circle cx="12" cy="12" r="8" />
        <circle cx="12" cy="12" r="3" fill="currentColor" />
      </svg>
    ),
  },
  {
    id: 'kickClap',
    label: 'CLAP',
    color: '#f472b6',
    icon: (
      <svg {...icon}>
        <path d="M9 11V5a1.4 1.4 0 0 1 2.8 0v5" />
        <path d="M11.8 10V4.4a1.4 1.4 0 0 1 2.8 0V11" />
        <path d="M14.6 11V6a1.4 1.4 0 0 1 2.8 0v7a6 6 0 0 1-6 6h-.8a6 6 0 0 1-4.6-2.2l-2.4-3a1.5 1.5 0 0 1 2.4-1.8L8 13.5" />
      </svg>
    ),
  },
  {
    id: 'laser',
    label: 'LASER',
    color: '#22d3ee',
    icon: (
      <svg {...icon}>
        <path d="M12 2v20" />
        <path d="M5 6l14 12M19 6L5 18" />
        <circle cx="12" cy="12" r="2.4" fill="currentColor" />
      </svg>
    ),
  },
  {
    id: 'riser',
    label: 'RISER',
    color: '#60a5fa',
    icon: (
      <svg {...icon}>
        <path d="M4 19h16" />
        <path d="M6 19l4-8 3 5 5-11" />
        <path d="M18 5h-4M18 5v4" />
      </svg>
    ),
  },
  {
    id: 'drop',
    label: 'DROP',
    color: '#a78bfa',
    icon: (
      <svg {...icon}>
        <path d="M12 3v13" />
        <path d="M7 12l5 5 5-5" />
        <path d="M5 21h14" />
      </svg>
    ),
  },
  {
    id: 'voxHey',
    label: 'VOX HEY',
    color: '#fbbf24',
    icon: (
      <svg {...icon}>
        <rect x="9" y="3" width="6" height="11" rx="3" />
        <path d="M5 11a7 7 0 0 0 14 0" />
        <path d="M12 18v3" />
      </svg>
    ),
  },
];

export function SamplerPads() {
  const { engine } = useConsole();
  const samplerRef = useRef<SamplerEngine | null>(null);
  if (!samplerRef.current) samplerRef.current = new SamplerEngine(engine);
  const sampler = samplerRef.current;

  const [activePad, setActivePad] = useState<SamplerId | null>(null);

  const trigger = useCallback(
    (pad: PadDef) => {
      sampler.play(pad.id);
      setActivePad(pad.id);
      window.setTimeout(() => {
        setActivePad((current) => (current === pad.id ? null : current));
      }, 160);
    },
    [sampler],
  );

  return (
    <div className="flex h-full min-h-0 flex-col gap-1 pb-1">
      <div className="sampler-header flex shrink-0 items-center justify-between">
        <span className="label-micro">SAMPLER PADS</span>
        <span className="label-micro text-white/35">12 PAD · ICONE</span>
      </div>
      <div className="grid min-h-0 flex-1 grid-cols-4 grid-rows-3 gap-1">
        {PADS.map((pad) => {
          const active = activePad === pad.id;
          return (
            <button
              key={pad.id}
              type="button"
              onPointerDown={(event) => {
                event.preventDefault();
                trigger(pad);
              }}
              title={pad.label}
              className="sampler-pad pad flex min-h-0 min-w-0 flex-col items-center justify-center gap-0.5 overflow-hidden text-[7.5px] font-bold tracking-wide transition"
              style={
                active
                  ? {
                      background: `color-mix(in srgb, ${pad.color} 19%, transparent)`,
                      borderColor: pad.color,
                      color: pad.color,
                      boxShadow: `0 0 16px -2px ${pad.color}`,
                    }
                  : {
                      color: `color-mix(in srgb, ${pad.color} 80%, transparent)`,
                      borderColor: `color-mix(in srgb, ${pad.color} 25%, transparent)`,
                      background: `linear-gradient(180deg, color-mix(in srgb, ${pad.color} 8%, transparent), var(--card-alt))`,
                    }
              }
            >
              {pad.icon}
              <span className="max-w-full truncate leading-none">{pad.label}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}