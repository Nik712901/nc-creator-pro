/**
 * Modulo 3 — MULTI-TRACK MIXER (stile ARPLAB):
 * 6 canali verticali (DRUMS, BASS, PAD, ARP, STRINGS/LEAD, FX) con fader,
 * barre LED verdi/rosse, tasti M/S e colonna MASTER meter stereo.
 */
import { useEffect, useRef, useState, type CSSProperties, type PointerEvent as ReactPointerEvent } from 'react';
import { Knob } from '@/components/controls/Knob';
import { LedStrip, TorxScrews } from './Visuals';
import { useAnimationFrame } from '@/hooks/useAnimationFrame';
import type { DJEngine } from '@/engine/DJEngine';
import type { ArrangerTrackId, ArrangerTrackMix } from '@/types';

interface ChannelDef {
  id: string;
  label: string;
  accent: string;
  track: ArrangerTrackId;
  weight: number;
  rhythm: number;
}

const CHANNELS: ChannelDef[] = [
  { id: 'drums', label: 'DRUMS', accent: '#ccff00', track: 'drums', weight: 1.0, rhythm: 0 },
  { id: 'bass', label: 'BASS', accent: '#00f5ff', track: 'bass', weight: 0.88, rhythm: 1 },
  { id: 'pad', label: 'PAD', accent: '#60a5fa', track: 'chord', weight: 0.62, rhythm: 2 },
  { id: 'arp', label: 'ARP', accent: '#c084fc', track: 'lead', weight: 0.72, rhythm: 3 },
  { id: 'strings', label: 'STRINGS/LEAD', accent: '#ff4fa3', track: 'lead', weight: 0.80, rhythm: 4 },
  { id: 'fx', label: 'FX', accent: '#ffb300', track: 'fx', weight: 0.68, rhythm: 5 },
];

interface ChannelState {
  gain: number;
  pan: number;
  send: number;
  mute: boolean;
  solo: boolean;
}

const INITIAL: ChannelState[] = CHANNELS.map((_, i) => ({
  gain: 82, pan: 50 + (i % 2 === 0 ? -12 : 12), send: 18 + i * 6, mute: false, solo: false,
}));

function MixFader({
  value,
  accent,
  onChange,
}: {
  value: number;
  accent: string;
  onChange: (v: number) => void;
}) {
  const trackRef = useRef<HTMLDivElement>(null);
  const draggingRef = useRef(false);
  const norm = Math.max(0, Math.min(1, value / 100));

  const setFromPointer = (clientY: number) => {
    const track = trackRef.current;
    if (!track) return;
    const rect = track.getBoundingClientRect();
    const n = Math.max(0, Math.min(1, 1 - (clientY - rect.top) / rect.height));
    onChange(Math.round(n * 100));
  };
  const endDrag = (event: ReactPointerEvent<HTMLDivElement>) => {
    draggingRef.current = false;
    try { event.currentTarget.releasePointerCapture(event.pointerId); } catch { /* noop */ }
  };

  return (
    <div
      ref={trackRef}
      role="slider"
      aria-label="Fader canale"
      aria-orientation="vertical"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={value}
      tabIndex={0}
      className="ws-mix-fader"
      onPointerDown={(event) => {
        if (event.pointerType === 'mouse' && event.button !== 0) return;
        event.preventDefault();
        event.currentTarget.setPointerCapture(event.pointerId);
        draggingRef.current = true;
        setFromPointer(event.clientY);
      }}
      onPointerMove={(event) => { if (draggingRef.current) setFromPointer(event.clientY); }}
      onPointerUp={endDrag}
      onPointerCancel={endDrag}
      onDoubleClick={() => onChange(80)}
      onKeyDown={(event) => {
        if (event.key === 'ArrowUp') { event.preventDefault(); onChange(Math.min(100, value + 2)); }
        if (event.key === 'ArrowDown') { event.preventDefault(); onChange(Math.max(0, value - 2)); }
      }}
    >
      <div className="ws-mix-fader-rail" />
      <div className="ws-mix-fader-fill" style={{ height: `${norm * 100}%`, background: `linear-gradient(180deg, ${accent}, color-mix(in srgb, ${accent} 35%, transparent))` }} />
      <div className="ws-mix-fader-cap" style={{ bottom: `calc(${norm * 100}% - 7px)`, boxShadow: `inset 0 1px 0 rgba(255,255,255,0.8), 0 2px 6px rgba(0,0,0,0.85), 0 0 8px -3px ${accent}` }} />
    </div>
  );
}

