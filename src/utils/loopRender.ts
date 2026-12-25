/**
 * Renderer offline dei loop dell'arranger: trasforma la performance
 * registrata (note del piano quantizzate a 16 step) + il pattern
 * dell'arranger (batteria, basso, accordi) in un file WAV stereo pronto
 * per essere caricato su DECK A/B.
 */
import {
  getArrangerSection,
  getSectionSteps,
  getStepEvents,
  type ArrangerSectionId,
  type ArrangerStyleId,
} from '@/engine/Arranger';
import {
  TIMBRES,
  TIMBRE_ATTACK,
  TIMBRE_RELEASE,
  PianoSynth,
  type PianoTimbre,
} from '@/engine/PianoSynth';
import type { ArrangerTrackMix } from '@/types';

export interface LoopNoteEvent {
  midi: number;
  /** Step di inizio quantizzato (0..15). */
  step: number;
  /** Durata in step (>= 1). */
  length: number;
  velocity: number;
}

export interface RenderLoopOptions {
  bpm: number;
  events: LoopNoteEvent[];
  styleId: ArrangerStyleId;
  sectionId: ArrangerSectionId;
  includeArranger: boolean;
  /** Override degli step per la sezione corrente (true = attivo). */
  overrides?: boolean[];
  /** Timbro per le note registrate e il comping. */
  timbre?: PianoTimbre;
  /** Mixer interno tracce (DRUMS, BASS, CHORD, LEAD, FX). */
  trackMix?: ArrangerTrackMix;
}

const DEFAULT_TRACK_MIX: ArrangerTrackMix = { drums: 100, bass: 100, chord: 100, lead: 100, fx: 100 };

const SAMPLE_RATE = 44100;

