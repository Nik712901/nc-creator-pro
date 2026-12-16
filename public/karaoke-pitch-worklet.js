/**
 * Processor AudioWorklet per la Suite Karaoke Pro:
 * - pitch shifter granulare (±6 semitoni) senza alterare il tempo
 * - Vocal Remover Pro: center-cancel (Mid/Side) e isolamento voce
 */
class KaraokePitchProcessor extends AudioWorkletProcessor {
  constructor() {
    super();
    this.semitones = 0;
    this.mode = 'stereo';
    this.N = 16384;
    this.G = 2048;
    this.HALF = 1024;
    this.channels = [0, 1].map(() => ({
      buf: new Float32Array(this.N),
      write: 0,
      pos: [0, 0],
      age: [0, this.HALF],
    }));
    this.port.onmessage = (event) => {
      const data = event.data || {};
      if (typeof data.semitones === 'number') this.semitones = data.semitones;
      if (typeof data.mode === 'string') this.mode = data.mode;
    };
  }

  process(inputs, outputs) {
    const input = inputs[0];
    const output = outputs[0];
    if (!output || output.length === 0) return true;
    const inL = input && input[0] ? input[0] : null;
    const inR = input && input[1] ? input[1] : inL;
    const outL = output[0];
    const outR = output[1] || output[0];
    const ratio = Math.pow(2, this.semitones / 12);
    const N = this.N;
    const G = this.G;
    const mode = this.mode;
    const frames = outL.length;

    for (let i = 0; i < frames; i += 1) {
      let l = inL ? inL[i] : 0;
      let r = inR ? inR[i] : l;
      if (mode === 'remove') {
        const diff = (l - r) * 0.92;
        l = diff;
        r = -diff;
      } else if (mode === 'isolate') {
        const mid = (l + r) * 0.5;
        const side = (l - r) * 0.5;
        l = mid + side * 0.14;
        r = mid - side * 0.14;
      }

      const samples = [l, r];
      for (let ch = 0; ch < 2; ch += 1) {
        const st = this.channels[ch];
        st.buf[st.write] = samples[ch];
        let acc = 0;
        for (let g = 0; g < 2; g += 1) {
          if (st.age[g] >= G) {
            st.age[g] = 0;
            st.pos[g] = st.write;
          }
          const idx = st.pos[g] | 0;
          acc += st.buf[(idx + N) % N] * (0.5 - 0.5 * Math.cos((2 * Math.PI * st.age[g]) / G));
          st.pos[g] += ratio;
          if (st.pos[g] >= N) st.pos[g] -= N;
          st.age[g] += 1;
        }
        st.write += 1;
        if (st.write >= N) st.write = 0;
        if (ch === 0) outL[i] = acc * 0.9;
        else outR[i] = acc * 0.9;
      }
      if (output.length === 1) outL[i] = (outL[i] + outR[i]) * 0.5;
    }
    return true;
  }
}

registerProcessor('karaoke-pitch', KaraokePitchProcessor);
