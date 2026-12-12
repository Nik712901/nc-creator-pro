import { useCallback } from 'react';

const setVideoUrls = (fn: (prev: Record<string, string>) => Record<string, string>) => {};

const isVideo = false;
const track = { file: new Blob() };
const deckKey = 'A';

const fn = useCallback(() => {
  setVideoUrls((prev) => {
    const old = prev[deckKey];
    if (old && old.startsWith('blob:')) URL.revokeObjectURL(old);
    return { ...prev, [deckKey]: isVideo ? URL.createObjectURL(track.file) : null };
  });
}, []);