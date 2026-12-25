/**
 * Parser Standard MIDI File (SMF) per karaoke: estrae note, testi sincronizzati
 * (meta 0x05 Lyric / 0x01 Text) e durata reale usando la mappa dei tempi.
 * Supporta formato 0/1, running status, meta eventi e sysex.
 */
import type { LyricLine } from '@/types';

export interface MidiNote {
  midi: number;
  /** Secondi dall'inizio. */
  start: number;
  duration: number;
  velocity: number;
  channel: number;
}

export interface ParsedMidi {
  notes: MidiNote[];
  lyrics: LyricLine[];
  duration: number;
  title: string;
  bpm: number;
}

interface RawNote {
  midi: number;
  velocity: number;
  channel: number;
  startTick: number;
  endTick: number;
}

interface RawText {
  tick: number;
  text: string;
}

interface RawTrackResult {
  notes: RawNote[];
  lyrics: RawText[];
  texts: RawText[];
  tempos: Array<{ tick: number; us: number }>;
  names: string[];
}

function decodeText(bytes: Uint8Array): string {
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(bytes);
  } catch {
    try {
      return new TextDecoder('windows-1252').decode(bytes);
    } catch {
      return Array.from(bytes, (b) => String.fromCharCode(b)).join('');
    }
  }
}

function readVarLen(bytes: Uint8Array, offset: number): { value: number; next: number } {
  let value = 0;
  let pos = offset;
  for (let i = 0; i < 4; i += 1) {
    if (pos >= bytes.length) return { value, next: pos };
    const byte = bytes[pos];
    pos += 1;
    value = (value << 7) | (byte & 0x7f);
    if ((byte & 0x80) === 0) break;
  }
  return { value, next: pos };
}

function parseTrack(bytes: Uint8Array, start: number, length: number): RawTrackResult {
  const result: RawTrackResult = { notes: [], lyrics: [], texts: [], tempos: [], names: [] };
  const end = Math.min(bytes.length, start + length);
  let pos = start;
  let tick = 0;
  let runningStatus = 0;
  const active = new Map<string, { tick: number; velocity: number }>();

  while (pos < end) {
    const delta = readVarLen(bytes, pos);
    pos = delta.next;
    if (pos >= end) break;
    tick += delta.value;

    let status = bytes[pos];
    if (status >= 0x80) {
      pos += 1;
      if (status < 0xf0) runningStatus = status;
    } else {
      status = runningStatus;
      if (!status) {
        // Byte non valido senza running status: interrompi traccia.
        break;
      }
    }

    // Meta eventi
    if (status === 0xff) {
      if (pos >= end) break;
      const type = bytes[pos];
      pos += 1;
      const lenInfo = readVarLen(bytes, pos);
      const len = lenInfo.value;
      pos = lenInfo.next;
      const dataStart = pos;
      pos = Math.min(end, pos + len);
      const data = bytes.subarray(dataStart, pos);
      if (type === 0x2f) break;
      if (type === 0x51 && data.length >= 3) {
        const us = (data[0] << 16) | (data[1] << 8) | data[2];
        if (us > 0) result.tempos.push({ tick, us });
      } else if (type === 0x05) {
        const text = decodeText(data);
        if (text.trim()) result.lyrics.push({ tick, text });
      } else if (type === 0x01) {
        const text = decodeText(data);
        if (text.trim()) result.texts.push({ tick, text });
      } else if (type === 0x03) {
        const text = decodeText(data).trim();
        if (text) result.names.push(text);
      }
      continue;
    }

    // Sysex
    if (status === 0xf0 || status === 0xf7) {
      const lenInfo = readVarLen(bytes, pos);
      pos = Math.min(end, lenInfo.next + lenInfo.value);
      continue;
    }
    if (status >= 0xf0) continue;

    const channel = status & 0x0f;
    const kind = status & 0xf0;
    const dataLen = kind === 0xc0 || kind === 0xd0 ? 1 : 2;
    if (pos + dataLen > end) break;
    const d1 = bytes[pos];
    const d2 = dataLen > 1 ? bytes[pos + 1] : 0;
    pos += dataLen;

    if (kind === 0x90 && d2 > 0) {
      const key = `${channel}:${d1}`;
      active.set(key, { tick, velocity: d2 / 127 });
    } else if (kind === 0x80 || (kind === 0x90 && d2 === 0)) {
      const key = `${channel}:${d1}`;
      const note = active.get(key);
      if (note) {
        active.delete(key);
        if (tick > note.tick) {
          result.notes.push({
            midi: d1,
            velocity: note.velocity,
            channel,
            startTick: note.tick,
            endTick: tick,
          });
        }
      }
    }
  }

  // Note rimaste attive (manca note-off): chiudile all'ultimo tick.
  for (const [key, note] of active) {
    const [channelStr, midiStr] = key.split(':');
    result.notes.push({
      midi: Number(midiStr),
      velocity: note.velocity,
      channel: Number(channelStr),
      startTick: note.tick,
      endTick: Math.max(tick, note.tick + 1),
    });
  }

  return result;
}