/** Renderizza il loop e restituisce un File WAV pronto per il deck. */
export async function renderLoopToFile(options: RenderLoopOptions): Promise<File> {
  const { bpm, events, styleId, sectionId, includeArranger, overrides, timbre = 'grand' } = options;
  const bpmSafe = Math.max(50, Math.min(200, bpm));
  const stepDur = 60 / bpmSafe / 4;
  const loopDur = stepDur * 16;
  const tail = 0.9;
  const total = loopDur + tail;

  const OfflineCtor: typeof OfflineAudioContext | undefined =
    (window as Window & { OfflineAudioContext?: typeof OfflineAudioContext }).OfflineAudioContext ??
    (window as Window & { webkitOfflineAudioContext?: typeof OfflineAudioContext }).webkitOfflineAudioContext;
  if (!OfflineCtor) throw new Error('OfflineAudioContext non disponibile');
  const ctx = new OfflineCtor(2, Math.ceil(total * SAMPLE_RATE), SAMPLE_RATE);

  // Catena master con anti-clipping.
  const master = ctx.createGain();
  master.gain.value = 0.82;
  const comp = ctx.createDynamicsCompressor();
  comp.threshold.value = -12;
  comp.knee.value = 18;
  comp.ratio.value = 4;
  comp.attack.value = 0.004;
  comp.release.value = 0.16;
  master.connect(comp);
  comp.connect(ctx.destination);

  // Rumore condiviso per hi-hat / clap / snare.
  const noiseLen = Math.floor(SAMPLE_RATE * 0.8);
  const noise = ctx.createBuffer(1, noiseLen, SAMPLE_RATE);
  const noiseData = noise.getChannelData(0);
  for (let i = 0; i < noiseLen; i += 1) noiseData[i] = Math.random() * 2 - 1;

  const noiseBurst = (when: number, dur: number, type: BiquadFilterType, freq: number, peak: number): void => {
    const src = ctx.createBufferSource();
    src.buffer = noise;
    const filter = ctx.createBiquadFilter();
    filter.type = type;
    filter.frequency.value = freq;
    filter.Q.value = 0.9;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, when);
    g.gain.linearRampToValueAtTime(peak, when + 0.004);
    g.gain.exponentialRampToValueAtTime(0.001, when + dur);
    src.connect(filter);
    filter.connect(g);
    g.connect(master);
    src.start(when);
    src.stop(when + dur + 0.05);
  };

  const kick = (when: number, startFreq: number, endFreq: number, peak: number, decay: number): void => {
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(startFreq, when);
    osc.frequency.exponentialRampToValueAtTime(endFreq, when + decay * 0.6);
    const g = ctx.createGain();
    g.gain.setValueAtTime(peak, when);
    g.gain.exponentialRampToValueAtTime(0.001, when + decay);
    osc.connect(g);
    g.connect(master);
    osc.start(when);
    osc.stop(when + decay + 0.05);
  };

  const clap = (when: number, peak: number): void => {
    noiseBurst(when, 0.05, 'bandpass', 1300, peak);
    noiseBurst(when + 0.035, 0.05, 'bandpass', 1500, peak);
    noiseBurst(when + 0.075, 0.06, 'bandpass', 1700, peak * 0.9);
    noiseBurst(when + 0.12, 0.17, 'bandpass', 1900, peak * 0.9);
  };

  const tone = (midi: number, when: number, dur: number, velocity: number, voiceTimbre: PianoTimbre): void => {
    const freq = PianoSynth.midiToFreq(midi);
    const partials = TIMBRES[voiceTimbre];
    const attack = TIMBRE_ATTACK[voiceTimbre];
    const release = TIMBRE_RELEASE[voiceTimbre];
    const end = when + Math.max(0.04, dur);
    const stopAt = end + release + 0.1;

    const env = ctx.createGain();
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = voiceTimbre === 'bass' ? Math.min(1600, freq * 6) : Math.min(11000, freq * 8);
    filter.Q.value = voiceTimbre === 'bass' ? 2.2 : 0.5;
    filter.connect(env);
    env.connect(master);

    const peak = (voiceTimbre === 'bass' ? 0.32 : 0.2) * velocity;
    env.gain.setValueAtTime(0.0001, when);
    env.gain.exponentialRampToValueAtTime(Math.max(0.0002, peak), when + attack);
    if (voiceTimbre === 'strings' || voiceTimbre === 'organ') {
      env.gain.setTargetAtTime(peak * 0.85, when + attack, 0.25);
    } else {
      env.gain.exponentialRampToValueAtTime(Math.max(0.0001, peak * 0.55), when + attack + 0.3);
      env.gain.setTargetAtTime(peak * 0.38, when + attack + 0.3, voiceTimbre === 'bass' ? 0.25 : 0.6);
    }
    env.gain.setTargetAtTime(0.0001, end, release * 0.28);

    for (const partial of partials) {
      const osc = ctx.createOscillator();
      osc.type = partial.type;
      osc.frequency.value = freq * partial.ratio;
      if (partial.detune) osc.detune.value = partial.detune;
      const pg = ctx.createGain();
      pg.gain.value = partial.gain;
      osc.connect(pg);
      pg.connect(filter);
      osc.start(when);
      osc.stop(stopAt);
    }
  };

  /* ---- Arranger ---- */
  if (includeArranger) {
    const mix = options.trackMix ?? DEFAULT_TRACK_MIX;
    const drumVol = mix.drums / 100;
    const bassVol = mix.bass / 100;
    const chordVol = mix.chord / 100;
    const leadVol = mix.lead / 100;
    const fxVol = mix.fx / 100;
    const defaults = getSectionSteps(styleId, sectionId);
    for (let step = 0; step < 16; step += 1) {
      const enabled = overrides ? overrides[step] !== false : defaults[step];
      if (!enabled) continue;
      const ev = getStepEvents(styleId, sectionId, step, true);
      const when = step * stepDur;
      if (drumVol > 0)
        for (const hit of ev.drumHits) {
          const v = hit.velocity * drumVol;
          switch (hit.id) {
            case 'kick':
              kick(when, 150, 45, 0.85 * v, 0.35);
              break;
            case 'kickHard':
              kick(when, 190, 38, 1.02 * v, 0.45);
              noiseBurst(when, 0.04, 'highpass', 4000, 0.3 * v);
              break;
            case 'kickSnare':
              kick(when, 220, 140, 0.42 * v, 0.12);
              noiseBurst(when, 0.18, 'bandpass', 1800, 0.46 * v);
              break;
            case 'clap':
              clap(when, 0.38 * v);
              break;
            case 'hihat1':
              noiseBurst(when, 0.055, 'highpass', 7500, 0.34 * v);
              break;
            case 'hihat2':
              noiseBurst(when, 0.085, 'highpass', 8500, 0.32 * v);
              break;
            case 'hihat3':
              noiseBurst(when, 0.14, 'highpass', 9500, 0.3 * v);
              break;
            case 'hihat4':
              noiseBurst(when, 0.22, 'highpass', 10000, 0.28 * v);
              break;
            default:
              break;
          }
        }
      if (ev.bassMidi !== null && bassVol > 0) {
        tone(ev.bassMidi, when, stepDur * 0.92, ev.bassVelocity * bassVol, 'bass');
      }
      if (ev.compChord && chordVol > 0) {
        const compTimbre: PianoTimbre = timbre === 'bass' ? 'electric' : timbre;
        const per = (ev.compVelocity * chordVol) / Math.sqrt(ev.compChord.length);
        for (const midi of ev.compChord) {
          tone(midi, when, stepDur * ev.compHoldSteps, per, compTimbre);
        }
      }
      // LEAD: arpeggio accordi un'ottava sopra.
      if (ev.leadMidi !== null && leadVol > 0) {
        tone(ev.leadMidi, when, stepDur * 0.9, ev.leadVelocity * leadVol, 'electric');
      }
      // FX: crash / spin / explosion di sezione.
      if (ev.fxHit && fxVol > 0) {
        const v = ev.fxVelocity * fxVol;
        if (ev.fxHit === 'hihat4') {
          noiseBurst(when, 0.45, 'highpass', 8200, 0.24 * v);
        } else if (ev.fxHit === 'spin') {
          noiseBurst(when, 0.5, 'bandpass', 2400, 0.16 * v);
          noiseBurst(when + 0.12, 0.4, 'bandpass', 4200, 0.12 * v);
        } else if (ev.fxHit === 'explosion') {
          kick(when, 210, 34, 0.9 * v, 0.6);
          noiseBurst(when, 0.5, 'lowpass', 800, 0.4 * v);
        }
      }
    }
  }

  /* ---- Note registrate ---- */
  for (const event of events) {
    const when = (((event.step % 16) + 16) % 16) * stepDur;
    const dur = Math.max(1, event.length) * stepDur * 0.94;
    tone(event.midi, when, dur, Math.max(0.2, Math.min(1, event.velocity)), timbre);
  }

  const rendered = await ctx.startRendering();
  const wav = audioBufferToWav(rendered);
  const blob = new Blob([wav], { type: 'audio/wav' });
  const section = getArrangerSection(styleId, sectionId);
  void section;
  const safeBpm = Math.round(bpmSafe);
  const name = `Loop ${styleId}_${sectionId}_${safeBpm}bpm.wav`;
  return new File([blob], name, { type: 'audio/wav' });
}

