/**
 * Catena spaziale condivisa da tutte le sorgenti vocali (kokoro-js, voce nativa
 * leggera e acapella caricati dall'utente):
 *
 *   input ─┬─ dry ──────────────────────────────────────────────┐
 *          ├─ ECHO STEREO 3/16 (ping-pong L/R, feedback damp) ───┤
 *          └─ SPACE REVERB (convolver 5.8s + early reflections) ─┤
 *                                                                 ▼
 *                                                        limiter → output
 *
 * L'eco è sincronizzato al BPM: 3/16 di una battuta 4/4 = 0.75 beat
 * (ossia una croma puntata), quindi delay = 0.75 * 60 / BPM.
 */

const MIN_BPM = 40;
const MAX_BPM = 220;

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

export interface VocalSpatialOptions {
  bpm?: number;
  /** 0..1 */
  echo?: number;
  /** 0..1 */
  reverb?: number;
  /** 0..1 */
  level?: number;
}

export class VocalSpatialChain {
  private readonly ctx: AudioContext;
  private readonly destination: AudioNode;
  private readonly inputNode: GainNode;
  private readonly outputNode: GainNode;
  private readonly dryGain: GainNode;
  private readonly echoInput: GainNode;
  private readonly echoGain: GainNode;
  private readonly echoDelayL: DelayNode;
  private readonly echoDelayR: DelayNode;
  private readonly echoFeedback: GainNode;
  private readonly echoDamp: BiquadFilterNode;
  private readonly reverbSend: GainNode;
  private readonly reverbPreDelay: DelayNode;
  private readonly reverbConvolver: ConvolverNode;
  private readonly reverbDamp: BiquadFilterNode;
  private readonly reverbGain: GainNode;
  private readonly limiter: DynamicsCompressorNode;
  private readonly disposed = { value: false };

  private bpm = 128;
  private echoAmount = 0.34;
  private reverbAmount = 0.42;

  constructor(ctx: AudioContext, destination: AudioNode, options: VocalSpatialOptions = {}) {
    this.ctx = ctx;
    this.destination = destination;

    this.inputNode = ctx.createGain();
    this.inputNode.gain.value = 1;

    this.outputNode = ctx.createGain();
    this.outputNode.gain.value = clamp(options.level ?? 0.9, 0, 2);

    this.dryGain = ctx.createGain();
    this.dryGain.gain.value = 0.88;

    // ---- ECHO STEREO 3/16 (ping-pong) ----
    this.echoInput = ctx.createGain();
    this.echoInput.gain.value = 1;
    this.echoDelayL = ctx.createDelay(2);
    this.echoDelayR = ctx.createDelay(2);
    this.echoFeedback = ctx.createGain();
    this.echoFeedback.gain.value = 0.38;
    this.echoDamp = ctx.createBiquadFilter();
    this.echoDamp.type = 'lowpass';
    this.echoDamp.frequency.value = 5200;
    this.echoDamp.Q.value = 0.7;
    this.echoGain = ctx.createGain();
    this.echoGain.gain.value = this.echoAmount * 0.55;

    const echoPanL = ctx.createStereoPanner();
    echoPanL.pan.value = -0.72;
    const echoPanR = ctx.createStereoPanner();
    echoPanR.pan.value = 0.72;

    this.inputNode.connect(this.echoInput);
    this.echoInput.connect(this.echoDelayL);
    this.echoDelayL.connect(echoPanL);
    echoPanL.connect(this.echoGain);
    this.echoDelayL.connect(this.echoDelayR);
    this.echoDelayR.connect(echoPanR);
    echoPanR.connect(this.echoGain);
    this.echoDelayR.connect(this.echoDamp);
    this.echoDamp.connect(this.echoFeedback);
    this.echoFeedback.connect(this.echoDelayL);

    // ---- SPACE REVERB ----
    this.reverbSend = ctx.createGain();
    this.reverbSend.gain.value = 1;
    this.reverbPreDelay = ctx.createDelay(0.25);
    this.reverbPreDelay.delayTime.value = 0.035;
    this.reverbConvolver = ctx.createConvolver();
    this.reverbConvolver.buffer = this.buildSpaceImpulse(5.8);
    this.reverbDamp = ctx.createBiquadFilter();
    this.reverbDamp.type = 'lowpass';
    this.reverbDamp.frequency.value = 7600;
    this.reverbDamp.Q.value = 0.6;
    this.reverbGain = ctx.createGain();
    this.reverbGain.gain.value = this.reverbAmount * 0.85;

    this.inputNode.connect(this.reverbSend);
    this.reverbSend.connect(this.reverbPreDelay);
    this.reverbPreDelay.connect(this.reverbConvolver);
    this.reverbConvolver.connect(this.reverbDamp);
    this.reverbDamp.connect(this.reverbGain);

    // ---- MIX + LIMITER ----
    this.limiter = ctx.createDynamicsCompressor();
    this.limiter.threshold.value = -10;
    this.limiter.knee.value = 20;
    this.limiter.ratio.value = 8;
    this.limiter.attack.value = 0.003;
    this.limiter.release.value = 0.22;

    this.inputNode.connect(this.dryGain);
    this.dryGain.connect(this.limiter);
    this.echoGain.connect(this.limiter);
    this.reverbGain.connect(this.limiter);
    this.limiter.connect(this.outputNode);
    this.outputNode.connect(this.destination);

    this.setBpm(options.bpm ?? 128);
    this.setEcho(options.echo ?? this.echoAmount);
    this.setReverb(options.reverb ?? this.reverbAmount);
  }

