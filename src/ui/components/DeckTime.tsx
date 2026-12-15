import { useEffect, useState } from 'react';
import type { DJEngine } from '@/engine/DJEngine';
import type { DeckSide } from '@/ui/types';
import { formatTime } from '@/ui/types';

interface DeckTimeProps {
  engine: DJEngine;
  side: DeckSide;
  className?: string;
}

/** Tempo corrente / durata aggiornato via requestAnimationFrame senza re-render globali. */
export default function DeckTime({ engine, side, className = '' }: DeckTimeProps) {
  const [text, setText] = useState('00:00 / 00:00');

  useEffect(() => {
    let raf = 0;
    let last = 0;
    const tick = (now: number) => {
      if (now - last > 120) {
        last = now;
        const pos = engine.getPosition(side);
        const dur = engine.getDuration(side);
        setText(`${formatTime(pos)} / ${formatTime(dur)}`);
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [engine, side]);

  return <span className={`deck-time ${className}`.trim()}>{text}</span>;
}
