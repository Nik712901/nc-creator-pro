import { useLayoutEffect, useRef, useState, type CSSProperties } from 'react';
import { cn } from '@/utils/cn';

interface MarqueeTextProps {
  /** Testo da mostrare; quando supera la larghezza del box scatta la marquee. */
  text: string;
  className?: string;
  /** Durata dell'animazione in secondi (default 14s). */
  duration?: number;
}

/**
 * Testo con marquee orizzontale: se il contenuto supera la larghezza del
 * container (overflow hidden), scorre in modo continuo in orizzontale.
 */
export default function MarqueeText({ text, className, duration = 14 }: MarqueeTextProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState(false);
  const [offset, setOffset] = useState(0);

  useLayoutEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const check = () => {
      const overflow = el.scrollWidth - el.clientWidth;
      const next = overflow > 1 ? Math.max(40, overflow) : 0;
      setOffset((current) => (Math.abs(current - next) < 0.5 ? current : next));
      setActive(next > 0);
    };
    check();
    const observer = new ResizeObserver(check);
    if (el) observer.observe(el);
    return () => observer.disconnect();
  }, [text]);

  if (!active) {
    return (
      <div ref={containerRef} className={cn('overflow-hidden', className)}>
        <span className="block truncate">{text}</span>
      </div>
    );
  }

  return (
    <div ref={containerRef} className={cn('overflow-hidden', className)}>
      <div
        className="marquee-track"
        style={
          {
            animationDuration: `${duration}s`,
            '--marquee-dist': `${offset}px`,
          } as CSSProperties
        }
      >
        <span>{text}</span>
      </div>
    </div>
  );
}
