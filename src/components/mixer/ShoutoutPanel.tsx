/**
 * SHOUTOUT — voce DJ sopra la musica:
 *  - SHOUT    : voce sintetica Web Speech (SpeechSynthesis) con ducking automatico
 *  - SING     : frase cantata sintetizzata via Web Audio (formanti + vibrato)
 *  - TALKOVER : microfono live instradato nel master con ducking
 * Durante qualsiasi intervento il motore abbassa automaticamente la musica
 * (engine.setDuck) e la riporta a livello pieno a fine intervento.
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import { useConsole } from '@/context/ConsoleContext';
import type { ShoutMode } from '@/types';

type ActiveMode = ShoutMode | null;

export function ShoutoutPanel() {
  const { engine, duckMusic } = useConsole();
  const [mode, setMode] = useState<ActiveMode>(null);
  const [text, setText] = useState('Alza le mani, questa e la nostra notte!');
  const [status, setStatus] = useState('Pronto: scrivi un messaggio e lancia SHOUT, SING o TALKOVER.');

  const modeRef = useRef<ActiveMode>(null);
  const timersRef = useRef<number[]>([]);
  const singNodesRef = useRef<{ oscs: OscillatorNode[]; nodes: AudioNode[] }>({ oscs: [], nodes: [] });
  const micRef = useRef<{ stream: MediaStream; source: MediaStreamAudioSourceNode; gain: GainNode } | null>(null);
  const watchdogRef = useRef<number | null>(null);

  const setActive = useCallback(
    (next: ActiveMode) => {
      modeRef.current = next;
      setMode(next);
    },
    [],
  );

  const clearTimers = useCallback(() => {
    timersRef.current.forEach((id) => window.clearTimeout(id));
    timersRef.current = [];
    if (watchdogRef.current !== null) {
      window.clearTimeout(watchdogRef.current);
      watchdogRef.current = null;
    }
  }, []);

  const stopSingNodes = useCallback(() => {
    const ctx = engine.getContext();
    singNodesRef.current.oscs.forEach((osc) => {
      try {
        osc.stop(ctx.currentTime);
      } catch {
        // gia fermo
      }
      try {
        osc.disconnect();
      } catch {
        // ignorato
      }
    });
    singNodesRef.current.nodes.forEach((node) => {
      try {
        node.disconnect();
      } catch {
        // ignorato
      }
    });
    singNodesRef.current = { oscs: [], nodes: [] };
  }, [engine]);

  const stopMic = useCallback(() => {
    const mic = micRef.current;
    if (!mic) return;
    micRef.current = null;
    try {
      mic.source.disconnect();
      mic.gain.disconnect();
    } catch {
      // ignorato
    }
    mic.stream.getTracks().forEach((track) => track.stop());
  }, []);

  /** Ferma qualsiasi intervento attivo e ripristina la musica. */
  const stopAll = useCallback(
    (nextStatus?: string) => {
      clearTimers();
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        try {
          window.speechSynthesis.cancel();
        } catch {
          // ignorato
        }
      }
      stopSingNodes();
      stopMic();
      duckMusic(false);
      setActive(null);
      if (nextStatus) setStatus(nextStatus);
    },
    [clearTimers, duckMusic, setActive, stopMic, stopSingNodes],
  );

  useEffect(() => {
    return () => {
      clearTimers();
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        try {
          window.speechSynthesis.cancel();
        } catch {
          // ignorato
        }
      }
      stopSingNodes();
      stopMic();
      duckMusic(false);
    };
  }, [clearTimers, duckMusic, stopMic, stopSingNodes]);

  /* ------------------------------------------------------------------ */
  /* SHOUT — voce sintetica (SpeechSynthesis)                            */
  /* ------------------------------------------------------------------ */
  const startShout = useCallback(
    (message: string) => {
      const clean = message.trim() || 'Make some noise!';
      const speech = typeof window !== 'undefined' ? window.speechSynthesis : undefined;
      duckMusic(true);
      setActive('shout');
      setStatus('SHOUT ON AIR · musica in ducking');

      if (!speech || typeof SpeechSynthesisUtterance === 'undefined') {
        // Fallback: frase ritmata via sintetizzatore (nessuna voce disponibile)
        setStatus('SpeechSynthesis non disponibile: uso voce sintetica.');
        playSynthVoice(engine, clean);
        watchdogRef.current = window.setTimeout(() => stopAll('SHOUT terminato.'), 3200);
        return;
      }

      try {
        speech.cancel();
        const utterance = new SpeechSynthesisUtterance(clean);
        utterance.lang = navigator.language || 'it-IT';
        utterance.rate = 1.05;
        utterance.pitch = 0.85;
        utterance.volume = 1;
        let finished = false;
        const finish = () => {
          if (finished) return;
          finished = true;
          if (modeRef.current === 'shout') stopAll('SHOUT terminato.');
        };
        utterance.onend = finish;
        utterance.onerror = finish;
        // Watchdog: se il motore TTS non risponde, non lasciare la musica in ducking.
        const watchdogMs = Math.min(25000, Math.max(4000, clean.length * 110 + 3000));
        watchdogRef.current = window.setTimeout(finish, watchdogMs);
        speech.speak(utterance);
      } catch {
        playSynthVoice(engine, clean);
        watchdogRef.current = window.setTimeout(() => stopAll('SHOUT terminato.'), 3200);
      }
    },
    [duckMusic, engine, setActive, stopAll],
  );

  /* ------------------------------------------------------------------ */
  /* SING — frase cantata sintetizzata (Web Audio)                       */
  /* ------------------------------------------------------------------ */
  const startSing = useCallback(
    (message: string) => {
      const clean = message.trim() || 'Oh yeah, SpatialDJ!';
      const ctx = engine.getContext();
      void engine.unlock();
      stopSingNodes();
      duckMusic(true);
      setActive('sing');

      // Syllabi ricavati dalle vocali del testo.
      const vowels = (clean.toLowerCase().match(/[aeiou]/g) ?? ['a', 'o', 'e', 'i']).slice(0, 16);
      const formants: Array<[string, [number, number, number]]> = [
        ['a', [800, 1200, 2600]],
        ['e', [500, 1800, 2500]],
        ['i', [320, 2300, 3000]],
        ['o', [520, 900, 2500]],
        ['u', [360, 820, 2400]],
      ];
      const formantOf = (v: string): [number, number, number] => formants.find(([key]) => key === v)?.[1] ?? [600, 1100, 2500];
      const melody = [0, 4, 7, 12, 7, 4, 0, -3, 0, 7, 12, 16, 12, 7, 4, 0];
      const now = ctx.currentTime + 0.06;
      const noteDur = 0.24;
      const total = Math.max(0.6, vowels.length * noteDur);
      const nodes: AudioNode[] = [];
      const oscs: OscillatorNode[] = [];
      const master = ctx.createGain();
      master.gain.value = 0.42;
      master.connect(engine.getMasterInput());
      nodes.push(master);

      vowels.forEach((vowel, index) => {
        const when = now + index * noteDur;
        const midi = 57 + melody[index % melody.length];
        const freq = 440 * Math.pow(2, (midi - 69) / 12);
        const osc = ctx.createOscillator();
        osc.type = index % 2 === 0 ? 'sawtooth' : 'triangle';
        osc.frequency.setValueAtTime(freq, when);
        const [f1, f2, f3] = formantOf(vowel);
        const env = ctx.createGain();
        env.gain.setValueAtTime(0.0001, when);
        env.gain.exponentialRampToValueAtTime(0.5, when + 0.03);
        env.gain.setValueAtTime(0.42, when + noteDur * 0.65);
        env.gain.exponentialRampToValueAtTime(0.0001, when + noteDur * 1.05);
        env.connect(master);
        nodes.push(env);
        [f1, f2, f3].forEach((formant, fi) => {
          const bp = ctx.createBiquadFilter();
          bp.type = 'bandpass';
          bp.frequency.setValueAtTime(formant, when);
          bp.Q.value = fi === 0 ? 6.5 : 8;
          const g = ctx.createGain();
          g.gain.value = fi === 0 ? 1 : fi === 1 ? 0.55 : 0.22;
          osc.connect(bp);
          bp.connect(g);
          g.connect(env);
          nodes.push(bp, g);
        });
        // Vibrato espressivo
        const lfo = ctx.createOscillator();
        lfo.type = 'sine';
        lfo.frequency.setValueAtTime(5.6, when);
        const lfoGain = ctx.createGain();
        lfoGain.gain.setValueAtTime(14, when);
        lfo.connect(lfoGain);
        lfoGain.connect(osc.detune);
        lfo.start(when);
        lfo.stop(when + noteDur * 1.1 + 0.05);
        osc.start(when);
        osc.stop(when + noteDur * 1.1 + 0.05);
        oscs.push(osc, lfo);
        nodes.push(lfoGain);
      });

      singNodesRef.current = { oscs, nodes };
      setStatus('SING ON AIR · frase cantata in corso');
      watchdogRef.current = window.setTimeout(() => {
        if (modeRef.current === 'sing') stopAll('SING terminato.');
      }, (total + 0.8) * 1000);
    },
    [duckMusic, engine, setActive, stopAll, stopSingNodes],
  );

  /* ------------------------------------------------------------------ */
  /* TALKOVER — microfono live con ducking                               */
  /* ------------------------------------------------------------------ */
  const startTalkover = useCallback(
    async (message: string) => {
      duckMusic(true);
      setActive('talkover');
      setStatus('TALKOVER · richiesta microfono…');
      try {
        if (!navigator.mediaDevices?.getUserMedia) throw new Error('microfono non disponibile');
        const stream = await navigator.mediaDevices.getUserMedia({
          audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
        });
        if (modeRef.current !== 'talkover') {
          // Nel frattempo l'utente ha fermato il talkover.
          stream.getTracks().forEach((track) => track.stop());
          return;
        }
        const ctx = await engine.unlock();
        const source = ctx.createMediaStreamSource(stream);
        const gain = ctx.createGain();
        gain.gain.value = 1.15;
        const presence = ctx.createBiquadFilter();
        presence.type = 'highpass';
        presence.frequency.value = 110;
        source.connect(presence);
        presence.connect(gain);
        gain.connect(engine.getMasterInput());
        micRef.current = { stream, source, gain };
        setStatus('TALKOVER ON AIR · microfono live, musica in ducking');
      } catch {
        if (modeRef.current !== 'talkover') return;
        // Fallback: voce sintetica per il messaggio scritto.
        setStatus('Microfono non disponibile: talkover con voce sintetica.');
        startShout(message);
      }
    },
    [duckMusic, engine, setActive, startShout],
  );

  /* ------------------------------------------------------------------ */
  /* Azioni UI                                                           */
  /* ------------------------------------------------------------------ */
  const trigger = (next: ShoutMode) => {
    // Rilascia sempre l'intervento precedente prima di iniziare il nuovo.
    if (modeRef.current) stopAll();
    if (next === 'shout') startShout(text);
    else if (next === 'sing') startSing(text);
    else void startTalkover(text);
  };

  const activeColor = mode === 'sing' ? 'var(--deck-b)' : mode === 'talkover' ? 'rgb(var(--neon-amber))' : 'var(--deck-a)';
  const buttons: Array<{ id: ShoutMode; label: string; sub: string }> = [
    { id: 'shout', label: 'SHOUT', sub: 'voce' },
    { id: 'sing', label: 'SING', sub: 'canta' },
    { id: 'talkover', label: 'TALKOVER', sub: 'mic' },
  ];

  return (
    <div className="panel-inset flex flex-col gap-1.5 p-2">
      <div className="flex items-center justify-between">
        <span className="label-micro flex items-center gap-1.5">
          <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round">
            <path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3z" />
            <path d="M19 10v2a7 7 0 0 1-14 0v-2M12 19v3" />
          </svg>
          SHOUTOUT
        </span>
        <span
          className={`rounded border px-1.5 py-[1px] text-[8px] font-extrabold tracking-widest transition ${
            mode ? 'fluo-pulse' : ''
          }`}
          style={
            mode
              ? {
                  color: activeColor,
                  borderColor: activeColor,
                  background: `color-mix(in srgb, ${activeColor} 16%, transparent)`,
                  boxShadow: `0 0 12px -4px ${activeColor}`,
                }
              : { color: 'rgba(255,255,255,0.32)', borderColor: 'rgba(255,255,255,0.1)' }
          }
          title="Ducking automatico della musica durante la voce"
        >
          {mode ? 'DUCK −76%' : 'DUCK AUTO'}
        </span>
      </div>

      <div className="grid grid-cols-3 gap-1">
        {buttons.map((button) => {
          const active = mode === button.id;
          const color = button.id === 'sing' ? 'var(--deck-b)' : button.id === 'talkover' ? 'rgb(var(--neon-amber))' : 'var(--deck-a)';
          return (
            <button
              key={button.id}
              type="button"
              onClick={() => trigger(button.id)}
              title={`${button.label} — ${button.sub}`}
              className="flex flex-col items-center rounded-md border py-1 leading-none transition"
              style={
                active
                  ? {
                      background: color,
                      borderColor: color,
                      color: 'var(--on-accent)',
                      boxShadow: `0 0 14px -3px ${color}`,
                    }
                  : {
                      background: `color-mix(in srgb, ${color} 7%, transparent)`,
                      borderColor: `color-mix(in srgb, ${color} 28%, transparent)`,
                      color,
                    }
              }
            >
              <span className="text-[10px] font-extrabold tracking-widest">{button.label}</span>
              <span className="mt-0.5 text-[8px] opacity-60">{button.sub}</span>
            </button>
          );
        })}
      </div>

      <div className="flex items-center gap-1">
        <input
          type="text"
          value={text}
          onChange={(event) => setText(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === 'Enter') {
              if (modeRef.current) stopAll('Intervento terminato.');
              else startShout(text);
            }
          }}
          placeholder="Scrivi il messaggio da urlare in pista…"
          className="min-w-0 flex-1 rounded-md border border-white/10 bg-black/35 px-2 py-1 text-[10px] text-white placeholder:text-white/30 focus:border-decka/60 focus:outline-none"
        />
        {mode ? (
          <button
            type="button"
            onClick={() => stopAll('Intervento fermato.')}
            className="shrink-0 rounded-md border px-2 py-1 text-[9px] font-extrabold tracking-wider transition hover:brightness-110"
            style={{
              background: 'rgb(var(--neon-red))',
              borderColor: 'rgb(var(--neon-red))',
              color: '#fff',
              boxShadow: '0 0 12px -3px rgb(var(--neon-red))',
            }}
          >
            STOP
          </button>
        ) : (
          <button
            type="button"
            onClick={() => trigger('shout')}
            className="shrink-0 rounded-md bg-decka px-2 py-1 text-[9px] font-extrabold tracking-wider on-accent transition hover:brightness-110"
          >
            ON AIR
          </button>
        )}
      </div>

      <p className="truncate text-[8.5px] leading-tight text-white/40" title={status}>
        {status}
      </p>
    </div>
  );
}

