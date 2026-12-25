import { useEffect, useRef, useState, type RefObject } from 'react';

/**
 * Misura il contenitore e restituisce il lato del massimo quadrato che vi
 * entra (min del content-box). Misura in modo sincrono al mount ( affidabile
 * anche se il ResizeObserver viene rimandato) e poi osserva i resize.
 * Garantisce che piatti/cover restino sempre perfetti cerchi.
 */
export function useFitSquare<T extends HTMLElement>(): [RefObject<T>, number] {
  const ref = useRef<T>(null);
  const [size, setSize] = useState(0);

  useEffect(() => {
    const element = ref.current;
    if (!element) return;

    const measure = () => {
      const style = getComputedStyle(element);
      const padX = parseFloat(style.paddingLeft) + parseFloat(style.paddingRight);
      const padY = parseFloat(style.paddingTop) + parseFloat(style.paddingBottom);
      const width = element.clientWidth - padX;
      const height = element.clientHeight - padY;
      setSize(Math.max(0, Math.floor(Math.min(width, height))));
    };

    // Misura immediata al mount (il layout e gia stabilizzato in useEffect).
    measure();

    const observer = new ResizeObserver(measure);
    observer.observe(element);
    // Fallback: window resize (alcune WebView limitano il ResizeObserver).
    window.addEventListener('resize', measure);
    // Fallback ulteriore: ricontrollo leggero (cambi layout da switch 2/4-DECK,
    // pannelli ridimensionati o finestra non visibile che ritarda il RO).
    let lastW = -1;
    let lastH = -1;
    const tick = window.setInterval(() => {
      const w = element.clientWidth;
      const h = element.clientHeight;
      if (w !== lastW || h !== lastH) {
        lastW = w;
        lastH = h;
        measure();
      }
    }, 200);
    return () => {
      observer.disconnect();
      window.removeEventListener('resize', measure);
      window.clearInterval(tick);
    };
  }, []);

  return [ref, size];
}
