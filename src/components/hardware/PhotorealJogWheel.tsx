import { useEffect, useRef, useState, useCallback } from 'react';
import type { JogMode } from '@/types';
import { cn } from '@/utils/cn';

export type DeckVisualStatus = 'playing' | 'paused' | 'stopped';

interface PhotorealJogWheelProps {
  /** Diametro in pixel del piatto (es. 280 per 2 deck, 220 per 4 deck) */
  size: number;
  /** Colore accento deck (es. #00f3ff per A, #bc13fe per B) */
  accent: string;
  /** Modalità fisica: 'vinyl' = scratch, 'cdj' = pitch bend */
  mode: JogMode;
  /** Stato riproduzione per LED centrale */
  deckStatus?: DeckVisualStatus;
  isPlaying?: boolean;
  /** Posizione corrente in secondi */
  position: number;
  /** Durata totale in secondi */
  duration: number;
  /** Cover art URL (blob: o data:) */
  coverUrl?: string | null;
  /** BPM traccia */
  bpm?: number;
  /** Callback inizio interazione jog */
  onJogStart?: (mode: JogMode) => void;
  /** Callback movimento jog (delta radianti) */
  onJogMove?: (deltaRadians: number, mode: JogMode) => void;
  /** Callback fine interazione jog */
  onJogEnd?: (mode: JogMode) => void;
  /** Click centro: play/pausa */
  onCenterClick?: () => void;
  /** Doppio click centro: stop */
  onCenterDoubleClick?: () => void;
  /** Tasti trasporto hardware */
  onTransportBack?: () => void;
  onTransportPlayPause?: () => void;
  onTransportForward?: () => void;
  onTransportCues?: () => void;
  onTransportReset?: () => void;
  onTransportSync?: () => void;
}

const VINYL_GROOVES = 48;        // Numero scanalature concentriche
const METAL_HOLES = 60;          // Fori bordo metallico
const REFRESH_RATE = 120;        // Target FPS (120 se supportato)

function formatTime(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return '00:00';
  const total = Math.floor(seconds);
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
}

function normalizeAngle(delta: number): number {
  let value = delta;
  while (value > Math.PI) value -= Math.PI * 2;
  while (value < -Math.PI) value += Math.PI * 2;
  return value;
}

