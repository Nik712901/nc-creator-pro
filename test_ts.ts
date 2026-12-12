declare var URL: {
  createObjectURL: (obj: any) => string;
  revokeObjectURL: (url: string) => void;
};

const engine: any = {};
const deckStatesRef: any = { current: { A: { volume: 85, gain: 50, eq: { low: 12, mid: 12, high: 12 }, filter: 0, fx: [0,0,0] } } };
const tracksRef: any = { current: { A: { bpm: 128, key: '8A' } } };
const FALLBACK_BPM = 128;
const NEUTRAL_EQ10 = [0,0,0,0,0,0,0,0,0,0];

async function loadTrack(deckKey: 'A' | 'B', track: any) {
  const isVideo = false;
  await engine.loadFile(deckKey, track.file);
  const state = deckStatesRef.current[deckKey];
  engine.setVolume(deckKey, state.volume);
  engine.setChannelGain(deckKey, state.gain);
  engine.setEQ(deckKey, state.eq);
  engine.setFilter(deckKey, state.filter);
  engine.setFX(deckKey, 0, state.fx[0]);
  engine.setFX(deckKey, 1, state.fx[1]);
  engine.setFX(deckKey, 2, state.fx[2]);
  engine.setRate(deckKey, 1);
  engine.setLoop(deckKey, null, null, false);

  const setTracks = (fn: any) => {};
  const setVideoUrls = (fn: any) => {};
  const setDeckStates = (fn: any) => {};

  setTracks((prev: any) => ({
    ...prev,
    [deckKey]: { title: track.title, duration: engine.getDuration(deckKey), bpm: track.bpm, key: track.key },
  }));
  setVideoUrls((prev: any) => {
    const old = prev[deckKey];
    if (old && old.startsWith('blob:')) URL.revokeObjectURL(old);
    return { ...prev, [deckKey]: isVideo ? URL.createObjectURL(track.file) : null };
  }));
  setDeckStates((prev: any) => ({
    ...prev,
    [deckKey]: { ...prev[deckKey], isPlaying: false, isCue: false, pitch: 0, cueOffset: 0, loopIn: null, loopOut: null, isLooping: false, loopBeats: 4, hotCues: Array.from({ length: 8 }, () => null), eq10: [...NEUTRAL_EQ10], monitor: false },
  }));
}