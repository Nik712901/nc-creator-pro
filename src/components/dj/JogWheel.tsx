import { useRef, useState, type PointerEvent as ReactPointerEvent, type CSSProperties } from 'react';
import { cn } from '@/utils/cn';

interface JogWheelProps {
  isPlaying?: boolean;
  size?: number;
  className?: string;
}

export default function JogWheel({ isPlaying = false, size = 160, className }: JogWheelProps) {
  const [rotation, setRotation] = useState(0);
  const dragRef = useRef<{ startX: number; startRotation: number } | null>(null);

  const handlePointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    dragRef.current = { startX: e.clientX, startRotation: rotation };
  };

  const handlePointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    if (!drag) return;
    const delta = e.clientX - drag.startX;
    const newRotation = (drag.startRotation + delta * 0.5) % 360;
    setRotation(newRotation);
  };

  const handlePointerUp = (e: ReactPointerEvent<HTMLDivElement>) => {
    dragRef.current = null;
    e.currentTarget.releasePointerCapture(e.pointerId);
  };

  const knobStyle: CSSProperties = {
    transform: `translate(-50%, -50%) rotate(${rotation}deg)`,
  };

  return (
    <div
      className={cn(
        'relative rounded-full border-2 border-white/10 bg-slate-800/60 backdrop-blur-sm select-none touch-none',
        isPlaying && 'jog-wheel-active',
        className,
      )}
      style={{ width: size, height: size }}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerUp}
    >
      {/* Groove */}
      <div className="absolute inset-0 rounded-full border border-white/10" />
      {/* Groove ticks */}
      <div className="absolute inset-1 rounded-full border-t border-white/20 rotate-45" />
      <div className="absolute inset-1 rounded-full border-b border-white/20 -rotate-45" />

      {/* Rotating knob */}
      <div
        className="absolute left-1/2 top-1/2 rounded-full bg-gradient-to-br from-spatial-cyan/80 to-spatial-purple/80 border border-white/30 shadow-lg shadow-black/50"
        style={knobStyle}
      />

      {/* Center label */}
      <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-12 h-12 rounded-full bg-spatial-dark border border-white/20 flex items-center justify-center z-10 shadow-inner">
        <div className="w-4 h-4 rounded-full border-2 border-white/40" />
      </div>
    </div>
  );
}
