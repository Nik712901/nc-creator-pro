import { useCallback, useEffect, useRef, useState } from 'react';
import { Maximize2, Minimize2, MonitorPlay, X } from 'lucide-react';
import VideoDeckScreen from '@/components/pro/VideoDeckScreen';
import VideoCommandPanel from '@/components/pro/VideoCommandPanel';
import { DECK_ACCENTS } from '@/components/pro/ProMixer';
import { closeDetachedModuleWindow } from '@/utils/detachedWindows';
import {
  postKaraoke,
  subscribeKaraoke,
  type KaraokeDeckKey,
  type KaraokeDeckSnapshot,
} from '@/utils/karaokeBus';
import { cn } from '@/utils/cn';

const EMPTY_DECK: Record<KaraokeDeckKey, KaraokeDeckSnapshot> = {
  A: {
    deck: 'A',
    title: null,
    bpm: 128,
    isPlaying: false,
    isCue: false,
    position: 0,
    duration: 0,
    vocalMuted: false,
    harmonizer: false,
    micLevel: 60,
    vocalDelay: 25,
    vocalReverb: 30,
  },
  B: {
    deck: 'B',
    title: null,
    bpm: 128,
    isPlaying: false,
    isCue: false,
    position: 0,
    duration: 0,
    vocalMuted: false,
    harmonizer: false,
    micLevel: 60,
    vocalDelay: 25,
    vocalReverb: 30,
  },
};

/**
 * Finestra Karaoke / Video a schermo intero (second screen).
 * Usa esclusivamente i componenti originali completi:
 * VideoDeckScreen (schermo video + testi) e VideoCommandPanel (plancia comandi).
 * Lo stato arriva dalla consolle centrale via BroadcastChannel.
 */
