/**
 * Workstation PIANO / ARRANGER — 100vw × 100dvh, zero scroll.
 *
 * Fascia superiore 64%: 4 moduli硬件 affiancati senza spazi vuoti
 *  1) OSC A/B Wavetable + AI STRINGS & VOCAL (ACE Studio)
 *  2) ENV/LFO Curves + Analog VU Meters (BENON)
 *  3) Multi-Track Mixer 6 canali LED (ARPLAB)
 *  4) ACE Piano Roll + Arranger Band + 16 Drum Pads + REC → DECK A/B
 * Fascia inferiore 36%: Ribbon Pro Pink Floyd + tastiera fisica 3D.
 */
import { useState, type CSSProperties } from 'react';
import { useConsole } from '@/context/ConsoleContext';
import { usePiano } from '@/context/PianoContext';
import { useIsPhone } from '@/hooks/useMediaQuery';
import { ARRANGER_STYLES } from '@/engine/Arranger';
import { OscModule } from '@/components/workstation/OscModule';
import { EnvLfoModule } from '@/components/workstation/EnvLfoModule';
import { MixerModule } from '@/components/workstation/MixerModule';
import { SequencerModule } from '@/components/workstation/SequencerModule';
import { PerformanceDock } from '@/components/workstation/PerformanceDock';

type PhoneModule = 'osc' | 'env' | 'mixer' | 'roll';

const PHONE_TABS: Array<{ id: PhoneModule; label: string; accent: string }> = [
  { id: 'osc', label: 'OSC A/B', accent: 'var(--deck-a)' },
  { id: 'env', label: 'ENV / VU', accent: '#ccff00' },
  { id: 'mixer', label: 'MIXER', accent: '#39ff14' },
  { id: 'roll', label: 'ROLL / PADS', accent: 'var(--deck-b)' },
];

