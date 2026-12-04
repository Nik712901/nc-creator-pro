import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { cn } from '@/utils/cn';

interface AutoFitStageProps {
  children: ReactNode;
  enabled?: boolean;
  minScale?: number;
  className?: string;
}

const DESIGN_WIDTH = 1024;
const DESIGN_HEIGHT = 620;

function readViewportSize(): { width: number; height: number } {
  if (typeof window === 'undefined') return { width: 0, height: 0 };
  return {
    width: Math.max(1, window.innerWidth),
    height: Math.max(1, window.innerHeight),
  };
}

/**
 * Stima sincrona dello scale iniziale dalle dimensioni reali della finestra.
 * Serve a evitare il frame a scala 1 prima della misura nel layout effect.
 */
function computeInitialScale(enabled: boolean, minScale: number): number {
  if (!enabled || typeof window === 'undefined') return 1;
  const { width, height } = readViewportSize();
  const canvasScale = Math.min(width / DESIGN_WIDTH, height / DESIGN_HEIGHT);
  return Math.max(minScale, Math.min(1, canvasScale));
}

/**
 * Auto-Fit Responsive Engine.
 *
 * Misura l'altezza naturale della consolle alla larghezza disponibile, poi applica
 * uno scaling proporzionale (transform) quando lo schermo e' troppo basso.
 * La larghezza logica viene compensata (100 / scale) cosi' dopo la trasformazione
 * la consolle riempie sempre il 100% dello schermo, senza bande laterali e senza tagli.
 */
export default function AutoFitStage({
  children,
  enabled = true,
  minScale = 0.38,
  className,
}: AutoFitStageProps) {
  const hostRef = useRef<HTMLDivElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  const rafRef = useRef<number | null>(null);
  // Fino a un vero resize della finestra lo zoom resta congelato: nessuna
  // rimisurazione da ResizeObserver/font/layout che possa far "saltare" la UI.
  const resizeArmedRef = useRef(false);
  const [scale, setScale] = useState(() => computeInitialScale(enabled, minScale));

  const measure = useCallback(() => {
    if (!enabled) {
      setScale(1);
      return;
    }

    const host = hostRef.current;
    const content = contentRef.current;
    if (!host || !content) return;

    const hostWidth = host.clientWidth;
    const hostHeight = host.clientHeight;
    if (hostWidth < 2 || hostHeight < 2) return;

    // Canvas logico della consolle: 1024 × 620. Su smartphone in orizzontale
    // lo scaling viene calcolato su ENTRAMBE le dimensioni, esattamente come
    // Math.min(window.innerWidth / 1024, window.innerHeight / 620), così i
    // piatti non vengono mai tagliati in basso.
    const designWidth = hostWidth < DESIGN_WIDTH ? DESIGN_WIDTH : hostWidth;

    // Misura l'altezza naturale alla larghezza di progetto.
    const previous = {
      width: content.style.width,
      height: content.style.height,
      transform: content.style.transform,
    };
    content.style.transform = 'none';
    content.style.width = `${designWidth}px`;
    content.style.height = 'auto';
    const naturalHeight = content.scrollHeight;

    content.style.width = previous.width;
    content.style.height = previous.height;
    content.style.transform = previous.transform;

    // 1) scala sul canvas 1024×620 (smartphone/tablet in orizzontale)
    // 2) scala di sicurezza sull'altezza naturale (nessun taglio)
    const canvasScale = Math.min(hostWidth / DESIGN_WIDTH, hostHeight / DESIGN_HEIGHT);
    const fitScale = Math.min(1, hostWidth / designWidth, hostHeight / Math.max(naturalHeight, 1));
    const nextScale = Math.max(minScale, Math.min(canvasScale, fitScale));

    setScale((current) => (Math.abs(current - nextScale) < 0.002 ? current : nextScale));
  }, [enabled, minScale]);

  const scheduleMeasure = useCallback(() => {
    if (!resizeArmedRef.current) return;
    if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
    rafRef.current = requestAnimationFrame(() => {
      rafRef.current = null;
      measure();
    });
  }, [measure]);

  useLayoutEffect(() => {
    // Misura sincrona prima del primo paint: la consolle non viene mai
    // mostrata a scala 1 per un frame e poi ridimensionata.
    measure();

    const host = hostRef.current;
    const content = contentRef.current;
    const observer = new ResizeObserver(() => {
      // Solo dopo un resize reale della finestra accettiamo ricalcoli.
      if (!resizeArmedRef.current) return;
      scheduleMeasure();
    });
    if (host) observer.observe(host);
    if (content) observer.observe(content);

    let lastFullscreenAt = 0;
    const handleWindowResize = () => {
      // Il resize generato da uscita/entrata fullscreen non deve causare sfarfallio.
      if (Date.now() - lastFullscreenAt < 800) return;
      resizeArmedRef.current = true;
      scheduleMeasure();
    };

    const handleFullscreenChange = () => {
      // Nessun ricalcolo su fullscreen: evita sfarfallio/ridimensionamento dischi.
      lastFullscreenAt = Date.now();
    };

    window.addEventListener('resize', handleWindowResize);
    window.addEventListener('orientationchange', handleWindowResize);
    document.addEventListener('fullscreenchange', handleFullscreenChange);
    // Safari/vecchi WebKit (desktop) usano il prefisso webkit.
    document.addEventListener('webkitfullscreenchange', handleFullscreenChange as EventListener);

    return () => {
      observer.disconnect();
      window.removeEventListener('resize', handleWindowResize);
      window.removeEventListener('orientationchange', handleWindowResize);
      document.removeEventListener('fullscreenchange', handleFullscreenChange);
      document.removeEventListener('webkitfullscreenchange', handleFullscreenChange as EventListener);
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
    };
  }, [measure, scheduleMeasure]);

  // Correzione di sicurezza: attiva solo dopo un resize reale, così il primo
  // mount non innesca cicli di setScale che producono sfarfallio.
  useEffect(() => {
    if (!enabled || !resizeArmedRef.current) return;
    const id = requestAnimationFrame(() => {
      if (!resizeArmedRef.current) return;
      const content = contentRef.current;
      if (!content) return;
      const overflow = content.scrollHeight - content.clientHeight;
      if (overflow > 2 && content.scrollHeight > 0) {
        setScale((current) =>
          Math.max(minScale, current * (content.clientHeight / content.scrollHeight) * 0.995),
        );
      }
    });
    return () => cancelAnimationFrame(id);
  }, [enabled, minScale, scale]);

  return (
    <div ref={hostRef} className={cn('relative h-full w-full overflow-hidden', className)}>
      <div
        ref={contentRef}
        className="absolute left-0 top-0 origin-top-left will-change-transform"
        style={{
          width: `${100 / scale}%`,
          height: `${100 / scale}%`,
          transform: `scale(${scale})`,
        }}
      >
        {children}
      </div>
    </div>
  );
}