/** Converte un AudioBuffer in WAV PCM 16-bit interleaved. */
export function audioBufferToWav(buffer: AudioBuffer): ArrayBuffer {
  const channels = buffer.numberOfChannels;
  const sampleRate = buffer.sampleRate;
  const frames = buffer.length;
  const bytesPerSample = 2;
  const blockAlign = channels * bytesPerSample;
  const dataSize = frames * blockAlign;
  const out = new ArrayBuffer(44 + dataSize);
  const view = new DataView(out);

  const writeString = (offset: number, str: string): void => {
    for (let i = 0; i < str.length; i += 1) view.setUint8(offset + i, str.charCodeAt(i));
  };

  writeString(0, 'RIFF');
  view.setUint32(4, 36 + dataSize, true);
  writeString(8, 'WAVE');
  writeString(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, channels, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * blockAlign, true);
  view.setUint16(32, blockAlign, true);
  view.setUint16(34, 16, true);
  writeString(36, 'data');
  view.setUint32(40, dataSize, true);

  const channelData: Float32Array[] = [];
  for (let ch = 0; ch < channels; ch += 1) channelData.push(buffer.getChannelData(ch));

  let offset = 44;
  for (let i = 0; i < frames; i += 1) {
    for (let ch = 0; ch < channels; ch += 1) {
      const sample = Math.max(-1, Math.min(1, channelData[ch][i]));
      view.setInt16(offset, sample < 0 ? sample * 0x8000 : sample * 0x7fff, true);
      offset += 2;
    }
  }
  return out;
}