  get input(): AudioNode {
    return this.inputNode;
  }

  get output(): AudioNode {
    return this.outputNode;
  }

  /** Eco 3/16: dotted-eighth sincronizzato al BPM del deck. */
  setBpm(bpm: number): void {
    this.bpm = clamp(Number.isFinite(bpm) ? bpm : 128, MIN_BPM, MAX_BPM);
    const beat = 60 / this.bpm;
    const delaySeconds = beat * 0.75; // 3/16 note
    const now = this.ctx.currentTime;
    this.echoDelayL.delayTime.setTargetAtTime(clamp(delaySeconds, 0.02, 1.9), now, 0.04);
    this.echoDelayR.delayTime.setTargetAtTime(clamp(delaySeconds, 0.02, 1.9), now, 0.04);
  }

  /** amount 0..1 */
  setEcho(amount: number): void {
    this.echoAmount = clamp(amount, 0, 1);
    this.echoGain.gain.setTargetAtTime(this.echoAmount * 0.55, this.ctx.currentTime, 0.04);
    this.echoFeedback.gain.setTargetAtTime(0.18 + this.echoAmount * 0.42, this.ctx.currentTime, 0.04);
  }

  /** amount 0..1 */
  setReverb(amount: number): void {
    this.reverbAmount = clamp(amount, 0, 1);
    this.reverbGain.gain.setTargetAtTime(this.reverbAmount * 0.9, this.ctx.currentTime, 0.05);
  }

  getBpm(): number {
    return this.bpm;
  }

  dispose(): void {
    if (this.disposed.value) return;
    this.disposed.value = true;
    const nodes: AudioNode[] = [
      this.inputNode,
      this.outputNode,
      this.dryGain,
      this.echoInput,
      this.echoGain,
      this.echoDelayL,
      this.echoDelayR,
      this.echoFeedback,
      this.echoDamp,
      this.reverbSend,
      this.reverbPreDelay,
      this.reverbConvolver,
      this.reverbDamp,
      this.reverbGain,
      this.limiter,
    ];
    nodes.forEach((node) => {
      try {
        node.disconnect();
      } catch {
        // nodo già scollegato
      }
    });
  }

  /** Riverbero "space": coda lunga, early reflections e leggera modulazione. */
  private buildSpaceImpulse(seconds: number): AudioBuffer {
    const length = Math.max(1, Math.floor(this.ctx.sampleRate * seconds));
    const buffer = this.ctx.createBuffer(2, length, this.ctx.sampleRate);
    const earlyTaps = [0.013, 0.029, 0.047, 0.071, 0.103, 0.137];

    for (let channel = 0; channel < 2; channel += 1) {
      const data = buffer.getChannelData(channel);
      const offset = channel === 0 ? 0 : 0.0037;
      for (let i = 0; i < length; i += 1) {
        const progress = i / length;
        const envelope = Math.pow(1 - progress, 2.1);
        const shimmer = Math.sin(i * 0.0007 + channel * 1.7) * 0.08 + 1;
        data[i] = (Math.random() * 2 - 1) * envelope * shimmer;
      }
      earlyTaps.forEach((tap, index) => {
        const position = Math.floor((tap + offset) * this.ctx.sampleRate);
        if (position < length) {
          data[position] += (index % 2 === 0 ? 0.62 : -0.5) * (1 - index / earlyTaps.length);
        }
      });
    }
    return buffer;
  }
}
