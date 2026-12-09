/*
 * NC CREATOR PRO · Live Vocal DSP worklet
 * Granular dual-head pitch shifter con crossfade Hann, pensato per
 * Auto-Tune live e voice changer a bassa latenza (grain 1024 campioni).
 * Il main thread invia { type: 'rate', value } con il rapporto di pitch
 * (2^(semitoni/12)) e { type: 'grain', value } per regolare la finestra.
 */
class LiveVocalProcessor extends AudioWorkletProcessor {
  constructor() {
    super();
    this.rate = 1;
    this.grain = 1024;
    this.ringSize = 8192;
    this.mask = this.ringSize - 1;
    this.ring = new Float32Array(this.ringSize);
    this.write = 0;
    this.phase = 0;
    this.port.onmessage = (event) => {
      const data = event.data || {};
      if (data.type === 'rate' && Number.isFinite(data.value)) {
        this.rate = Math.max(0.25, Math.min(4, data.value));
      } else if (data.type === 'grain' && Number.isFinite(data.value)) {
        this.grain = Math.max(256, Math.min(4096, data.value | 0));
      }
    };
  }

  process(inputs, outputs) {
    const input = inputs[0];
    const output = outputs[0];
    if (!output || output.length === 0) return true;
    const out = output[0];
    const n = out.length;
    const inCh = input && input.length > 0 ? input[0] : null;
    const ring = this.ring;
    const mask = this.mask;
    const grain = this.grain;
    const rate = this.rate;
    // Un head avanza più veloce/lento del write per cambiare pitch.
    const step = (1 - rate) / grain;
    const twoPi = Math.PI * 2;
    let write = this.write;
    let phase = this.phase;

    for (let i = 0; i < n; i += 1) {
      const sample = inCh ? inCh[i] : 0;
      ring[write] = sample;

      // Due testine a distanza di mezzo grano, finestre Hann complementari.
      const p1 = phase;
      let p2 = phase + 0.5;
      if (p2 >= 1) p2 -= 1;
      const rp1 = write - p1 * grain;
      const rp2 = write - p2 * grain;
      const i1 = Math.floor(rp1);
      const f1 = rp1 - i1;
      const a1 = ring[i1 & mask];
      const b1 = ring[(i1 + 1) & mask];
      const s1 = a1 + (b1 - a1) * f1;
      const i2 = Math.floor(rp2);
      const f2 = rp2 - i2;
      const a2 = ring[i2 & mask];
      const b2 = ring[(i2 + 1) & mask];
      const s2 = a2 + (b2 - a2) * f2;
      const w1 = 0.5 - 0.5 * Math.cos(twoPi * p1);
      out[i] = s1 * w1 + s2 * (1 - w1);

      phase += step;
      if (phase >= 1) phase -= 1;
      else if (phase < 0) phase += 1;
      write = (write + 1) & mask;
    }

    for (let c = 1; c < output.length; c += 1) {
      output[c].set(out);
    }
    this.write = write;
    this.phase = phase;
    return true;
  }
}

registerProcessor('live-vocal-processor', LiveVocalProcessor);
