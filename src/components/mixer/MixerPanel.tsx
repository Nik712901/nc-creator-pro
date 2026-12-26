/**
 * Mixer centrale 2-DECK stile VirtualDJ 2026 — layout "single screen" senza
 * scrollbar verticale:
 *  - header con toggle FX BANK (popover) e SANDBOX (anteprima locale muta)
 *  - Stems 2.0 (VOCAL / INSTRU / BASS / DRUMS) per Deck A e B affiancati
 *  - ModernEQ con selettore TARGET A/B: GAIN / LOW / MID / HIGH / FILTER
 *    (curva EQ visibile solo su schermi alti, manopole sempre visibili)
 *  - sezione inferiore sempre visibile: fader verticali A/B, doppio VU-meter
 *    LED master, CUE A/B e Crossfader
 *  - banco FX (ECHO, REVERB, FLANGER, SPIRAL, BRAKE, TRANS) in popover
 */
import { useState } from 'react';
import { useConsole } from '@/context/ConsoleContext';
import { useIsLandscape, useIsPhone } from '@/hooks/useMediaQuery';
import { Knob } from '@/components/controls/Knob';
import { Fader } from '@/components/controls/Fader';
import { Crossfader } from '@/components/controls/Crossfader';
import { VuMeter } from '@/components/controls/VuMeter';
import { DECK_ACCENTS } from '@/components/deck/DeckPanel';
import { MasterMixer, ScratchMixer, VideoMixer } from '@/components/mixer/MixerModes';
import type { ChannelState, DeckId, MixerMode, StemId } from '@/types';

const MIXER_MODES: Array<{ id: MixerMode; label: string; title: string }> = [
  { id: 'mixer', label: 'MIXER', title: 'MIXER: gain, EQ, filter, stems 2.0, fader e crossfader' },
  { id: 'video', label: 'VIDEO', title: 'VIDEO: dual preview, transizioni, video FX, popout TV' },
  { id: 'scratch', label: 'SCRATCH', title: 'SCRATCH: waveform verticali, clone deck, beatlock, mute reverse' },
  { id: 'master', label: 'MASTER', title: 'MASTER: limiter anti-clipping e sandbox preascolto privato' },
];

export interface MixerPanelProps {
  className?: string;
}

const STEMS: Array<{ id: StemId; label: string; accent: string }> = [
  { id: 'vocal', label: 'VOCAL', accent: 'var(--deck-b)' },
  { id: 'instru', label: 'INSTRU', accent: 'var(--deck-b)' },
  { id: 'bass', label: 'BASS', accent: 'var(--deck-a)' },
  { id: 'drums', label: 'DRUMS', accent: 'var(--deck-a)' },
];

const FX_KNOBS: Array<{
  key: keyof Pick<ChannelState, 'echo' | 'reverb' | 'flanger' | 'spiral' | 'vinylBrake' | 'trans'>;
  label: string;
  defaultValue: number;
}> = [
  { key: 'echo', label: 'ECHO', defaultValue: 0 },
  { key: 'reverb', label: 'REVERB', defaultValue: 0 },
  { key: 'flanger', label: 'FLANGER', defaultValue: 0 },
  { key: 'spiral', label: 'SPIRAL', defaultValue: 0 },
  { key: 'vinylBrake', label: 'BRAKE', defaultValue: 0 },
  { key: 'trans', label: 'TRANS', defaultValue: 0 },
];