export default function KaraokeWindowView() {
  const [decks, setDecks] = useState<Record<KaraokeDeckKey, KaraokeDeckSnapshot>>(EMPTY_DECK);
  const [activeDeck, setActiveDeck] = useState<KaraokeDeckKey>('A');
  const [masterTitle, setMasterTitle] = useState<string | null>(null);
  const [mediaUrls, setMediaUrls] = useState<Record<KaraokeDeckKey, string | null>>({ A: null, B: null });
  const [isFullscreen, setIsFullscreen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const mediaRef = useRef<Record<KaraokeDeckKey, string | null>>({ A: null, B: null });

  useEffect(() => {
    return subscribeKaraoke((message) => {
      if (message.type === 'state') {
        const next = { ...EMPTY_DECK };
        message.decks.forEach((deck) => {
          next[deck.deck] = deck;
        });
        setDecks(next);
        setActiveDeck(message.activeDeck);
        setMasterTitle(message.masterTitle);
        return;
      }
      if (message.type === 'media') {
        const previous = mediaRef.current[message.deck];
        if (previous) URL.revokeObjectURL(previous);
        const url = message.blob ? URL.createObjectURL(message.blob) : null;
        mediaRef.current[message.deck] = url;
        setMediaUrls((current) => ({ ...current, [message.deck]: url }));
      }
    });
  }, []);

  useEffect(() => {
    return () => {
      (['A', 'B'] as KaraokeDeckKey[]).forEach((deck) => {
        const url = mediaRef.current[deck];
        if (url) URL.revokeObjectURL(url);
      });
    };
  }, []);

  useEffect(() => {
    const onChange = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', onChange);
    return () => document.removeEventListener('fullscreenchange', onChange);
  }, []);

  const toggleFullscreen = useCallback(() => {
    if (document.fullscreenElement) {
      void document.exitFullscreen();
      return;
    }
    void rootRef.current?.requestFullscreen?.().catch(() => {
      // Fullscreen non consentito dal browser: resta la finestra dedicata.
    });
  }, []);

  const sendCommand = useCallback((deck: KaraokeDeckKey, action: string) => {
    postKaraoke({ type: 'command', deck, action });
  }, []);

  return (
    <div ref={rootRef} className="flex h-full min-h-0 w-full flex-col gap-2 overflow-y-auto bg-[#050914] p-2 text-white">
      <header className="flex shrink-0 items-center justify-between gap-2 rounded-xl border border-amber-300/30 bg-black/60 px-3 py-2">
        <div className="flex min-w-0 items-center gap-2">
          <MonitorPlay size={16} className="shrink-0 text-amber-300" />
          <span className="min-w-0 truncate text-xs font-black uppercase tracking-widest text-amber-100">
            📺 Karaoke / Video — Second Screen
          </span>
          {masterTitle && (
            <span className="hidden min-w-0 truncate text-[10px] font-bold uppercase tracking-wider text-white/45 sm:block">
              {masterTitle}
            </span>
          )}
        </div>
        <div className="flex shrink-0 items-center gap-1.5">
          <button
            type="button"
            onClick={toggleFullscreen}
            className="flex h-8 items-center gap-1.5 rounded-lg border border-amber-300/50 bg-amber-400/15 px-3 text-[10px] font-black uppercase tracking-wider text-amber-100 active:scale-95"
            aria-label={isFullscreen ? 'Esci da schermo intero' : 'Schermo intero'}
          >
            {isFullscreen ? <Minimize2 size={13} /> : <Maximize2 size={13} />}
            {isFullscreen ? 'Riduci' : 'Schermo intero'}
          </button>
          <button
            type="button"
            onClick={() => closeDetachedModuleWindow()}
            className="flex h-8 items-center gap-1.5 rounded-lg border border-white/15 bg-white/5 px-3 text-[10px] font-black uppercase tracking-wider text-white/60 active:scale-95"
          >
            <X size={13} /> Chiudi
          </button>
        </div>
      </header>

      <div className="grid min-h-0 flex-1 grid-cols-1 gap-2 lg:grid-cols-2">
        {(['A', 'B'] as KaraokeDeckKey[]).map((deckKey) => {
          const deck = decks[deckKey];
          return (
            <VideoDeckScreen
              key={deckKey}
              deckKey={deckKey}
              accent={DECK_ACCENTS[deckKey]}
              title={deck.title}
              artist={null}
              bpm={deck.bpm}
              isPlaying={deck.isPlaying}
              position={deck.position}
              duration={deck.duration}
              mediaSrc={mediaUrls[deckKey]}
              onOpenExternal={toggleFullscreen}
              className={cn('min-h-0', activeDeck === deckKey ? 'ring-1 ring-amber-300/40' : '')}
            />
          );
        })}
      </div>

      <div className="shrink-0">
        <VideoCommandPanel
          deckKey={activeDeck}
          isPlaying={decks[activeDeck].isPlaying}
          isCue={decks[activeDeck].isCue}
          vocalMuted={decks[activeDeck].vocalMuted}
          micLevel={decks[activeDeck].micLevel}
          vocalDelay={decks[activeDeck].vocalDelay}
          vocalReverb={decks[activeDeck].vocalReverb}
          harmonizer={decks[activeDeck].harmonizer}
          onCommand={(deck, action) => sendCommand(deck as KaraokeDeckKey, action)}
          onKeyShift={(deck, semitones) =>
            postKaraoke({ type: 'control', deck: deck as KaraokeDeckKey, payload: { control: 'key', semitones } })
          }
          onSpeedChange={(deck, direction) =>
            postKaraoke({ type: 'control', deck: deck as KaraokeDeckKey, payload: { control: 'speed', direction } })
          }
          onVocalMute={(deck) =>
            postKaraoke({ type: 'control', deck: deck as KaraokeDeckKey, payload: { control: 'vocalMute' } })
          }
          onMicChange={(deck, value) =>
            postKaraoke({ type: 'control', deck: deck as KaraokeDeckKey, payload: { control: 'mic', value } })
          }
          onVocalDelayChange={(deck, value) =>
            postKaraoke({ type: 'control', deck: deck as KaraokeDeckKey, payload: { control: 'delay', value } })
          }
          onVocalReverbChange={(deck, value) =>
            postKaraoke({ type: 'control', deck: deck as KaraokeDeckKey, payload: { control: 'reverb', value } })
          }
          onHarmonizerChange={(deck, value) =>
            postKaraoke({ type: 'control', deck: deck as KaraokeDeckKey, payload: { control: 'harmonizer', value } })
          }
          onOpenVideoOut={toggleFullscreen}
          onAutoMix={() => sendCommand(activeDeck, 'autoMix')}
          onCuePad={(deck, index) =>
            postKaraoke({ type: 'control', deck: deck as KaraokeDeckKey, payload: { control: 'cuePad', index } })
          }
        />
      </div>
    </div>
  );
}