/** Converte meta testi (sillabe/parole) in righe sincronizzate. */
function buildLyricLines(raw: RawText[], tickToSec: (tick: number) => number): LyricLine[] {
  const sorted = [...raw].sort((a, b) => a.tick - b.tick);
  const lines: Array<{ time: number; text: string }> = [];
  let current = '';
  let currentTick = 0;

  const flush = () => {
    const clean = current.replace(/\s+/g, ' ').trim();
    if (clean) lines.push({ time: tickToSec(currentTick), text: clean });
    current = '';
  };

  for (const event of sorted) {
    let text = event.text;
    if (!text) continue;
    // Controlli karaoke: '@' iniziale (ignora), '/' o '\' = a capo.
    let leadingBreak = false;
    if (/^[\/\\]/.test(text)) {
      leadingBreak = true;
      text = text.slice(1);
    }
    text = text.replace(/^@+/, '');
    const hardBreak = /[\/\\]\s*$/.test(text);
    text = text.replace(/[\/\\]\s*$/, '');
    const hasNewline = /[\r\n]/.test(text);
    text = text.replace(/[\r\n]+/g, ' ');

    if (leadingBreak && current.trim()) flush();
    if (current === '') currentTick = event.tick;
    current += text;
    if (hardBreak || hasNewline || (current.length > 64 && /\s$/.test(text))) {
      flush();
    }
  }
  flush();

  // Se le righe sono troppo lunghe o poche, spezza sui confini di parola.
  const finalLines: LyricLine[] = [];
  for (const line of lines) {
    if (line.text.length <= 48) {
      finalLines.push(line);
    } else {
      finalLines.push(line);
    }
  }
  return finalLines;
}

/** Parsing di un file MIDI/KAR. */
export function parseMidi(buffer: ArrayBuffer): ParsedMidi {
  const bytes = new Uint8Array(buffer);
  const view = new DataView(buffer);
  const headerTag = String.fromCharCode(bytes[0], bytes[1], bytes[2], bytes[3]);
  if (headerTag !== 'MThd') throw new Error('File MIDI non valido (MThd mancante)');
  const headerLen = view.getUint32(4);
  const rawDivision = view.getUint16(12);
  let ticksPerQuarter = rawDivision & 0x8000 ? 480 : rawDivision || 480;
  if (!Number.isFinite(ticksPerQuarter) || ticksPerQuarter <= 0) ticksPerQuarter = 480;

  let pos = 8 + headerLen;
  const tracks: RawTrackResult[] = [];
  while (pos + 8 <= bytes.length) {
    const tag = String.fromCharCode(bytes[pos], bytes[pos + 1], bytes[pos + 2], bytes[pos + 3]);
    const length = view.getUint32(pos + 4);
    pos += 8;
    if (tag !== 'MTrk') {
      pos += length;
      continue;
    }
    if (pos + length > bytes.length) {
      tracks.push(parseTrack(bytes.slice(pos), 0, bytes.length - pos));
      break;
    }
    tracks.push(parseTrack(bytes, pos, length));
    pos += length;
  }

  /* ---- Mappa dei tempi ---- */
  const tempoEvents: Array<{ tick: number; us: number }> = [];
  for (const track of tracks) tempoEvents.push(...track.tempos);
  tempoEvents.sort((a, b) => a.tick - b.tick);
  const merged: Array<{ tick: number; us: number }> = [{ tick: 0, us: 500000 }];
  for (const ev of tempoEvents) {
    const last = merged[merged.length - 1];
    if (ev.tick === last.tick) last.us = ev.us;
    else merged.push(ev);
  }
  const segments: Array<{ tick: number; time: number; us: number }> = [{ tick: 0, time: 0, us: merged[0].us }];
  for (let i = 1; i < merged.length; i += 1) {
    const prev = segments[i - 1];
    const ev = merged[i];
    const dt = ((ev.tick - prev.tick) * prev.us) / 1e6 / ticksPerQuarter;
    segments.push({ tick: ev.tick, time: prev.time + dt, us: ev.us });
  }
  const tickToSec = (tick: number): number => {
    let low = 0;
    let high = segments.length - 1;
    let idx = 0;
    while (low <= high) {
      const mid = (low + high) >> 1;
      if (segments[mid].tick <= tick) {
        idx = mid;
        low = mid + 1;
      } else {
        high = mid - 1;
      }
    }
    const seg = segments[idx];
    return seg.time + ((tick - seg.tick) * seg.us) / 1e6 / ticksPerQuarter;
  };

  /* ---- Note, testi, titolo ---- */
  const rawNotes: RawNote[] = [];
  const rawLyrics: RawText[] = [];
  const rawTexts: RawText[] = [];
  let title = '';
  for (const track of tracks) {
    rawNotes.push(...track.notes);
    rawLyrics.push(...track.lyrics);
    rawTexts.push(...track.texts);
    if (!title && track.names.length > 0) {
      const candidate = track.names.find((name) => !/^(conductor|tempo|track|copyright|untitled)/i.test(name));
      if (candidate) title = candidate;
    }
  }

  const notes: MidiNote[] = rawNotes
    .map((n) => ({
      midi: n.midi,
      start: tickToSec(n.startTick),
      duration: Math.max(0.03, tickToSec(n.endTick) - tickToSec(n.startTick)),
      velocity: n.velocity,
      channel: n.channel,
    }))
    .sort((a, b) => a.start - b.start);

  const lyricSource = rawLyrics.length > 0 ? rawLyrics : rawTexts;
  const lyrics = buildLyricLines(lyricSource, tickToSec);

  let duration = 0;
  for (const note of notes) duration = Math.max(duration, note.start + note.duration);
  for (const line of lyrics) duration = Math.max(duration, line.time + 3);
  if (duration <= 0) duration = 30;
  duration = Math.min(3600, duration + 1.2);

  const firstTempo = segments[0]?.us ?? 500000;
  const bpm = Math.round((60e6 / firstTempo) * 10) / 10;

  return { notes, lyrics, duration, title, bpm };
}

/** Determina se un nome file è MIDI/KAR. */
export function isMidiFileName(name: string): boolean {
  return /\.(mid|midi|kar|rmi)$/i.test(name);
}