export default function PhotorealJogWheel({
  size,
  accent,
  mode,
  deckStatus,
  isPlaying = false,
  position = 0,
  duration = 0,
  coverUrl = null,
  bpm = 128,
  onJogStart,
  onJogMove,
  onJogEnd,
  onCenterClick,
  onCenterDoubleClick,
  onTransportBack,
  onTransportPlayPause,
  onTransportForward,
  onTransportCues,
  onTransportReset,
  onTransportSync,
}: PhotorealJogWheelProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const animationRef = useRef<number | null>(null);
  const lastFrameRef = useRef<number>(0);
  const dragStateRef = useRef<{ pointerId: number; lastAngle: number; isCenter: boolean } | null>(null);
  const rotationRef = useRef(0);
  const [hoverTransport, setHoverTransport] = useState<string | null>(null);

  const status: DeckVisualStatus = deckStatus ?? (isPlaying ? 'playing' : position > 0.5 ? 'paused' : 'stopped');
  const centerSize = size * 0.46;
  const progress = duration > 0 ? Math.min(Math.max(position / duration, 0), 1) : 0;

  // Colori stato centrale
  const statusColors = {
    playing: { ring: '#22d399', glow: '0 0 14px #22d399, 0 0 28px #00f3ff88', text: '#34d399', label: 'PLAY' },
    paused: { ring: '#fbbf24', glow: '0 0 14px #fbbf24, 0 0 26px #fbbf2477', text: '#fbbf24', label: 'PAUSA' },
    stopped: { ring: '#ef4444', glow: '0 0 14px #ef4444, 0 0 26px #f8717177', text: '#f87171', label: 'STOP' },
  };
  const st = statusColors[status];

  // Calcolo angolo da client coordinates
  const angleFromClient = useCallback((clientX: number, clientY: number): number => {
    const canvas = canvasRef.current;
    if (!canvas) return 0;
    const rect = canvas.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    return Math.atan2(clientY - cy, clientX - cx);
  }, []);

  const isCenterHit = useCallback((clientX: number, clientY: number): boolean => {
    const canvas = canvasRef.current;
    if (!canvas) return false;
    const rect = canvas.getBoundingClientRect();
    const dx = clientX - (rect.left + rect.width / 2);
    const dy = clientY - (rect.top + rect.height / 2);
    return Math.sqrt(dx * dx + dy * dy) < (rect.width * 0.23);
  }, []);

  // Pointer events
  const handlePointerDown = useCallback((e: React.PointerEvent<HTMLCanvasElement>) => {
    if (e.pointerType === 'touch') return; // Gestito da touch events
    const canvas = e.currentTarget;
    if (dragStateRef.current) return;

    const isCenter = isCenterHit(e.clientX, e.clientY);
    canvas.setPointerCapture(e.pointerId);
    dragStateRef.current = { pointerId: e.pointerId, lastAngle: angleFromClient(e.clientX, e.clientY), isCenter };
    if (!isCenter) {
      onJogStart?.(mode);
      rotationRef.current = 0;
    }
  }, [angleFromClient, isCenterHit, mode, onJogStart]);

  const handlePointerMove = useCallback((e: React.PointerEvent<HTMLCanvasElement>) => {
    const drag = dragStateRef.current;
    if (!drag || drag.pointerId !== e.pointerId) return;

    if (drag.isCenter) return; // Centro non ruota

    const angle = angleFromClient(e.clientX, e.clientY);
    const delta = normalizeAngle(angle - drag.lastAngle);
    drag.lastAngle = angle;
    rotationRef.current += (delta * 180) / Math.PI;
    onJogMove?.(delta, mode);
    // Trigger re-render per marker rotante
    if (canvasRef.current) drawFrame(canvasRef.current);
  }, [angleFromClient, mode, onJogMove]);

  const handlePointerUp = useCallback((e: React.PointerEvent<HTMLCanvasElement>) => {
    const drag = dragStateRef.current;
    if (!drag || drag.pointerId !== e.pointerId) return;

    const canvas = e.currentTarget;
    if (canvas.hasPointerCapture(e.pointerId)) canvas.releasePointerCapture(e.pointerId);

    if (drag.isCenter) {
      // Click/double-click centro
      const now = Date.now();
      if ((window as any).__lastCenterTap && now - (window as any).__lastCenterTap < 320) {
        (window as any).__lastCenterTap = 0;
        onCenterDoubleClick?.();
      } else {
        (window as any).__lastCenterTap = now;
        setTimeout(() => {
          if ((window as any).__lastCenterTap === now) onCenterClick?.();
        }, 280);
      }
    } else {
      onJogEnd?.(mode);
    }
    dragStateRef.current = null;
  }, [onCenterClick, onCenterDoubleClick, mode, onJogEnd]);

  // Touch events nativi (evita doppio trigger con pointer)
  const touchDragRef = useRef<{ id: number; lastAngle: number } | null>(null);
  const touchCenterRef = useRef<{ id: number; x: number; y: number } | null>(null);

  const handleTouchStart = useCallback((e: React.TouchEvent<HTMLCanvasElement>) => {
    if (e.touches.length !== 1) return;
    const touch = e.changedTouches[0];
    e.preventDefault();

    if (touchDragRef.current) return;
    if (isCenterHit(touch.clientX, touch.clientY)) {
      touchCenterRef.current = { id: touch.identifier, x: touch.clientX, y: touch.clientY };
      return;
    }
    touchDragRef.current = { id: touch.identifier, lastAngle: angleFromClient(touch.clientX, touch.clientY) };
    onJogStart?.(mode);
    rotationRef.current = 0;
  }, [angleFromClient, isCenterHit, mode, onJogStart]);

  const handleTouchMove = useCallback((e: React.TouchEvent<HTMLCanvasElement>) => {
    const drag = touchDragRef.current;
    if (!drag) return;
    const touch = Array.from(e.touches).find(t => t.identifier === drag.id);
    if (!touch) return;
    e.preventDefault();

    const angle = angleFromClient(touch.clientX, touch.clientY);
    const delta = normalizeAngle(angle - drag.lastAngle);
    drag.lastAngle = angle;
    rotationRef.current += (delta * 180) / Math.PI;
    onJogMove?.(delta, mode);
    if (canvasRef.current) drawFrame(canvasRef.current);
  }, [angleFromClient, mode, onJogMove]);

  const handleTouchEnd = useCallback((e: React.TouchEvent<HTMLCanvasElement>) => {
    e.preventDefault();
    const center = touchCenterRef.current;
    if (center) {
      const touch = Array.from(e.changedTouches).find(t => t.identifier === center.id);
      if (touch) {
        touchCenterRef.current = null;
        const moved = Math.hypot(touch.clientX - center.x, touch.clientY - center.y);
        if (moved < 10) {
          const now = Date.now();
          if ((window as any).__lastCenterTap && now - (window as any).__lastCenterTap < 320) {
            (window as any).__lastCenterTap = 0;
            onCenterDoubleClick?.();
          } else {
            (window as any).__lastCenterTap = now;
            setTimeout(() => {
              if ((window as any).__lastCenterTap === now) onCenterClick?.();
            }, 280);
          }
        }
      }
    }
    const drag = touchDragRef.current;
    if (drag && Array.from(e.changedTouches).some(t => t.identifier === drag.id)) {
      touchDragRef.current = null;
      onJogEnd?.(mode);
    }
  }, [onCenterClick, onCenterDoubleClick, mode, onJogEnd]);

  // Wheel event per mouse scroll (pitch bend)
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      e.stopPropagation();
      const base = e.shiftKey ? 0.008 : 0.035;
      const deltaRadians = e.deltaY < 0 ? base : -base;
      onJogStart?.(mode);
      rotationRef.current += (deltaRadians * 180) / Math.PI;
      onJogMove?.(deltaRadians, mode);
      onJogEnd?.(mode);
      drawFrame(canvas);
    };
    canvas.addEventListener('wheel', onWheel, { passive: false });
    return () => canvas.removeEventListener('wheel', onWheel);
  }, [mode, onJogStart, onJogMove, onJogEnd]);

  // Rendering loop ad alto FPS
  const drawFrame = useCallback((canvas: HTMLCanvasElement) => {
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = window.devicePixelRatio || 1;
    const width = size;
    const height = size;

    // Resize canvas se necessario
    if (canvas.width !== Math.round(width * dpr) || canvas.height !== Math.round(height * dpr)) {
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, width, height);

    const cx = width / 2;
    const cy = height / 2;
    const outerRadius = width / 2;

    // ========== 1. OMBRA ESTERNA (depth) ==========
    const shadowGrad = ctx.createRadialGradient(cx, cy, outerRadius * 0.8, cx, cy, outerRadius * 1.1);
    shadowGrad.addColorStop(0, 'rgba(0,0,0,0)');
    shadowGrad.addColorStop(1, 'rgba(0,0,0,0.6)');
    ctx.fillStyle = shadowGrad;
    ctx.beginPath();
    ctx.arc(cx, cy, outerRadius * 1.1, 0, Math.PI * 2);
    ctx.fill();

    // ========== 2. BORDO METALLICO FORATO ==========
    const metalOuterR = outerRadius - 2;
    const metalInnerR = outerRadius - 14;

    // Base metallo spazzolato
    const metalGrad = ctx.createLinearGradient(cx - metalOuterR, cy - metalOuterR, cx + metalOuterR, cy + metalOuterR);
    metalGrad.addColorStop(0, '#3a3a4a');
    metalGrad.addColorStop(0.3, '#4a4a5a');
    metalGrad.addColorStop(0.5, '#5a5a6a');
    metalGrad.addColorStop(0.7, '#4a4a5a');
    metalGrad.addColorStop(1, '#3a3a4a');
    ctx.fillStyle = metalGrad;
    ctx.beginPath();
    ctx.arc(cx, cy, metalOuterR, 0, Math.PI * 2);
    ctx.arc(cx, cy, metalInnerR, 0, Math.PI * 2, true);
    ctx.fill();

    // Fori bordo (pattern regolare)
    ctx.fillStyle = '#1a1a22';
    for (let i = 0; i < METAL_HOLES; i++) {
      const angle = (i / METAL_HOLES) * Math.PI * 2 - Math.PI / 2;
      const holeR = 1.8;
      const hx = cx + Math.cos(angle) * (metalOuterR - 6);
      const hy = cy + Math.sin(angle) * (metalOuterR - 6);
      ctx.beginPath();
      ctx.arc(hx, hy, holeR, 0, Math.PI * 2);
      ctx.fill();
      // Highlight foro
      ctx.fillStyle = 'rgba(255,255,255,0.08)';
      ctx.beginPath();
      ctx.arc(hx - 0.5, hy - 0.5, holeR * 0.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#1a1a22';
    }

    // Riflesso bordo metallico (specular)
    const rimGrad = ctx.createLinearGradient(cx - metalOuterR, cy - metalOuterR, cx + metalOuterR, cy + metalOuterR);
    rimGrad.addColorStop(0, 'rgba(255,255,255,0.15)');
    rimGrad.addColorStop(0.5, 'rgba(255,255,255,0.02)');
    rimGrad.addColorStop(1, 'rgba(0,0,0,0.1)');
    ctx.strokeStyle = rimGrad;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(cx, cy, metalOuterR - 0.5, 0, Math.PI * 2);
    ctx.stroke();

    // ========== 3. PIATTO VINILE NERO LUCIDO ==========
    const vinylR = metalInnerR - 4;
    // Base vinile: gradiente radiale profondo
    const vinylGrad = ctx.createRadialGradient(cx, cy, 0, cx, cy, vinylR);
    vinylGrad.addColorStop(0, '#141414');
    vinylGrad.addColorStop(0.3, '#0c0c0c');
    vinylGrad.addColorStop(0.6, '#080808');
    vinylGrad.addColorStop(1, '#040404');
    ctx.fillStyle = vinylGrad;
    ctx.beginPath();
    ctx.arc(cx, cy, vinylR, 0, Math.PI * 2);
    ctx.fill();

    // Scanalature concentriche (solchi vinile)
    ctx.strokeStyle = 'rgba(255,255,255,0.025)';
    ctx.lineWidth = 0.5;
    for (let i = 0; i < VINYL_GROOVES; i++) {
      const grooveR = vinylR * 0.12 + (vinylR * 0.85) * (i / VINYL_GROOVES);
      ctx.beginPath();
      ctx.arc(cx, cy, grooveR, 0, Math.PI * 2);
      ctx.stroke();
    }
    // Highlight scanalature (luce radente)
    ctx.strokeStyle = 'rgba(255,255,255,0.015)';
    for (let i = 0; i < VINYL_GROOVES; i += 2) {
      const grooveR = vinylR * 0.12 + (vinylR * 0.85) * (i / VINYL_GROOVES);
      ctx.beginPath();
      ctx.arc(cx, cy, grooveR, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Label centro vinile (area display)
    const labelR = centerSize / 2 - 2;
    ctx.fillStyle = '#0a0a0a';
    ctx.beginPath();
    ctx.arc(cx, cy, labelR + 8, 0, Math.PI * 2);
    ctx.fill();

    // Anello interno label (metallo)
    const labelRingGrad = ctx.createLinearGradient(cx - labelR, cy - labelR, cx + labelR, cy + labelR);
    labelRingGrad.addColorStop(0, '#3a3a4a');
    labelRingGrad.addColorStop(0.5, '#2a2a3a');
    labelRingGrad.addColorStop(1, '#1a1a2a');
    ctx.strokeStyle = labelRingGrad;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(cx, cy, labelR + 2, 0, Math.PI * 2);
    ctx.stroke();

    // ========== 4. ANELLO LED PROGRESSO ==========
    const ledR = vinylR + 6;

    // Background track
    ctx.strokeStyle = 'rgba(255,255,255,0.06)';
    ctx.lineWidth = 4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(cx, cy, ledR, 0, Math.PI * 2);
    ctx.stroke();

    // Progresso attivo
    if (isPlaying && progress > 0) {
      ctx.strokeStyle = accent;
      ctx.lineWidth = 4;
      ctx.lineCap = 'round';
      ctx.shadowColor = accent;
      ctx.shadowBlur = 8;
      ctx.beginPath();
      ctx.arc(cx, cy, ledR, -Math.PI / 2, -Math.PI / 2 + progress * Math.PI * 2);
      ctx.stroke();
      ctx.shadowBlur = 0;
    }

    // ========== 5. MARKER ROTANTE (scratch indicator) ==========
    if (rotationRef.current !== 0) {
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate((rotationRef.current * Math.PI) / 180);
      ctx.fillStyle = accent;
      ctx.shadowColor = accent;
      ctx.shadowBlur = 6;
      ctx.beginPath();
      ctx.arc(ledR, 0, 3, 0, Math.PI * 2);
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.restore();
      // Decay rotation
      rotationRef.current *= 0.95;
      if (Math.abs(rotationRef.current) < 0.1) rotationRef.current = 0;
    }

    // ========== 6. DISPLAY CENTRALE CIRCOLARE ==========
    const displayR = centerSize / 2 - 4;
    const displayInnerR = displayR * 0.78;

    // Cover art se disponibile
    if (coverUrl) {
      const img = new Image();
      img.src = coverUrl;
      img.onload = () => {
        ctx.save();
        ctx.beginPath();
        ctx.arc(cx, cy, displayInnerR, 0, Math.PI * 2);
        ctx.clip();
        // Draw cover centered
        const scale = (displayInnerR * 2) / Math.min(img.width, img.height);
        const dw = img.width * scale;
        const dh = img.height * scale;
        ctx.drawImage(img, cx - dw / 2, cy - dh / 2, dw, dh);
        ctx.restore();
      };
      // Draw immediately if cached
      if (img.complete) {
        ctx.save();
        ctx.beginPath();
        ctx.arc(cx, cy, displayInnerR, 0, Math.PI * 2);
        ctx.clip();
        const scale = (displayInnerR * 2) / Math.min(img.width, img.height);
        const dw = img.width * scale;
        const dh = img.height * scale;
        ctx.drawImage(img, cx - dw / 2, cy - dh / 2, dw, dh);
        ctx.restore();
      }
    } else {
      // Background display vuoto
      const dispGrad = ctx.createRadialGradient(cx, cy, 0, cx, cy, displayInnerR);
      dispGrad.addColorStop(0, '#1a1a2a');
      dispGrad.addColorStop(1, '#0a0a12');
      ctx.fillStyle = dispGrad;
      ctx.beginPath();
      ctx.arc(cx, cy, displayInnerR, 0, Math.PI * 2);
      ctx.fill();
    }

    // Anello stato (LED colorato)
    ctx.strokeStyle = st.ring;
    ctx.lineWidth = 3;
    ctx.shadowColor = st.ring;
    ctx.shadowBlur = 8;
    ctx.beginPath();
    ctx.arc(cx, cy, displayInnerR + 2, 0, Math.PI * 2);
    ctx.stroke();
    ctx.shadowBlur = 0;

    // Testo BPM grande e leggibile
    ctx.fillStyle = '#ffffff';
    ctx.font = `bold ${Math.max(16, size * 0.065)}px "JetBrains Mono", "Fira Code", monospace`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(`${bpm?.toFixed(0) ?? '--'} BPM`, cx, cy - 8);

    // Tempo trascorso / rimanente
    ctx.fillStyle = 'rgba(255,255,255,0.7)';
    ctx.font = `${Math.max(10, size * 0.04)}px "JetBrains Mono", monospace`;
    ctx.fillText(`${formatTime(position)} / ${formatTime(duration)}`, cx, cy + 18);

    // Stato PLAY/PAUSA/STOP
    ctx.fillStyle = st.text;
    ctx.font = `bold ${Math.max(9, size * 0.035)}px "JetBrains Mono", monospace`;
    ctx.fillText(st.label, cx, cy + 34);

    // Modalità VINYL/CDJ
    ctx.fillStyle = mode === 'vinyl' ? '#fbbf24' : '#00f3ff';
    ctx.font = `${Math.max(8, size * 0.03)}px "JetBrains Mono", monospace`;
    ctx.fillText(mode === 'vinyl' ? 'VINYL' : 'CDJ', cx, cy + 48);

    // ========== 7. TASTI TRASPORTO HARDWARE (in basso) ==========
    const transportY = cy + size * 0.38;
    const btnW = size * 0.13;
    const btnH = size * 0.065;
    const gap = size * 0.015;
    const startX = cx - (btnW * 6 + gap * 5) / 2;
    const transportLabels = [
      { key: 'back', label: '⏪', fn: onTransportBack },
      { key: 'play', label: isPlaying ? '⏸' : '▶', fn: onTransportPlayPause },
      { key: 'fwd', label: '⏩', fn: onTransportForward },
      { key: 'cues', label: 'CUE', fn: onTransportCues },
      { key: 'reset', label: 'RST', fn: onTransportReset },
      { key: 'sync', label: 'SYNC', fn: onTransportSync },
    ];

    transportLabels.forEach((btn, i) => {
      const x = startX + i * (btnW + gap);
      const isHover = hoverTransport === btn.key;
      const isActive = btn.key === 'play' && isPlaying;

      // Base tasto
      const btnGrad = ctx.createLinearGradient(x, transportY, x, transportY + btnH);
      if (isActive) {
        btnGrad.addColorStop(0, '#8b0000');
        btnGrad.addColorStop(1, '#4a0000');
      } else if (isHover) {
        btnGrad.addColorStop(0, '#2a2a3a');
        btnGrad.addColorStop(1, '#1a1a2a');
      } else {
        btnGrad.addColorStop(0, '#222232');
        btnGrad.addColorStop(1, '#14141e');
      }
      ctx.fillStyle = btnGrad;
      ctx.strokeStyle = isActive ? '#ff3333' : isHover ? accent : '#3a3a4a';
      ctx.lineWidth = isHover ? 2 : 1.5;
      ctx.shadowColor = isActive ? '#ff3333' : isHover ? accent : 'transparent';
      ctx.shadowBlur = isHover ? 8 : 0;

      // Rounded rect
      const r = 6;
      ctx.beginPath();
      ctx.moveTo(x + r, transportY);
      ctx.lineTo(x + btnW - r, transportY);
      ctx.quadraticCurveTo(x + btnW, transportY, x + btnW, transportY + r);
      ctx.lineTo(x + btnW, transportY + btnH - r);
      ctx.quadraticCurveTo(x + btnW, transportY + btnH, x + btnW - r, transportY + btnH);
      ctx.lineTo(x + r, transportY + btnH);
      ctx.quadraticCurveTo(x, transportY + btnH, x, transportY + btnH - r);
      ctx.lineTo(x, transportY + r);
      ctx.quadraticCurveTo(x, transportY, x + r, transportY);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.shadowBlur = 0;

      // Testo tasto
      ctx.fillStyle = isActive ? '#ffaaaa' : isHover ? accent : '#cccccc';
      ctx.font = `bold ${Math.max(9, size * 0.032)}px "JetBrains Mono", monospace`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(btn.label, x + btnW / 2, transportY + btnH / 2);
    });
  }, [size, accent, mode, isPlaying, position, duration, coverUrl, bpm, progress, st, status, onTransportBack, onTransportPlayPause, onTransportForward, onTransportCues, onTransportReset, onTransportSync, hoverTransport]);

  // Animation loop
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const targetFrameTime = 1000 / REFRESH_RATE;

    const animate = (time: number) => {
      if (time - lastFrameRef.current >= targetFrameTime) {
        lastFrameRef.current = time;
        drawFrame(canvas);
      }
      animationRef.current = requestAnimationFrame(animate);
    };

    animationRef.current = requestAnimationFrame(animate);
    return () => {
      if (animationRef.current) cancelAnimationFrame(animationRef.current);
    };
  }, [drawFrame, isPlaying, position, duration, rotationRef.current]);

  // Mouse move per hover trasporto
  const handleMouseMove = useCallback((e: React.MouseEvent<HTMLCanvasElement>) => {
    const canvas = e.currentTarget;
    const rect = canvas.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const transportY = cy + size * 0.38;
    const btnW = size * 0.13;
    const btnH = size * 0.065;
    const gap = size * 0.015;
    const startX = cx - (btnW * 6 + gap * 5) / 2;

    let hovered: string | null = null;
    transportLabels.forEach((btn, i) => {
      const x = startX + i * (btnW + gap);
      if (e.clientX >= x && e.clientX <= x + btnW && e.clientY >= transportY && e.clientY <= transportY + btnH) {
        hovered = btn.key;
      }
    });
    setHoverTransport(hovered);
  }, [size]);

  const handleMouseLeave = useCallback(() => setHoverTransport(null), []);

  return (
    <canvas
      ref={canvasRef}
      width={size}
      height={size}
      style={{ width: size, height: size, touchAction: 'none', cursor: 'grab' }}
      className={cn('hw-jog-canvas select-none', isPlaying && 'jog-playing')}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerUp}
      onLostPointerCapture={handlePointerUp}
      onTouchStart={handleTouchStart}
      onTouchMove={handleTouchMove}
      onTouchEnd={handleTouchEnd}
      onTouchCancel={handleTouchEnd}
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
      aria-label={`Jog wheel ${mode === 'vinyl' ? 'VINYL' : 'CDJ'} - Deck`}
      role="application"
    />
  );
}

// Transport labels per hover detection (definito fuori per uso in handleMouseMove)
const transportLabels = [
  { key: 'back', label: '⏪' },
  { key: 'play', label: '▶' },
  { key: 'fwd', label: '⏩' },
  { key: 'cues', label: 'CUE' },
  { key: 'reset', label: 'RST' },
  { key: 'sync', label: 'SYNC' },
];