/** Fallback senza SpeechSynthesis: frase ritmata con formanti sintetici. */
function playSynthVoice(engine: ReturnType<typeof useConsole>['engine'], message: string): void {
  const ctx = engine.getContext();
  void engine.unlock();
  const now = ctx.currentTime + 0.05;
  const syllables = Math.min(10, Math.max(3, message.trim().split(/\s+/).length + 1));
  const master = ctx.createGain();
  master.gain.value = 0.4;
  master.connect(engine.getMasterInput());
  for (let i = 0; i < syllables; i += 1) {
    const when = now + i * 0.22;
    const osc = ctx.createOscillator();
    osc.type = 'sawtooth';
    const base = 150 + (i % 4) * 28;
    osc.frequency.setValueAtTime(base, when);
    osc.frequency.linearRampToValueAtTime(base * (i % 2 === 0 ? 1.12 : 0.9), when + 0.18);
    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, when);
    env.gain.exponentialRampToValueAtTime(0.5, when + 0.02);
    env.gain.exponentialRampToValueAtTime(0.0001, when + 0.2);
    env.connect(master);
    [650, 1100, 2500].forEach((f, idx) => {
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = f * (1 + (i % 3) * 0.06);
      bp.Q.value = 6;
      const g = ctx.createGain();
      g.gain.value = idx === 0 ? 1 : idx === 1 ? 0.5 : 0.25;
      osc.connect(bp);
      bp.connect(g);
      g.connect(env);
    });
    osc.start(when);
    osc.stop(when + 0.24);
  }
  window.setTimeout(() => {
    try {
      master.disconnect();
    } catch {
      // ignorato
    }
  }, syllables * 220 + 700);
}