export function PianoView() {
  const { setView, engine } = useConsole();
  const p = usePiano();
  const isPhone = useIsPhone();
  const [phonePanel, setPhonePanel] = useState<PhoneModule>('roll');
  const accent = (ARRANGER_STYLES.find((s) => s.id === p.arrangerStyle) ?? ARRANGER_STYLES[0]).accent;
  const phoneStyle = (id: PhoneModule): CSSProperties | undefined =>
    isPhone && phonePanel !== id ? { display: 'none' } : undefined;

  return (
    <div className={`hw-workstation ws-root flex h-full max-h-[100dvh] min-h-0 min-w-0 flex-1 flex-col overflow-hidden bg-ink-950 text-white ${isPhone ? 'phone-piano' : ''}`}>
      {/* Fianchetti laterali metallici con viti torx */}
      <aside className="hw-cheek left" aria-hidden="true">
        <span className="hw-cheek-screw" style={{ top: 16 }} />
        <span className="hw-cheek-screw" style={{ top: '50%', marginTop: -6 }} />
        <span className="hw-cheek-screw" style={{ bottom: 16 }} />
      </aside>
      <aside className="hw-cheek right" aria-hidden="true">
        <span className="hw-cheek-screw" style={{ top: 16 }} />
        <span className="hw-cheek-screw" style={{ top: '50%', marginTop: -6 }} />
        <span className="hw-cheek-screw" style={{ bottom: 16 }} />
      </aside>

      <div className="hw-workstation-inner flex min-h-0 min-w-0 flex-1 flex-col">
        {/* Header hardware compatto */}
        <header className={`hw-mainbar ws-header relative z-10 flex min-h-0 min-w-0 shrink-0 items-center border-b border-black/70 bg-gradient-to-b from-[#1e2022] to-[#111214] ${isPhone ? 'gap-1.5 px-1.5' : 'gap-3 px-3'}`}>
          <button
            type="button"
            onClick={() => { p.allOff(); setView('decks'); }}
            className={`hw-pad3d hw-piano-back flex items-center gap-1 font-bold tracking-wider text-white/70 hover:text-white ${isPhone ? 'px-1.5 py-0.5 text-[9px]' : 'px-2 py-0.5 text-[10px]'}`}
          >
            <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round"><path d="m15 18-6-6 6-6" /></svg>
            {isPhone ? '2-DECK' : '2-DECK PRO'}
          </button>
          <span className={`font-display font-bold tracking-wide text-white whitespace-nowrap ${isPhone ? 'text-[10px]' : 'text-[13px]'}`}>
            NC CREATOR <span style={{ color: accent }}>/ WORKSTATION</span>
          </span>
          {!isPhone && (
            <span className="rounded border px-1.5 py-[1px] text-[7px] font-extrabold tracking-widest" style={{ color: accent, borderColor: `color-mix(in srgb, ${accent} 35%, transparent)` }}>
              SHRUB · BENON · ARPLAB · ACE
            </span>
          )}
          <div className="min-h-0 min-w-0 flex-1" />
          <div className="flex min-h-0 min-w-0 items-center gap-2">
            <span className="hw-ctl-label hidden md:inline">MASTER</span>
            <input
              type="range"
              min={0}
              max={100}
              value={Math.round(p.volume * 100)}
              onChange={(e) => p.setVolume(Number(e.target.value) / 100)}
              className="h-1 w-16 cursor-pointer accent-decka"
              aria-label="Volume master piano"
            />
            <span className="readout text-[9px] text-white/70">{Math.round(p.volume * 100)}</span>
            <span className="readout text-[9px] font-bold" style={{ color: accent }}>{p.arrangerBpm} BPM</span>
          </div>
        </header>

        {/* Smartphone: 4 schede moduli */}
        {isPhone && (
          <div className="phone-piano-tabs grid min-h-0 min-w-0 shrink-0 grid-cols-4 gap-1 border-b border-white/10 bg-[#0e0f11] px-1 py-0.5" role="tablist" aria-label="Moduli workstation">
            {PHONE_TABS.map((tab) => {
              const on = phonePanel === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={on}
                  onClick={() => setPhonePanel(tab.id)}
                  className={`flex h-5 min-w-0 items-center justify-center truncate rounded border px-0.5 text-[7.5px] font-extrabold tracking-wider ${on ? '' : 'border-white/10 bg-white/5 text-white/50'}`}
                  style={on ? { background: `color-mix(in srgb, ${tab.accent} 18%, transparent)`, borderColor: tab.accent, color: tab.accent } : undefined}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>
        )}

        {/* Fascia superiore 64%: 4 moduli affiancati */}
        <div className={`ws-upper min-h-0 min-w-0 ${isPhone ? 'phone-piano-grid' : ''}`}>
          <div className="ws-cell ws-cell-osc min-h-0 min-w-0" style={phoneStyle('osc')}>
            <OscModule
              engine={engine}
              accent={accent}
              octave={p.octave} setOctave={p.setOctave}
              timbre={p.timbre} setTimbre={p.setTimbre}
              layerTimbre={p.layerTimbre} setLayerTimbre={p.setLayerTimbre}
              layerMode={p.layerMode} setLayerMode={p.setLayerMode}
              layerOctave={p.layerOctave} setLayerOctave={p.setLayerOctave}
              splitPoint={p.splitPoint} setSplitPoint={p.setSplitPoint}
              mode={p.mode} setMode={p.setMode}
              chordType={p.chordType} setChordType={p.setChordType}
              transpose={p.transpose} setTranspose={p.setTranspose}
              scaleLock={p.scaleLock} setScaleLock={p.setScaleLock}
              scaleRoot={p.scaleRoot} setScaleRoot={p.setScaleRoot}
              scaleType={p.scaleType} setScaleType={p.setScaleType}
              harmony={p.harmony} setHarmony={p.setHarmony}
              arpPattern={p.arpPattern} setArpPattern={p.setArpPattern}
              arpRate={p.arpRate} setArpRate={p.setArpRate}
              modulation={p.modulation} setModulation={p.setModulation}
              sustain={p.sustain} setSustain={p.setSustain}
              volume={p.volume} setVolume={p.setVolume}
              allOff={p.allOff}
            />
          </div>

          <div className="ws-cell ws-cell-env min-h-0 min-w-0" style={phoneStyle('env')}>
            <EnvLfoModule
              engine={engine}
              accent={accent}
              cutoff={p.cutoff} setCutoff={p.setCutoff}
              resonance={p.resonance} setResonance={p.setResonance}
              distortion={p.distortion} setDistortion={p.setDistortion}
              reverb={p.reverb} setReverb={p.setReverb}
              delay={p.delay} setDelay={p.setDelay}
            />
          </div>

          <div className="ws-cell ws-cell-mixer min-h-0 min-w-0" style={phoneStyle('mixer')}>
            <MixerModule engine={engine} accent={accent} trackMix={p.trackMix} setTrackMix={p.setTrackMix} />
          </div>

          <div className="ws-cell ws-cell-roll min-h-0 min-w-0" style={phoneStyle('roll')}>
            <SequencerModule
              engine={engine}
              synth={p.synth}
              timbre={p.timbre}
              accent={accent}
              activeNotes={p.activeNotes}
              arrangerStyle={p.arrangerStyle} setArrangerStyle={p.setArrangerStyle}
              arrangerSection={p.arrangerSection} setArrangerSection={p.setArrangerSection}
              arrangerBpm={p.arrangerBpm} setArrangerBpm={p.setArrangerBpm}
              arrangerPlaying={p.arrangerPlaying} toggleArranger={p.toggleArranger}
              arrangerSyncStart={p.arrangerSyncStart} setArrangerSyncStart={p.setArrangerSyncStart}
              loopRecording={p.loopRecording} loopEventsCount={p.loopEventsCount}
              loopPreviewing={p.loopPreviewing} loopStatus={p.loopStatus}
              includeArranger={p.includeArranger} setIncludeArranger={p.setIncludeArranger}
              toggleLoopRecording={p.toggleLoopRecording}
              toggleLoopPreview={p.toggleLoopPreview}
              clearLoop={p.clearLoop}
              sendLoopToDeck={p.sendLoopToDeck}
              playDrum={p.playDrum}
              triggerMultiPad={p.triggerMultiPad}
            />
          </div>
        </div>

        {/* Fascia inferiore 36%: Ribbon Pro + tastiera fisica 3D */}
        <PerformanceDock
          engine={engine}
          synth={p.synth}
          timbre={p.timbre}
          octave={p.octave}
          accent={accent}
          isPhone={isPhone}
          pitchBend={p.pitchBend} setPitchBend={p.setPitchBend}
          modulation={p.modulation} setModulation={p.setModulation}
          distortion={p.distortion} setDistortion={p.setDistortion}
          cutoff={p.cutoff} setCutoff={p.setCutoff}
          resonance={p.resonance} setResonance={p.setResonance}
        />
      </div>
    </div>
  );
}
