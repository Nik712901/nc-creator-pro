import { useEffect, useMemo, useState } from 'react';
import { isPhoneBuildTarget } from '@/hooks/useMediaQuery';

/**
 * Algoritmo Logaritmico di Adattamento Schermo per smartphone.
 *
 * Attivo esclusivamente quando isPhone e' vero:
 *   VITE_APP_TARGET === 'phone' oppure Math.min(vw, vh) < 600.
 *
 * Tablet / iPad / PC (lato corto >= 600px, oppure target tablet/desktop)
 * non vengono mai trasformati.
 *
 * Formula:
 *   baseW = vw > vh ? 820 : 380
 *   baseH = vw > vh ? 380 : 800
 *   rw = vw / baseW, rh = vh / baseH
 *   geo = exp((ln(rw) + ln(rh)) / 2)
 *   aspectBoost = 1 + 0.08 * ln(1 + max(vw, vh) / min(vw, vh))
 *   scale = min(rw, rh, geo * aspectBoost)
 *
 * Poiche' scale <= min(rw, rh), il palco baseW x baseH scalato rientra
 * sempre al 100% nel viewport reale, sia in verticale sia in orizzontale,
 * senza tagli ne' scrollbar. Lo zoom viene applicato nativamente via CSS
 * `zoom` direttamente sul contenitore della scheda singola (.shell-mobile).
 */

export const PHONE_BASE_PORTRAIT_W = 380;
export const PHONE_BASE_PORTRAIT_H = 800;
export const PHONE_BASE_LANDSCAPE_W = 820;
export const PHONE_BASE_LANDSCAPE_H = 380;

export interface LogarithmicPhoneScale {
  enabled: boolean;
  vw: number;
  vh: number;
  baseW: number;
  baseH: number;
  scale: number;
  isLandscape: boolean;
}

export interface LogarithmicScaleGeometry {
  baseW: number;
  baseH: number;
  scale: number;
  isLandscape: boolean;
}

/** Calcolo puro della geometria logaritmica a partire da vw x vh. */
export function computeLogarithmicPhoneScale(vw: number, vh: number): LogarithmicScaleGeometry {
  const safeW = Math.max(1, Number.isFinite(vw) ? vw : PHONE_BASE_PORTRAIT_W);
  const safeH = Math.max(1, Number.isFinite(vh) ? vh : PHONE_BASE_PORTRAIT_H);
  const isLandscape = safeW > safeH;
  const baseW = isLandscape ? PHONE_BASE_LANDSCAPE_W : PHONE_BASE_PORTRAIT_W;
  const baseH = isLandscape ? PHONE_BASE_LANDSCAPE_H : PHONE_BASE_PORTRAIT_H;

  const rw = safeW / baseW;
  const rh = safeH / baseH;
  const geo = Math.exp((Math.log(rw) + Math.log(rh)) / 2);
  const aspectBoost = 1 + 0.08 * Math.log(1 + Math.max(safeW, safeH) / Math.min(safeW, safeH));
  const scale = Math.min(rw, rh, geo * aspectBoost);

  return { baseW, baseH, scale, isLandscape };
}

interface ViewportSize {
  vw: number;
  vh: number;
}

function readViewportSize(): ViewportSize {
  if (typeof window === 'undefined') {
    return { vw: PHONE_BASE_PORTRAIT_W, vh: PHONE_BASE_PORTRAIT_H };
  }
  const doc = document.documentElement;
  const vv = window.visualViewport;
  const rawW = (vv && vv.width > 0 ? vv.width : 0) || window.innerWidth || doc.clientWidth || PHONE_BASE_PORTRAIT_W;
  const rawH = (vv && vv.height > 0 ? vv.height : 0) || window.innerHeight || doc.clientHeight || PHONE_BASE_PORTRAIT_H;
  // Arrotonda a 2 decimali per evitare micro-rimbalzi da subpixel.
  return {
    vw: Math.max(1, Math.round(rawW * 100) / 100),
    vh: Math.max(1, Math.round(rawH * 100) / 100),
  };
}

/**
 * Osserva vw/vh in tempo reale con ResizeObserver + visualViewport e
 * restituisce baseW/baseH/scale secondo l'algoritmo logaritmico.
 * Fuori dal target smartphone restituisce enabled=false e scale=1.
 */
export function useLogarithmicPhoneScale(): LogarithmicPhoneScale {
  const [size, setSize] = useState<ViewportSize>(() => readViewportSize());
  const [envPhone] = useState<boolean>(() => isPhoneBuildTarget());

  useEffect(() => {
    if (typeof window === 'undefined') return;

    const update = () => {
      const next = readViewportSize();
      setSize((prev) => (prev.vw === next.vw && prev.vh === next.vh ? prev : next));
    };

    update();

    const observer = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(update) : null;
    observer?.observe(document.documentElement);
    if (document.body) observer?.observe(document.body);

    window.addEventListener('resize', update);
    window.addEventListener('orientationchange', update);
    window.visualViewport?.addEventListener('resize', update);
    window.visualViewport?.addEventListener('scroll', update);
    window.screen?.orientation?.addEventListener?.('change', update);

    // Fallback leggero per WebView che ritardano gli eventi di resize.
    const tick = window.setInterval(update, 300);

    return () => {
      observer?.disconnect();
      window.removeEventListener('resize', update);
      window.removeEventListener('orientationchange', update);
      window.visualViewport?.removeEventListener('resize', update);
      window.visualViewport?.removeEventListener('scroll', update);
      window.screen?.orientation?.removeEventListener?.('change', update);
      window.clearInterval(tick);
    };
  }, []);

  return useMemo<LogarithmicPhoneScale>(() => {
    const enabled = envPhone || Math.min(size.vw, size.vh) < 600;
    if (!enabled) {
      return {
        enabled: false,
        vw: size.vw,
        vh: size.vh,
        baseW: size.vw > size.vh ? PHONE_BASE_LANDSCAPE_W : PHONE_BASE_PORTRAIT_W,
        baseH: size.vw > size.vh ? PHONE_BASE_LANDSCAPE_H : PHONE_BASE_PORTRAIT_H,
        scale: 1,
        isLandscape: size.vw > size.vh,
      };
    }
    const geometry = computeLogarithmicPhoneScale(size.vw, size.vh);
    return {
      enabled: true,
      vw: size.vw,
      vh: size.vh,
      ...geometry,
    };
  }, [envPhone, size]);
}
