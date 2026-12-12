import { useCallback } from 'react';

const setTracks = (fn: (prev: any) => any) => {};
const setVideoUrls = (fn: (prev: Record<string, string>) => Record<string, string>) => {};
const setDeckStates = (fn: (prev: any) => any) => {};
const setTargetDeck = (deck: string) => {};

const isVideo = false;
const track = { file: new Blob() };
const deckKey = 'A';

const fn = useCallback(() => {
  setTracks((prev) => ({ ...prev, [deckKey]: { title: 'test' } }));
  setVideoUrls((prev) => {
    const old = prev[deckKey];
    if (old && old.startsWith('blob:')) URL.revokeObjectURL(old);
    return { ...prev, [deckKey]: isVideo ? URL.createObjectURL(track.file) : null };
  });
  setDeckStates((prev) => ({
    ...prev,
    [deckKey]: { test: true },
  }));
  setTargetDeck(deckKey);
}, []);