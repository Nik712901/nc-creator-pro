import { useCallback } from 'react';
import type { DeckKey, LibraryTrack } from '@/types';

const engine: any = {};
const deckStatesRef: any = { current: {} };
const tracksRef: any = { current: {} };
const FALLBACK_BPM = 128;
const NEUTRAL_EQ10 = [0,0,0,0,0,0,0,0,0,0];

const loadTrack = useCallback(async (deckKey: DeckKey, track: LibraryTrack) => {
  try {
    const isVideo = false;
    await engine.loadFile(deckKey, track.file);

    const setTracks = (fn: any) => {};
    const setVideoUrls = (fn: any) => {};
    const setDeckStates = (fn: any) => {};
    const setTargetDeck = (deck: DeckKey) => {};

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
      [deckKey]: { isPlaying: false, isCue: false, pitch: 0, cueOffset: 0, loopIn: null, loopOut: null, isLooping: false, loopBeats: 4, hotCues: Array.from({ length: 8 }, () => null), eq10: [...NEUTRAL_EQ10], monitor: false },
    }));
    setTargetDeck(deckKey);
  } catch (error) {
    console.error(error);
  }
}, [engine]);