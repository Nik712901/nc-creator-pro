import { useCallback } from 'react';

const setTracks = (fn: (prev: any) => any) => {};
const setVideoUrls = (fn: (prev: Record<string, string>) => Record<string, string>) => {};
const setDeckStates = (fn: (prev: any) => any) => {};
const setTargetDeck = (deck: string) => {};

const isVideo = false;
const track = { file: new Blob() };
const deckKey = 'A';
const NEUTRAL_EQ10 = [0,0,0,0,0,0,0,0,0,0];

const fn = useCallback(() => {
  setTracks((prev: any) => ({
    ...prev,
    [deckKey]: { title: track.title, duration: 120, bpm: 128, key: '8A' },
  }));
  setVideoUrls((prev: any) => {
    const old = prev[deckKey];
    if (old && old.startsWith('blob:')) URL.revokeObjectURL(old);
    return { ...prev, [deckKey]: isVideo ? URL.createObjectURL(track.file) : null };
  }));
  setDeckStates((prev: any) => ({
    ...prev,
    [deckKey]: { isPlaying: false, isCue: false, pitch: 0, cueOffset: 0, loopIn: null, loopOut: null, isLooping: false, loopBeats: 4, hotCues: [null, null, null, null, null, null, null, null], eq10: [0,0,0,0,0,0,0,0,0,0], monitor: false },
  }));
  setTargetDeck(deckKey);
}, []);