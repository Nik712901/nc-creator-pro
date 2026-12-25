/**
 * Mixer centrale 4-DECK PRO: blocco "MIXER 4 CH" con griglia simmetrica
 * grid-cols-4 — CH1 verde (#39ff14), CH2 rosso (#ff3131), CH3 ambra
 * (#ffb300), CH4 ciano (#00f5ff). Ogni colonna è completa e senza tagli:
 * badge, VU-Meter LED, EQ (HIGH / MID / LOW) + FILTER, Fader volume e CUE.
 * Sotto: sezione MASTER compatta (VU stereo + volume) e CROSSFADER.
 */
import { useConsole, ALL_DECK_IDS } from '@/context/ConsoleContext';
import { Fader } from '@/components/controls/Fader';
import { Knob } from '@/components/controls/Knob';
import { VuMeter } from '@/components/controls/VuMeter';
import { Crossfader } from '@/components/controls/Crossfader';
import { DECK4_ACCENTS } from '@/components/deck/DeckPanel';

export interface FourChannelMixerProps {
  className?: string;
}

export function FourChannelMixer({ className }: FourChannelMixerProps) {
  const {
    engine,
    decks,
    sandbox,
    toggleSandbox,
    setChannel,
    setEQ,
    setMonitor,
    crossfader,
    setCrossfader,
    masterVolume,
    setMasterVolume,
  } = useConsole();

  return (
    <section
      className={`hw-chassis relative flex min-h-0 min-w-0 flex-col overflow-hidden ${className ?? ''}`}
      aria-label="Mixer centrale 4 canali"
    >
      {/* Viti torx angolari */}
      <div className="hw-corner tl" />
      <div className="hw-corner tr" />
      <div className="hw-corner bl" />
      <div className="hw-corner br" />

      {/* Header */}
      <div className="flex shrink-0 items-center justify-between gap-1.5 border-b border-white/10 px-4 py-1.5">
        <div className="flex min-w-0 items-center gap-1.5">
          <span className="label-micro whitespace-nowrap">MIXER 4 CH</span>
          <span className="flex items-center gap-0.5" aria-hidden="true">
            {ALL_DECK_IDS.map((id) => (
              <span
                key={id}
                className="inline-block h-1.5 w-1.5 rounded-full"
                style={{ background: DECK4_ACCENTS[id], boxShadow: `0 0 6px ${DECK4_ACCENTS[id]}` }}
              />
            ))}
          </span>
        </div>
        <button
          type="button"
          onClick={toggleSandbox}
          title="SANDBOX: ascolta in cuffia/anteprima locale senza mandare audio alla stanza o alla registrazione"
          aria-pressed={sandbox}
          className={`flex shrink-0 items-center gap-1 rounded-md border px-2 py-1 text-[9px] font-extrabold tracking-widest transition ${sandbox ? 'fluo-pulse' : ''}`}
          style={
            sandbox
              ? {
                  background: 'var(--deck-a)',
                  borderColor: 'var(--deck-a)',
                  color: 'var(--on-accent)',
                  boxShadow: '0 0 14px -3px var(--deck-a)',
                }
              : {
                  background: 'color-mix(in srgb, var(--deck-a) 7%, transparent)',
                  borderColor: 'color-mix(in srgb, var(--deck-a) 28%, transparent)',
                  color: 'var(--deck-a)',
                }
          }
        >
          <span
            className="inline-block h-1.5 w-1.5 rounded-full"
            style={{ background: sandbox ? 'var(--on-accent)' : 'var(--deck-a)' }}
          />
          SANDBOX {sandbox ? 'ON' : 'OFF'}
        </button>
      </div>

      {/* Corpo: griglia simmetrica 4 colonne + master + crossfader */}
      <div className="flex min-h-0 min-w-0 flex-1 flex-col gap-1 p-1.5">
        <div className="hw-four-grid grid min-h-0 min-w-0 flex-1 grid-cols-4 gap-1">
          {ALL_DECK_IDS.map((id, index) => {
            const deck = decks[id];
            const accent = DECK4_ACCENTS[id];
            const channel = deck.channel;
            return (
              <div
                key={id}
                className="hw-channel-strip flex min-h-0 min-w-0 flex-col items-center gap-0.5 overflow-hidden rounded-lg border p-1"
                style={{
                  borderColor: `color-mix(in srgb, ${accent} 38%, transparent)`,
                  boxShadow: `inset 0 1px 0 rgba(255,255,255,0.06), inset 0 0 18px -14px ${accent}`,
                }}
              >
                {/* Badge canale */}
                <div className="flex shrink-0 items-center justify-center gap-1">
                  <span
                    className="on-accent flex h-4 w-4 shrink-0 items-center justify-center rounded font-display text-[9px] font-bold leading-none"
                    style={{ background: accent, boxShadow: `0 0 10px -3px ${accent}` }}
                  >
                    {index + 1}
                  </span>
                  <span className="label-micro whitespace-nowrap text-[8px]">CH {index + 1}</span>
                </div>

                {/* VU-Meter LED canale (flessibile, nascosto solo su schermi molto bassi) */}
                <div className="hidden min-h-[22px] w-full min-w-0 flex-1 items-stretch justify-center [@media(min-height:820px)]:flex">
                  <VuMeter getLevel={() => engine.getDeckLevel(id)} segments={16} className="h-full" />
                </div>

                {/* GAIN + EQ + FILTER: colonna verticale compatta allineata su 4 colonne identiche */}
                <div className="hw-channel-knobs flex w-full shrink-0 flex-col items-stretch gap-px">
                  <Knob
                    label="GAIN"
                    value={channel.gain}
                    min={0}
                    max={100}
                    defaultValue={50}
                    accent={accent}
                    size={16}
                    format={(v) => (v === 50 ? '0dB' : `${v > 50 ? '+' : ''}${(((v - 50) / 50) * 12).toFixed(1)}`)}
                    onChange={(v) => setChannel(id, { gain: v })}
                  />
                  <Knob
                    label="HIGH"
                    value={channel.eq.high}
                    min={0}
                    max={24}
                    defaultValue={12}
                    accent={accent}
                    size={16}
                    format={(v) => `${v - 12 > 0 ? '+' : ''}${(v - 12).toFixed(0)}`}
                    onChange={(v) => setEQ(id, 'high', v)}
                  />
                  <Knob
                    label="MID"
                    value={channel.eq.mid}
                    min={0}
                    max={24}
                    defaultValue={12}
                    accent={accent}
                    size={16}
                    format={(v) => `${v - 12 > 0 ? '+' : ''}${(v - 12).toFixed(0)}`}
                    onChange={(v) => setEQ(id, 'mid', v)}
                  />
                  <Knob
                    label="LOW"
                    value={channel.eq.low}
                    min={0}
                    max={24}
                    defaultValue={12}
                    accent={accent}
                    size={16}
                    format={(v) => `${v - 12 > 0 ? '+' : ''}${(v - 12).toFixed(0)}`}
                    onChange={(v) => setEQ(id, 'low', v)}
                  />
                  <Knob
                    label="FILTER"
                    value={channel.filter}
                    min={0}
                    max={100}
                    defaultValue={0}
                    accent={accent}
                    size={16}
                    format={(v) => (v < 1 ? 'OFF' : `${Math.round(v)}%`)}
                    onChange={(v) => setChannel(id, { filter: v })}
                  />
                </div>

                {/* Fader canale */}
                <div className="min-h-0 w-full min-w-0 flex-1">
                  <Fader
                    label={`CH${index + 1}`}
                    value={channel.volume}
                    min={0}
                    max={100}
                    defaultValue={80}
                    accent={accent}
                    format={(v) => `${Math.round(v)}`}
                    onChange={(v) => setChannel(id, { volume: v })}
                  />
                </div>

                {/* CUE cuffia */}
                <button
                  type="button"
                  onClick={() => setMonitor(id, !channel.monitor)}
                  aria-pressed={channel.monitor}
                  title={`CUE cuffia CH ${index + 1}`}
                  className={`flex w-full shrink-0 items-center justify-center gap-1 rounded-md border py-0.5 text-[8px] font-extrabold tracking-wider transition ${
                    channel.monitor ? '' : 'text-white/55 hover:bg-white/5'
                  }`}
                  style={
                    channel.monitor
                      ? {
                          background: `color-mix(in srgb, ${accent} 20%, transparent)`,
                          borderColor: accent,
                          color: accent,
                          boxShadow: `0 0 12px -4px ${accent}`,
                        }
                      : { borderColor: 'rgba(255,255,255,0.1)', background: 'rgba(255,255,255,0.03)' }
                  }
                >
                  <svg width="9" height="9" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
                    <path d="M3 14v-3a9 9 0 0 1 18 0v3" />
                    <path d="M13 18a3 3 0 1 0 0 4" />
                    <rect x="2" y="14" width="4" height="6" rx="1" />
                    <rect x="18" y="14" width="4" height="6" rx="1" />
                  </svg>
                  CUE
                </button>
              </div>
            );
          })}
        </div>

        {/* MASTER compatto: VU stereo + volume */}
        <div className="flex shrink-0 items-center gap-2 rounded-lg border border-white/10 bg-black/25 px-2 py-1">
          <span className="label-micro shrink-0">MASTER</span>
          <div className="flex h-5 shrink-0 items-stretch gap-0.5" title="VU Meter Master L / R">
            <VuMeter getLevel={() => engine.getMasterStereoLevel().left} segments={10} className="h-full" />
            <VuMeter getLevel={() => engine.getMasterStereoLevel().right} segments={10} className="h-full" />
          </div>
          <input
            type="range"
            min={0}
            max={100}
            value={Math.round(masterVolume)}
            onChange={(event) => setMasterVolume(Number(event.target.value))}
            className="h-1 min-w-0 flex-1 cursor-pointer"
            aria-label="Volume master"
            title="Volume master"
          />
          <span className="readout w-6 shrink-0 text-right text-[10px] text-white/75">{Math.round(masterVolume)}</span>
        </div>

        {/* CROSSFADER */}
        <div className="shrink-0">
          <Crossfader
            value={crossfader}
            onChange={setCrossfader}
            accentA={DECK4_ACCENTS.A}
            accentB={DECK4_ACCENTS.B}
          />
        </div>
      </div>
    </section>
  );
}