export function MixerPanel({ className }: MixerPanelProps) {
  const {
    engine,
    decks,
    sandbox,
    toggleSandbox,
    crossfader,
    setCrossfader,
    setChannel,
    setEQ,
    setMonitor,
    toggleStem,
    clearStems,
    mixerMode,
    setMixerMode,
  } = useConsole();

  // Deck bersaglio delle manopole canale / FX.
  const [target, setTarget] = useState<DeckId>('A');
  // Popover banco FX: la sezione principale resta senza scroll.
  const [fxOpen, setFxOpen] = useState(false);
  const targetChannel = decks[target].channel;
  const targetAccent = DECK_ACCENTS[target];
  const isPhone = useIsPhone();
  const isLandscape = useIsLandscape();

  /* ------------------------------------------------------------------ */
  /* Smartphone: layout dedicato "unica schermata" senza scrollbar con   */
  /* Gain, EQ 3-bande, Stems, Fader Volume A/B e Crossfader sempre       */
  /* visibili (orizzontale: 3 colonne; verticale: 3 fasce).              */
  /* ------------------------------------------------------------------ */
  if (isPhone) {
    return (
      <section
        className={`hw-chassis hw-inset relative flex min-h-0 min-w-0 flex-col overflow-hidden ${className ?? ''}`}
        aria-label="Mixer centrale"
      >
        <div className="hw-corner tl" />
        <div className="hw-corner tr" />
        <div className="hw-corner bl" />
        <div className="hw-corner br" />

        {/* Barra modalita compatta */}
        <div className="flex min-h-0 min-w-0 shrink-0 items-center gap-1 border-b border-white/10 px-1.5 py-0.5">
          <span className="label-micro text-[7px]">MIXER</span>
          <div className="grid min-h-0 min-w-0 flex-1 grid-cols-4 gap-0.5" role="tablist" aria-label="Modalita mixer">
            {MIXER_MODES.map((mode) => {
              const active = mixerMode === mode.id;
              return (
                <button
                  key={mode.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  title={mode.title}
                  onClick={() => setMixerMode(mode.id)}
                  className={`rounded border px-0.5 py-0.5 text-[7.5px] font-extrabold tracking-wider transition ${
                    active ? '' : 'border-white/10 bg-white/5 text-white/50'
                  }`}
                  style={
                    active
                      ? {
                          background: 'color-mix(in srgb, var(--deck-a) 16%, transparent)',
                          borderColor: 'var(--deck-a)',
                          color: 'var(--deck-a)',
                          boxShadow: '0 0 10px -4px var(--deck-a)',
                        }
                      : undefined
                  }
                >
                  {mode.label}
                </button>
              );
            })}
          </div>
        </div>

        {mixerMode === 'mixer' ? (
          <PhoneMixerBody target={target} onTarget={setTarget} landscape={isLandscape} />
        ) : (
          <div className="nc-scroll flex min-h-0 min-w-0 flex-1 flex-col gap-2 overflow-y-auto p-2">
            {mixerMode === 'video' && <VideoMixer />}
            {mixerMode === 'scratch' && <ScratchMixer />}
            {mixerMode === 'master' && <MasterMixer />}
          </div>
        )}
      </section>
    );
  }

  return (
    <section
      className={`hw-chassis hw-inset relative flex min-h-0 min-w-0 flex-col overflow-hidden ${className ?? ''}`}
      aria-label="Mixer centrale"
    >
      <div className="hw-corner tl" />
      <div className="hw-corner tr" />
      <div className="hw-corner bl" />
      <div className="hw-corner br" />
      {/* Header + FX BANK + SANDBOX */}
      <div className="flex min-h-0 min-w-0 shrink-0 items-center justify-between gap-1.5 border-b border-white/10 px-2 py-1.5">
        <div className="flex min-h-0 min-w-0 items-center gap-1.5">
          <span className="label-micro">MIXER</span>
          <span className="label-micro text-white/30">2 CH</span>
        </div>
        <div className="flex min-h-0 min-w-0 items-center gap-2">
          <button
            type="button"
            onClick={() => setFxOpen((open) => !open)}
            aria-expanded={fxOpen}
            aria-pressed={fxOpen}
            title="FX BANK: apre il banco effetti del canale selezionato (ECHO, REVERB, FLANGER, SPIRAL, BRAKE, TRANS)"
            className={`hw-pad3d flex items-center gap-1 px-2 py-1 text-[9px] font-extrabold tracking-widest ${fxOpen ? 'lit' : ''}`}
            style={fxOpen ? { color: targetAccent, boxShadow: `0 0 12px -4px ${targetAccent}` } : undefined}
          >
            FX BANK
            <svg
              width="8"
              height="8"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.6"
              strokeLinecap="round"
              style={{ transform: fxOpen ? 'rotate(180deg)' : 'none', transition: 'transform 140ms ease' }}
            >
              <path d="m6 9 6 6 6-6" />
            </svg>
          </button>
          <button
            type="button"
            onClick={toggleSandbox}
            title="SANDBOX: ascolta in cuffia/anteprima locale senza mandare audio alla stanza o alla registrazione"
            aria-pressed={sandbox}
            className={`hw-pad3d flex items-center gap-1 px-2 py-1 text-[9px] font-extrabold tracking-widest ${sandbox ? 'lit' : ''}`}
            style={
              sandbox
                ? { color: 'var(--on-accent)', boxShadow: '0 0 14px -3px var(--deck-a)' }
                : { color: 'var(--deck-a)' }
            }
          >
            <span
              className="inline-block h-1.5 w-1.5 rounded-full"
              style={{ background: sandbox ? 'var(--on-accent)' : 'var(--deck-a)' }}
            />
            SANDBOX {sandbox ? 'ON' : 'OFF'}
          </button>
        </div>
      </div>

      {/* Tab modalita: MIXER | VIDEO | SCRATCH | MASTER */}
      <div className="grid min-h-0 min-w-0 shrink-0 grid-cols-4 gap-1 border-b border-white/10 px-2 py-1" role="tablist" aria-label="Modalita mixer">
        {MIXER_MODES.map((mode) => {
          const active = mixerMode === mode.id;
          return (
            <button
              key={mode.id}
              type="button"
              role="tab"
              aria-selected={active}
              title={mode.title}
              onClick={() => {
                setMixerMode(mode.id);
                if (mode.id !== 'mixer') setFxOpen(false);
              }}
              className={`rounded-md border px-1 py-0.5 text-[8.5px] font-extrabold tracking-widest transition ${
                active ? '' : 'border-white/10 bg-white/5 text-white/50 hover:bg-white/10 hover:text-white'
              }`}
              style={
                active
                  ? {
                      background: 'color-mix(in srgb, var(--deck-a) 16%, transparent)',
                      borderColor: 'var(--deck-a)',
                      color: 'var(--deck-a)',
                      boxShadow: '0 0 12px -4px var(--deck-a)',
                    }
                  : undefined
              }
            >
              {mode.label}
            </button>
          );
        })}
      </div>

      {/* Modalita VIDEO / SCRATCH / MASTER */}
      {mixerMode !== 'mixer' && (
        <div className="nc-scroll flex min-h-0 min-w-0 flex-1 flex-col gap-2 overflow-y-auto p-2">
          {mixerMode === 'video' && <VideoMixer />}
          {mixerMode === 'scratch' && <ScratchMixer />}
          {mixerMode === 'master' && <MasterMixer />}
        </div>
      )}

      {/* Modalita MIXER: 3 sezioni compatte sempre visibili, nessuno scroll */}
      {mixerMode === 'mixer' && (
        <>
          {fxOpen && (
            <button
              type="button"
              aria-label="Chiudi FX Bank"
              onClick={() => setFxOpen(false)}
              className="absolute inset-0 z-20 cursor-default bg-black/45 backdrop-blur-[1px]"
            />
          )}
          {fxOpen && (
            <div className="absolute inset-x-2 top-[70px] z-30 rounded-lg border border-white/15 bg-ink-900/95 p-2 shadow-2xl backdrop-blur-md">
              <div className="mb-1.5 flex min-h-0 min-w-0 items-center justify-between">
                <div className="flex min-h-0 min-w-0 items-center gap-1.5">
                  <span className="label-micro">FX BANK</span>
                  <span className="label-micro" style={{ color: targetAccent }}>
                    CH {target}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setFxOpen(false)}
                  className="rounded border border-white/10 px-1.5 py-0.5 text-[9px] font-bold text-white/60 transition hover:bg-white/10 hover:text-white"
                >
                  ✕
                </button>
              </div>
              <div className="grid min-h-0 min-w-0 grid-cols-3 gap-x-1 gap-y-2">
                {FX_KNOBS.map((fx) => (
                  <Knob
                    key={fx.key}
                    label={fx.label}
                    value={targetChannel[fx.key] ?? 0}
                    min={0}
                    max={100}
                    defaultValue={fx.defaultValue}
                    accent={targetAccent}
                    size={32}
                    format={(v) => (v < 1 ? 'OFF' : `${Math.round(v)}%`)}
                    onChange={(v) => setChannel(target, { [fx.key]: v })}
                  />
                ))}
              </div>
              <p className="mt-2 text-center text-[8px] tracking-wider text-white/30">
                DOPPIO CLICK SULLA MANOPOLA = RESET · CAMBIA TARGET IN MODERN EQ
              </p>
            </div>
          )}

          <div className="hw-mixer-scroll flex min-h-0 min-w-0 flex-1 flex-col gap-1.5 overflow-hidden p-1.5">
            {/* 1) Stems 2.0: Deck A e B affiancati */}
            <div className="hw-module min-h-0 min-w-0 shrink-0">
              <div className="hw-module-header min-h-0 min-w-0">
                <span className="hw-module-title">STEMS 2.0</span>
                <span className="text-[8px] font-semibold tracking-wider text-white/30">SOLO STEM · TUTTI OFF = MIX</span>
              </div>
              <div className="hw-module-body min-h-0 min-w-0">
                <div className="grid min-h-0 min-w-0 grid-cols-2 gap-1.5">
                {(['A', 'B'] as DeckId[]).map((id) => {
                  const stems = decks[id].channel.stems;
                  const anyActive = stems.vocal || stems.instru || stems.bass || stems.drums;
                  return (
                    <div key={id} className="flex min-h-0 min-w-0 flex-col gap-0.5">
                      <div className="flex min-h-0 min-w-0 items-center justify-between">
                        <span
                          className="font-display text-[10px] font-bold leading-none"
                          style={{ color: DECK_ACCENTS[id] }}
                        >
                          DECK {id}
                        </span>
                        <button
                          type="button"
                          onClick={() => clearStems(id)}
                          disabled={!anyActive}
                          title={`Reset stems Deck ${id} (mix completo)`}
                          className="flex h-4 w-4 items-center justify-center rounded border border-white/10 text-white/45 transition enabled:hover:border-white/30 enabled:hover:text-white disabled:opacity-25"
                        >
                          <svg width="8" height="8" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.8" strokeLinecap="round">
                            <path d="M3 12a9 9 0 1 0 3-6.7L3 8" />
                            <path d="M3 3v5h5" />
                          </svg>
                        </button>
                      </div>
                      <div className="grid min-w-0 grid-cols-4 gap-0.5">
                        {STEMS.map((stem) => (
                          <StemButton
                            key={stem.id}
                            label={stem.label}
                            active={stems[stem.id]}
                            accent={stem.accent}
                            dimmed={anyActive && !stems[stem.id]}
                            onClick={() => toggleStem(id, stem.id)}
                          />
                        ))}
                      </div>
                    </div>
                  );
                })}
              </div>
              </div>
            </div>

            {/* 2) ModernEQ compatto: target A/B + 5 manopole */}
            <div className="hw-module min-h-0 min-w-0 shrink-0">
              <div className="hw-module-header min-h-0 min-w-0">
                <div className="flex min-h-0 min-w-0 items-center gap-1.5">
                  <span className="hw-module-title">MODERN EQ</span>
                  <span className="readout text-[8px] text-white/35">±12 dB</span>
                </div>
                <div className="flex min-h-0 min-w-0 items-center gap-1">
                  <span className="label-micro text-[8px] text-white/35">TARGET</span>
                  <div className="flex min-h-0 min-w-0 overflow-hidden rounded-md border border-white/15">
                    {(['A', 'B'] as DeckId[]).map((id) => (
                      <button
                        key={id}
                        type="button"
                        onClick={() => setTarget(id)}
                        aria-pressed={target === id}
                        className={`px-2 py-0.5 text-[9px] font-extrabold leading-none transition ${
                          target === id ? 'on-accent' : 'bg-white/5 text-white/50 hover:bg-white/10'
                        }`}
                        style={target === id ? { background: DECK_ACCENTS[id] } : undefined}
                      >
                        {id}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
              {/* Curva EQ solo su schermi alti: sotto ~900px resta spazio per fader e crossfader */}
              <div className="mb-1.5 hidden [@media(min-height:900px)]:block">
                <ModernEqCurve channel={targetChannel} accent={targetAccent} />
              </div>
              <div className="grid min-h-0 min-w-0 grid-cols-5 gap-x-0.5 gap-y-1 px-1 pb-1.5 pt-0.5">
                <Knob
                  label="GAIN"
                  value={targetChannel.gain}
                  min={0}
                  max={100}
                  defaultValue={50}
                  accent={targetAccent}
                  size={28}
                  format={(v) => (v === 50 ? '0dB' : `${v > 50 ? '+' : ''}${((v - 50) / 50 * 12).toFixed(1)}`)}
                  onChange={(v) => setChannel(target, { gain: v })}
                />
                <Knob
                  label="HIGH"
                  value={targetChannel.eq.high}
                  min={0}
                  max={24}
                  defaultValue={12}
                  accent={targetAccent}
                  size={28}
                  format={(v) => `${v - 12 > 0 ? '+' : ''}${(v - 12).toFixed(0)}`}
                  onChange={(v) => setEQ(target, 'high', v)}
                />
                <Knob
                  label="MID"
                  value={targetChannel.eq.mid}
                  min={0}
                  max={24}
                  defaultValue={12}
                  accent={targetAccent}
                  size={28}
                  format={(v) => `${v - 12 > 0 ? '+' : ''}${(v - 12).toFixed(0)}`}
                  onChange={(v) => setEQ(target, 'mid', v)}
                />
                <Knob
                  label="LOW"
                  value={targetChannel.eq.low}
                  min={0}
                  max={24}
                  defaultValue={12}
                  accent={targetAccent}
                  size={28}
                  format={(v) => `${v - 12 > 0 ? '+' : ''}${(v - 12).toFixed(0)}`}
                  onChange={(v) => setEQ(target, 'low', v)}
                />
                <Knob
                  label="COLOR FILTER"
                  value={targetChannel.filter}
                  min={0}
                  max={100}
                  defaultValue={0}
                  accent={targetAccent}
                  size={28}
                  format={(v) => (v < 1 ? 'OFF' : `${Math.round(v)}%`)}
                  onChange={(v) => setChannel(target, { filter: v })}
                />
              </div>
            </div>

            {/* 3) Sezione inferiore: fader + VU + CUE + crossfader sempre visibili */}
            <div className="hw-module hw-grow min-h-0 min-w-0">
              <div className="hw-module-body min-h-0 min-w-0">
                <div className="flex min-h-0 min-w-0 flex-1 items-stretch justify-between gap-2">
                  {/* Fader A/B + VU master stereo */}
                  <div className="flex min-h-0 min-w-0 flex-1 items-stretch justify-center gap-1.5">
                    <Fader
                      label="A"
                      value={decks.A.channel.volume}
                      min={0}
                      max={100}
                      defaultValue={80}
                      accent={DECK_ACCENTS.A}
                      format={(v) => `${Math.round(v)}`}
                      onChange={(v) => setChannel('A', { volume: v })}
                    />
                    <div className="flex min-h-0 min-w-0 flex-col items-center gap-1">
                      <div className="flex min-h-0 flex-1 items-stretch gap-1">
                        <VuMeter getLevel={() => engine.getMasterStereoLevel().left} segments={16} className="h-full" />
                        <VuMeter getLevel={() => engine.getMasterStereoLevel().right} segments={16} className="h-full" />
                      </div>
                      <span className="label-micro shrink-0 text-[7px]">MASTER</span>
                    </div>
                    <Fader
                      label="B"
                      value={decks.B.channel.volume}
                      min={0}
                      max={100}
                      defaultValue={80}
                      accent={DECK_ACCENTS.B}
                      format={(v) => `${Math.round(v)}`}
                      onChange={(v) => setChannel('B', { volume: v })}
                    />
                  </div>

                  {/* Cuffia CUE + Crossfader */}
                  <div className="flex min-h-0 w-[146px] min-w-0 shrink-0 flex-col justify-between gap-1.5">
                    <div className="grid min-h-0 min-w-0 shrink-0 grid-cols-2 gap-1">
                      <CueButton deckId="A" active={decks.A.channel.monitor} onClick={() => setMonitor('A', !decks.A.channel.monitor)} />
                      <CueButton deckId="B" active={decks.B.channel.monitor} onClick={() => setMonitor('B', !decks.B.channel.monitor)} />
                    </div>
                    <div className="min-h-0 min-w-0">
                      <Crossfader value={crossfader} onChange={setCrossfader} />
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </>
      )}
    </section>
  );
}

/* ------------------------------------------------------------------ */
/* PhoneMixerBody: unica schermata 100% fit (Gain, EQ 3-bande, Stems,   */
/* Fader Volume A/B e Crossfader) — usato solo su smartphone.           */
/* ------------------------------------------------------------------ */

function PhoneMixerBody({
  target,
  onTarget,
  landscape,
}: {
  target: DeckId;
  onTarget: (deck: DeckId) => void;
  landscape: boolean;
}) {
  const {
    engine,
    decks,
    crossfader,
    setCrossfader,
    setChannel,
    setEQ,
    setMonitor,
    toggleStem,
    clearStems,
  } = useConsole();
  const targetChannel = decks[target].channel;
  const targetAccent = DECK_ACCENTS[target];

  return (
    <div
      className={`phone-mixer flex min-h-0 min-w-0 flex-1 overflow-hidden p-1 ${
        landscape ? 'flex-row gap-1' : 'flex-col gap-1'
      }`}
    >
      {/* 1) STEMS 2.0 Deck A / B */}
      <div
        className={`flex min-h-0 min-w-0 flex-col ${
          landscape ? 'w-[27%] shrink-0' : 'shrink-0'
        }`}
      >
        <div className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden rounded-md border border-white/10 bg-black/25 p-1">
          <div className="mb-0.5 flex shrink-0 items-center justify-between gap-1">
            <span className="text-[8px] font-extrabold tracking-widest text-white/70">STEMS 2.0</span>
            <span className="truncate text-[6px] font-semibold tracking-wider text-white/30">SOLO STEM</span>
          </div>
          <div className={`grid min-h-0 min-w-0 flex-1 content-center gap-1 ${landscape ? 'grid-cols-1' : 'grid-cols-2'}`}>
            {(['A', 'B'] as DeckId[]).map((id) => {
              const stems = decks[id].channel.stems;
              const anyActive = stems.vocal || stems.instru || stems.bass || stems.drums;
              return (
                <div key={id} className="flex min-h-0 min-w-0 flex-col justify-center gap-0.5">
                  <div className="flex min-h-0 min-w-0 items-center justify-between">
                    <span
                      className="font-display text-[9px] font-bold leading-none"
                      style={{ color: DECK_ACCENTS[id] }}
                    >
                      DECK {id}
                    </span>
                    <button
                      type="button"
                      onClick={() => clearStems(id)}
                      disabled={!anyActive}
                      title={`Reset stems Deck ${id} (mix completo)`}
                      className="flex h-3.5 w-3.5 items-center justify-center rounded border border-white/10 text-white/45 transition enabled:hover:border-white/30 enabled:hover:text-white disabled:opacity-25"
                    >
                      <svg width="7" height="7" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.8" strokeLinecap="round">
                        <path d="M3 12a9 9 0 1 0 3-6.7L3 8" />
                        <path d="M3 3v5h5" />
                      </svg>
                    </button>
                  </div>
                  <div className="grid min-w-0 grid-cols-4 gap-0.5">
                    {STEMS.map((stem) => (
                      <StemButton
                        key={stem.id}
                        label={stem.label}
                        active={stems[stem.id]}
                        accent={stem.accent}
                        dimmed={anyActive && !stems[stem.id]}
                        onClick={() => toggleStem(id, stem.id)}
                        phone
                      />
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* 2) GAIN + EQ 3-bande (+ Color Filter) con target A/B */}
      <div className={`flex min-h-0 min-w-0 flex-col ${landscape ? 'flex-1' : 'shrink-0'}`}>
        <div className="flex min-h-0 min-w-0 flex-1 flex-col justify-center overflow-hidden rounded-md border border-white/10 bg-black/25 p-1">
          <div className="mb-0.5 flex shrink-0 items-center justify-between gap-1">
            <span className="truncate text-[8px] font-extrabold tracking-widest text-white/70">GAIN / EQ 3-BAND</span>
            <div className="flex shrink-0 items-center gap-0.5">
              <span className="text-[6px] font-bold tracking-wider text-white/35">TARGET</span>
              <div className="flex overflow-hidden rounded border border-white/15">
                {(['A', 'B'] as DeckId[]).map((id) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => onTarget(id)}
                    aria-pressed={target === id}
                    className={`px-1.5 py-0.5 text-[8px] font-extrabold leading-none transition ${
                      target === id ? 'on-accent' : 'bg-white/5 text-white/50'
                    }`}
                    style={target === id ? { background: DECK_ACCENTS[id] } : undefined}
                  >
                    {id}
                  </button>
                ))}
              </div>
            </div>
          </div>
          <div className="grid min-h-0 min-w-0 flex-1 grid-cols-5 items-center justify-items-center gap-x-0.5">
            <Knob
              label="GAIN"
              value={targetChannel.gain}
              min={0}
              max={100}
              defaultValue={50}
              accent={targetAccent}
              size={30}
              format={(v) => (v === 50 ? '0dB' : `${v > 50 ? '+' : ''}${(((v - 50) / 50) * 12).toFixed(1)}`)}
              onChange={(v) => setChannel(target, { gain: v })}
            />
            <Knob
              label="HIGH"
              value={targetChannel.eq.high}
              min={0}
              max={24}
              defaultValue={12}
              accent={targetAccent}
              size={30}
              format={(v) => `${v - 12 > 0 ? '+' : ''}${(v - 12).toFixed(0)}`}
              onChange={(v) => setEQ(target, 'high', v)}
            />
            <Knob
              label="MID"
              value={targetChannel.eq.mid}
              min={0}
              max={24}
              defaultValue={12}
              accent={targetAccent}
              size={30}
              format={(v) => `${v - 12 > 0 ? '+' : ''}${(v - 12).toFixed(0)}`}
              onChange={(v) => setEQ(target, 'mid', v)}
            />
            <Knob
              label="LOW"
              value={targetChannel.eq.low}
              min={0}
              max={24}
              defaultValue={12}
              accent={targetAccent}
              size={30}
              format={(v) => `${v - 12 > 0 ? '+' : ''}${(v - 12).toFixed(0)}`}
              onChange={(v) => setEQ(target, 'low', v)}
            />
            <Knob
              label="FILTER"
              value={targetChannel.filter}
              min={0}
              max={100}
              defaultValue={0}
              accent={targetAccent}
              size={30}
              format={(v) => (v < 1 ? 'OFF' : `${Math.round(v)}%`)}
              onChange={(v) => setChannel(target, { filter: v })}
            />
          </div>
        </div>
      </div>

      {/* 3) Fader Volume A/B + VU Master + CUE + Crossfader */}
      <div className={`flex min-h-0 min-w-0 flex-col ${landscape ? 'flex-[1.35]' : 'flex-1'}`}>
        <div className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden rounded-md border border-white/10 bg-black/25 p-1">
          <div className="flex min-h-0 min-w-0 flex-1 items-stretch gap-1">
            <div className="flex min-h-0 min-w-0 flex-1 items-stretch justify-center gap-1">
              <Fader
                label="A"
                value={decks.A.channel.volume}
                min={0}
                max={100}
                defaultValue={80}
                accent={DECK_ACCENTS.A}
                format={(v) => `${Math.round(v)}`}
                onChange={(v) => setChannel('A', { volume: v })}
              />
              <div className="flex min-h-0 min-w-0 flex-col items-center gap-0.5">
                <div className="flex min-h-0 flex-1 items-stretch gap-0.5">
                  <VuMeter getLevel={() => engine.getMasterStereoLevel().left} segments={16} className="h-full" />
                  <VuMeter getLevel={() => engine.getMasterStereoLevel().right} segments={16} className="h-full" />
                </div>
                <span className="label-micro shrink-0 text-[6px]">MASTER</span>
              </div>
              <Fader
                label="B"
                value={decks.B.channel.volume}
                min={0}
                max={100}
                defaultValue={80}
                accent={DECK_ACCENTS.B}
                format={(v) => `${Math.round(v)}`}
                onChange={(v) => setChannel('B', { volume: v })}
              />
            </div>

            <div
              className={`flex min-h-0 min-w-0 shrink-0 flex-col justify-between gap-1 ${
                landscape ? 'w-[132px]' : 'w-[146px]'
              }`}
            >
              <div className="grid min-h-0 min-w-0 shrink-0 grid-cols-2 gap-1">
                <CueButton deckId="A" active={decks.A.channel.monitor} onClick={() => setMonitor('A', !decks.A.channel.monitor)} phone />
                <CueButton deckId="B" active={decks.B.channel.monitor} onClick={() => setMonitor('B', !decks.B.channel.monitor)} phone />
              </div>
              <div className="min-h-0 min-w-0">
                <Crossfader value={crossfader} onChange={setCrossfader} />
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Curva ModernEQ                                                      */
/* ------------------------------------------------------------------ */

function ModernEqCurve({ channel, accent }: { channel: ChannelState; accent: string }) {
  const W = 220;
  const H = 46;
  const low = (channel.eq.low - 12) / 12; // -1..+1
  const mid = (channel.eq.mid - 12) / 12;
  const high = (channel.eq.high - 12) / 12;
  const filterCut = channel.filter / 100; // 0..1

  const samples = 48;
  const points: Array<{ x: number; y: number }> = [];
  for (let i = 0; i <= samples; i += 1) {
    const t = i / samples; // 0..1 (log frequenza)
    // Campane gaussiane per le tre bande.
    const lowW = gauss(t, 0.16, 0.2);
    const midW = gauss(t, 0.5, 0.2);
    const highW = gauss(t, 0.84, 0.2);
    let gain = low * lowW + mid * midW + high * highW;
    // Il filtro (0..100) chiude progressivamente le alte frequenze.
    if (filterCut > 0.01) {
      const cutoff = 1 - filterCut * 0.85;
      gain -= smoothstep(cutoff - 0.12, cutoff + 0.06, t) * 1.1;
    }
    const y = H / 2 - Math.max(-1.5, Math.min(1.5, gain)) * (H / 2 - 4);
    points.push({ x: t * W, y });
  }
  const line = points.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(' ');
  const area = `${line} L ${W} ${H} L 0 ${H} Z`;
  const id = `eq-grad-${accent.includes('deck-a') ? 'a' : 'b'}`;

  const markers: Array<{ t: number; label: string; v: number }> = [
    { t: 0.16, label: 'LOW', v: channel.eq.low },
    { t: 0.5, label: 'MID', v: channel.eq.mid },
    { t: 0.84, label: 'HIGH', v: channel.eq.high },
  ];

  return (
    <div className="relative overflow-hidden rounded-md border border-white/5 bg-black/40">
      <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" className="block h-[46px] w-full">
        <defs>
          <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={accent} stopOpacity="0.35" />
            <stop offset="100%" stopColor={accent} stopOpacity="0" />
          </linearGradient>
        </defs>
        {/* griglia */}
        {[0.25, 0.5, 0.75].map((g) => (
          <line key={`h${g}`} x1="0" x2={W} y1={H * g} y2={H * g} stroke="rgba(255,255,255,0.06)" strokeWidth="1" />
        ))}
        {[0.25, 0.5, 0.75].map((g) => (
          <line key={`v${g}`} x1={W * g} x2={W * g} y1="0" y2={H} stroke="rgba(255,255,255,0.05)" strokeWidth="1" />
        ))}
        <line x1="0" x2={W} y1={H / 2} y2={H / 2} stroke="rgba(255,255,255,0.14)" strokeDasharray="3 3" strokeWidth="1" />
        <path d={area} fill={`url(#${id})`} />
        <path d={line} fill="none" stroke={accent} strokeWidth="1.8" strokeLinejoin="round" style={{ filter: `drop-shadow(0 0 3px ${accent})` }} />
        {markers.map((m) => {
          const idx = Math.round(m.t * samples);
          const p = points[idx];
          const active = m.v !== 12;
          return (
            <circle
              key={m.label}
              cx={p.x}
              cy={p.y}
              r={active ? 2.6 : 1.8}
              fill={active ? accent : 'rgba(255,255,255,0.35)'}
              stroke="#06070a"
              strokeWidth="1"
            />
          );
        })}
      </svg>
      <div className="pointer-events-none absolute inset-x-1 bottom-0.5 flex justify-between text-[7px] font-bold tracking-wider text-white/25">
        <span>LOW</span>
        <span>MID</span>
        <span>HIGH</span>
      </div>
    </div>
  );
}

function gauss(x: number, center: number, width: number): number {
  const d = (x - center) / width;
  return Math.exp(-0.5 * d * d);
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

/* ------------------------------------------------------------------ */
/* Stem + CUE                                                          */
/* ------------------------------------------------------------------ */

interface StemButtonProps {
  label: string;
  active: boolean;
  accent: string;
  dimmed?: boolean;
  onClick: () => void;
  phone?: boolean;
}

function StemButton({ label, active, accent, dimmed = false, onClick, phone = false }: StemButtonProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`min-w-0 truncate rounded border ${
        phone ? 'px-0.5 py-[5px] text-[7.5px]' : 'px-0.5 py-[3px] text-[7.5px]'
      } font-bold leading-none tracking-normal transition ${
        active
          ? 'on-accent'
          : dimmed
            ? 'border-white/5 bg-white/[0.02] text-white/25'
            : 'border-white/10 bg-white/5 text-white/55 hover:bg-white/10'
      }`}
      style={active ? { background: accent, borderColor: accent, boxShadow: `0 0 12px -4px ${accent}` } : undefined}
    >
      {label}
    </button>
  );
}

interface CueButtonProps {
  deckId: DeckId;
  active: boolean;
  onClick: () => void;
  phone?: boolean;
}

function CueButton({ deckId, active, onClick, phone = false }: CueButtonProps) {
  const accent = DECK_ACCENTS[deckId];
  return (
    <button
      type="button"
      onClick={onClick}
      className={`hw-pad3d flex items-center justify-center gap-1 text-[9px] font-bold tracking-wider ${
        phone ? 'h-7 py-0 text-[8px]' : 'py-1'
      } ${active ? 'lit' : ''}`}
      style={
        active
          ? { color: accent, boxShadow: `0 0 12px -4px ${accent}` }
          : { color: 'rgba(255,255,255,0.55)' }
      }
    >
      <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
        <path d="M3 14v-3a9 9 0 0 1 18 0v3" />
        <path d="M13 18a3 3 0 1 0 0 4" />
        <rect x="2" y="14" width="4" height="6" rx="1" />
        <rect x="18" y="14" width="4" height="6" rx="1" />
      </svg>
      CUE {deckId}
    </button>
  );
}
