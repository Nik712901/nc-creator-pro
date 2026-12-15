import type { CSSProperties } from 'react';
import type { DeckSide } from '@/ui/types';

export function coverPalette(title: string, side: DeckSide): { from: string; via: string; to: string; hue: number } {
  let hash = side === 'A' ? 17 : 91;
  for (let i = 0; i < title.length; i += 1) {
    hash = (hash * 31 + title.charCodeAt(i)) % 100000;
  }
  const hue = (hash * 7) % 360;
  const baseHue = side === 'A' ? 195 : 285;
  const h1 = title ? hue : baseHue;
  const h2 = (h1 + 55) % 360;
  const h3 = (h1 + 300) % 360;
  return {
    from: `hsl(${h1} 82% 58%)`,
    via: `hsl(${h2} 76% 42%)`,
    to: `hsl(${h3} 70% 16%)`,
    hue: h1,
  };
}

export function coverInitials(title: string): string {
  const clean = title.trim();
  if (!clean) return 'NC';
  const words = clean.split(/\s+/).filter(Boolean);
  if (words.length >= 2) return (words[0][0] + words[1][0]).toUpperCase();
  return clean.slice(0, 2).toUpperCase();
}

interface CoverArtProps {
  title: string;
  side: DeckSide;
  className?: string;
  style?: CSSProperties;
}

export default function CoverArt({ title, side, className = '', style }: CoverArtProps) {
  if (!title) {
    return (
      <div className={`cover-art cover-art--empty ${className}`.trim()} style={style} aria-hidden>
        <span className="cover-art__brand">NC</span>
      </div>
    );
  }
  const palette = coverPalette(title, side);
  return (
    <div
      className={`cover-art ${className}`.trim()}
      style={{
        background: `linear-gradient(135deg, ${palette.from} 0%, ${palette.via} 52%, ${palette.to} 100%)`,
        ...style,
      }}
      aria-label={`Copertina ${title}`}
    >
      <span className="cover-art__rings" aria-hidden />
      <span className="cover-art__initials">{coverInitials(title)}</span>
      <span className="cover-art__shine" aria-hidden />
    </div>
  );
}