export function MixerModule({
  engine,
  accent,
  trackMix,
  setTrackMix,
}: {
  engine: DJEngine;
  accent: string;
  trackMix: ArrangerTrackMix;
  setTrackMix: (track: ArrangerTrackId, value: number) => void;
}) {
  const [channels, setChannels] = useState<ChannelState[]>(INITIAL);
  const channelsRef = useRef(channels);
  channelsRef.current = channels;
  const levelsRef = useRef<number[]>(CHANNELS.map(() => 0));
  const masterRef = useRef({ left: 0, right: 0 });
  const dbTextRef = useRef<HTMLSpanElement>(null);
  const masterBarRef = useRef<HTMLSpanElement>(null);

  const anySolo = channels.some((c) => c.solo);
  const effective = channels.map((c) => (c.mute || (anySolo && !c.solo) ? 0 : c.gain));

  // Sincronizza i fader con il mix dell'arranger (i canali ARP+STRINGS pilotsANO lead).
  useEffect(() => {
    setTrackMix('drums', effective[0]);
    setTrackMix('bass', effective[1]);
    setTrackMix('chord', effective[2]);
    setTrackMix('lead', Math.round((effective[3] + effective[4]) / 2));
    setTrackMix('fx', effective[5]);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [channels]);

  useAnimationFrame((delta, elapsed) => {
    const master = engine.getMasterLevel();
    const stereo = engine.getMasterStereoLevel();
    masterRef.current = stereo;
    const ch = channelsRef.current;
    const solo = ch.some((c) => c.solo);
    for (let i = 0; i < CHANNELS.length; i += 1) {
      const c = ch[i];
      const def = CHANNELS[i];
      const enabled = !c.mute && (!solo || c.solo);
      // Modulazione ritmica per dare movimento ai LED anche in assenza di segnale.
      const pulse = 0.55 + 0.45 * Math.abs(Math.sin(elapsed / 190 + def.rhythm * 1.3));
      const base = enabled ? (c.gain / 100) * def.weight * (0.14 + master * 0.92) * pulse : 0;
      levelsRef.current[i] += (base - levelsRef.current[i]) * Math.min(1, Math.max(0.05, delta) / 50);
    }
    const peak = Math.max(stereo.left, stereo.right);
    if (dbTextRef.current) {
      const db = peak < 0.002 ? '-∞' : (20 * Math.log10(peak)).toFixed(1);
      dbTextRef.current.textContent = `${db} dB`;
    }
    if (masterBarRef.current) masterBarRef.current.style.width = `${Math.min(100, peak * 100).toFixed(1)}%`;
  });

  const setField = (index: number, patch: Partial<ChannelState>) =>
    setChannels((prev) => prev.map((c, i) => (i === index ? { ...c, ...patch } : c)));
  const toggleMute = (index: number) =>
    setChannels((prev) => prev.map((c, i) => (i === index ? { ...c, mute: !c.mute } : c)));
  const toggleSolo = (index: number) =>
    setChannels((prev) => prev.map((c, i) => (i === index ? { ...c, solo: !c.solo } : c)));

  const renderChannel = (def: ChannelDef, index: number) => {
    const state = channels[index];
    const eff = effective[index];
    return (
      <div key={def.id} className={`ws-mix-ch${state.mute ? ' muted' : ''}`} style={{ ['--ch-accent' as string]: def.accent }}>
        <div className="ws-mix-knobs">
          <Knob label="PAN" value={state.pan} min={0} max={100} defaultValue={50} accent="#00f5ff" size={18}
            format={(v) => (Math.abs(v - 50) < 3 ? 'C' : v < 50 ? `L${Math.round(50 - v)}` : `R${Math.round(v - 50)}`)}
            onChange={(v) => setField(index, { pan: v })} />
          <Knob label="SEND" value={state.send} min={0} max={100} defaultValue={20} accent={def.accent} size={18}
            format={(v) => `${Math.round(v)}%`}
            onChange={(v) => setField(index, { send: v })} />
        </div>
        <span className="ws-mix-gain readout">{eff}</span>
        <div className="ws-mix-leds">
          <LedStrip getLevel={() => levelsRef.current[index]} accent={def.accent} />
        </div>
        <div className="ws-mix-fader-wrap">
          <MixFader value={state.gain} accent={def.accent} onChange={(v) => setField(index, { gain: v })} />
        </div>
        <div className="ws-mix-ms">
          <button type="button" onClick={() => toggleMute(index)} aria-pressed={state.mute} className={`ws-ms-btn${state.mute ? ' on-mute' : ''}`}>M</button>
          <button type="button" onClick={() => toggleSolo(index)} aria-pressed={state.solo} className={`ws-ms-btn${state.solo ? ' on-solo' : ''}`}>S</button>
        </div>
        <span className="ws-mix-label">{def.label}</span>
      </div>
    );
  };

  return (
    <section className="hw-module ws-module min-h-0 min-w-0" aria-label="Multi-Track Mixer">
      <TorxScrews />
      <div className="hw-module-header min-h-0 min-w-0">
        <span className="hw-module-title">6-CH STUDIO MIXER</span>
        <span className="ws-badge" style={{ color: '#39ff14', borderColor: 'rgba(57,255,20,0.35)' }}>
          6 CH · PAN / SEND
        </span>
      </div>
      <div className="ws-mixer-body min-h-0 min-w-0">
        <div className="ws-mixer-channels">
          {CHANNELS.map(renderChannel)}
          <div className="ws-mix-ch ws-mix-master" style={{ ['--ch-accent' as string]: accent }}>
            <div className="ws-mix-knobs ws-mix-knobs-master"><span className="ws-mix-master-vu">STEREO</span></div>
            <span className="ws-mix-gain readout" ref={dbTextRef}>-∞ dB</span>
            <div className="ws-mix-leds ws-mix-leds-dual">
              <LedStrip getLevel={() => masterRef.current.left} accent={accent} />
              <LedStrip getLevel={() => masterRef.current.right} accent={accent} />
            </div>
            <div className="ws-mix-master-bar">
              <span className="ws-mix-master-vu">MASTER</span>
              <div className="ws-master-hbar"><span ref={masterBarRef} /></div>
              <span className="text-[6px] text-white/35">STEREO OUT</span>
            </div>
            <div className="ws-mix-ms ws-mix-ms-master">
              <span className="ws-ms-btn static">L</span>
              <span className="ws-ms-btn static">R</span>
            </div>
            <span className="ws-mix-label">MASTER</span>
          </div>
        </div>
      </div>
      <span className="ws-module-foot" style={{ ['--ws-accent' as string]: accent } as CSSProperties}>ARPLAB LED BUS</span>
    </section>
  );
}
