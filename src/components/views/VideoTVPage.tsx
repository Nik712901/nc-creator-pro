/**
 * Pagina TV standalone (#video-tv): screen esterno per il banco VIDEO della
 * consolle. Visualizer a schermo intero con barre reattive simulate, senza
 * provider (la finestra popup non condivide l'AudioContext principale).
 */
import { useEffect, useRef } from 'react';

export default function VideoTVPage() {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    let raf = 0;
    let t = 0;
    const draw = () => {
      t += 0.016;
      const canvas = canvasRef.current;
      if (canvas) {
        const ctx = canvas.getContext('2d');
        if (ctx) {
          const dpr = Math.min(2, window.devicePixelRatio || 1);
          const w = canvas.clientWidth;
          const h = canvas.clientHeight;
          if (w > 0 && h > 0) {
            if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
              canvas.width = Math.round(w * dpr);
              canvas.height = Math.round(h * dpr);
            }
            ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
            ctx.fillStyle = '#04050a';
            ctx.fillRect(0, 0, w, h);
            const bars = 56;
            const gap = 3;
            const bw = (w - gap * (bars + 1)) / bars;
            for (let i = 0; i < bars; i += 1) {
              const e = (0.5 + 0.5 * Math.sin(t * 2.6 + i * 0.5)) * (0.3 + 0.7 * Math.abs(Math.sin(t * 0.7 + i)));
              const bh = Math.max(4, e * h * 0.7);
              const g = ctx.createLinearGradient(0, h - bh, 0, h);
              g.addColorStop(0, i % 2 ? '#39ff14' : '#00f5ff');
              g.addColorStop(1, 'rgba(4,5,10,0.2)');
              ctx.fillStyle = g;
              ctx.fillRect(gap + i * (bw + gap), h - bh, bw, bh);
            }
            ctx.fillStyle = 'rgba(255,255,255,0.75)';
            ctx.font = 'bold 16px Inter, sans-serif';
            ctx.textAlign = 'center';
            ctx.fillText('NC CREATOR PRO · VIDEO TV OUT', w / 2, 30);
          }
        }
      }
      raf = requestAnimationFrame(draw);
    };
    raf = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(raf);
  }, []);

  return (
    <div className="h-[100dvh] w-screen overflow-hidden bg-[#04050a]">
      <canvas ref={canvasRef} className="block h-full w-full" />
    </div>
  );
}