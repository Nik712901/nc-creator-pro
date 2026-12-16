/**
 * Parser e renderer per la Suite Karaoke Pro:
 * - LRC / SRT / TXT (testi sincronizzati e non)
 * - MIDI standard / .kar (note + testi sincronizzati)
 * - CD+G (MP3+G) con renderer 300x216 e tavolozza 16 colori
 */

export interface LyricLine {
  time: number;
  text: string;
}

export interface ParsedLyrics {
  lines: LyricLine[];
  title?: string;
  artist?: string;
  offsetSec: number;
}

export function parseLrc(raw: string): ParsedLyrics {
  const lines: LyricLine[] = [];
  let title: string | undefined;
  let artist: string | undefined;
  let offsetSec = 0;
  raw.split(/\r?\n/).forEach((line) => {
    const meta = line.match(/^\s*\[(ti|ar|offset):([^\]]*)\]/i);
    if (meta) {
      if (meta[1].toLowerCase() === 'ti') title = meta[2].trim();
      if (meta[1].toLowerCase() === 'ar') artist = meta[2].trim();
      if (meta[1].toLowerCase() === 'offset') offsetSec = (Number(meta[2]) || 0) / 1000;
    }
    const stamps = Array.from(line.matchAll(/\[(\d{1,3}):(\d{1,2})(?:[.:](\d{1,3}))?\]/g));
    if (stamps.length === 0) return;
    const text = line.replace(/\[[^\]]*\]/g, '').trim();
    stamps.forEach((stamp) => {
      const min = Number(stamp[1]);
      const sec = Number(stamp[2]);
      let frac = 0;
      if (stamp[3]) {
        frac = stamp[3].length === 3 ? Number(stamp[3]) / 1000 : Number(stamp[3]) / 100;
      }
      lines.push({ time: min * 60 + sec + frac + offsetSec, text });
    });
  });
  lines.sort((a, b) => a.time - b.time);
  return { lines, title, artist, offsetSec };
}

function parseSrtTime(value: string): number {
  const m = value.trim().match(/(\d{1,2}):(\d{2}):(\d{2})[,.](\d{1,3})/);
  if (!m) return 0;
  return Number(m[1]) * 3600 + Number(m[2]) * 60 + Number(m[3]) + Number(m[4].padEnd(3, '0')) / 1000;
}

export function parseSrt(raw: string): ParsedLyrics {
  const lines: LyricLine[] = [];
  const blocks = raw.replace(/\r/g, '').split(/\n\n+/);
  blocks.forEach((block) => {
    const rows = block.split('\n').filter((row) => row.trim().length > 0);
    const timeRowIndex = rows.findIndex((row) => row.includes('-->'));
    if (timeRowIndex < 0) return;
    const [startRaw] = rows[timeRowIndex].split('-->');
    const text = rows
      .slice(timeRowIndex + 1)
      .join(' ')
      .replace(/<[^>]+>/g, '')
      .trim();
    if (!text) return;
    lines.push({ time: parseSrtTime(startRaw), text });
  });
  lines.sort((a, b) => a.time - b.time);
  return { lines, offsetSec: 0 };
}

export function parseTxt(raw: string): ParsedLyrics {
  const rows = raw
    .replace(/\r/g, '')
    .split('\n')
    .map((row) => row.trim())
    .filter(Boolean);
  return {
    lines: rows.map((text, index) => ({ time: index * 4, text })),
    offsetSec: 0,
  };
}

export function parseLyricsFile(name: string, content: string): ParsedLyrics {
  const lower = name.toLowerCase();
  if (lower.endsWith('.lrc')) return parseLrc(content);
  if (lower.endsWith('.srt')) return parseSrt(content);
  return parseTxt(content);
}

/* -------------------------------------------------------------------------- */
/*                                  MIDI / KAR                                */
/* -------------------------------------------------------------------------- */

export interface MidiNote {
  midi: number;
  start: number;
  dur: number;
  velocity: number;
  channel: number;
}

export interface MidiSong {
  title: string;
  notes: MidiNote[];
  lyrics: LyricLine[];
  duration: number;
  ticksPerQuarter: number;
  bpm: number;
}

interface RawEvent {
  tick: number;
  order: number;
  kind: 'tempo' | 'lyric' | 'text' | 'noteOn' | 'noteOff' | 'name';
  value?: number;
  text?: string;
  channel?: number;
  note?: number;
  velocity?: number;
}

function readU32(data: Uint8Array, pos: number): number {
  return ((data[pos] << 24) | (data[pos + 1] << 16) | (data[pos + 2] << 8) | data[pos + 3]) >>> 0;
}
function readU16(data: Uint8Array, pos: number): number {
  return (data[pos] << 8) | data[pos + 1];
}
function readVLQ(data: Uint8Array, start: number): [number, number] {
  let value = 0;
  let pos = start;
  for (let i = 0; i < 4; i += 1) {
    const byte = data[pos];
    pos += 1;
    value = (value << 7) | (byte & 0x7f);
    if ((byte & 0x80) === 0) break;
  }
  return [value, pos];
}
function decodeText(data: Uint8Array, start: number, length: number): string {
  try {
    let text = '';
    for (let i = 0; i < length; i += 1) text += String.fromCharCode(data[start + i]);
    // Prova decodifica UTF-8 (i file .kar moderni spesso sono UTF-8)
    try {
      const decoded = new TextDecoder('utf-8', { fatal: false }).decode(data.subarray(start, start + length));
      if (!decoded.includes('\uFFFD')) text = decoded;
    } catch {
      // usa latin-1
    }
    return text.replace(/\0/g, '').trim();
  } catch {
    return '';
  }
}

export function parseMidi(data: Uint8Array): MidiSong {
  if (data.length < 14 || String.fromCharCode(data[0], data[1], data[2], data[3]) !== 'MThd') {
    throw new Error('File MIDI non valido (header MThd mancante).');
  }
  const headerLen = readU32(data, 4);
  const format = readU16(data, 8);
  const trackCount = readU16(data, 10);
  const division = readU16(data, 12);
  const ticksPerQuarter = division & 0x8000 ? 480 : Math.max(1, division);
  void format;

  let pos = 8 + headerLen;
  const events: RawEvent[] = [];
  let order = 0;
  let endTick = 0;

  for (let track = 0; track < trackCount && pos + 8 <= data.length; track += 1) {
    if (String.fromCharCode(data[pos], data[pos + 1], data[pos + 2], data[pos + 3]) !== 'MTrk') {
      // Salta eventuali chunk sconosciuti
      const unknownLen = readU32(data, pos + 4);
      pos += 8 + unknownLen;
      track -= 1;
      continue;
    }
    const trackEnd = Math.min(data.length, pos + 8 + readU32(data, pos + 4));
    let cursor = pos + 8;
    let tick = 0;
    let running = 0;
    while (cursor < trackEnd) {
      const [delta, nextCursor] = readVLQ(data, cursor);
      cursor = nextCursor;
      if (cursor >= trackEnd) break;
      tick += delta;
      let status = data[cursor];
      if (status < 0x80) {
        status = running;
      } else {
        cursor += 1;
      }
      if (status === 0xff) {
        const metaType = data[cursor];
        cursor += 1;
        const [length, afterLen] = readVLQ(data, cursor);
        cursor = afterLen;
        const metaData = data.subarray(cursor, cursor + length);
        cursor += length;
        if (metaType === 0x51 && length >= 3) {
          const us = (metaData[0] << 16) | (metaData[1] << 8) | metaData[2];
          events.push({ tick, order: order++, kind: 'tempo', value: us });
        } else if (metaType === 0x05) {
          const text = decodeText(data, cursor - length, length);
          if (text) events.push({ tick, order: order++, kind: 'lyric', text });
        } else if (metaType === 0x01) {
          const text = decodeText(data, cursor - length, length);
          if (text) events.push({ tick, order: order++, kind: 'text', text });
        } else if (metaType === 0x03) {
          const text = decodeText(data, cursor - length, length);
          if (text) events.push({ tick, order: order++, kind: 'name', text });
        } else if (metaType === 0x2f) {
          endTick = Math.max(endTick, tick);
          break;
        }
        running = 0;
      } else if (status === 0xf0 || status === 0xf7) {
        const [length, afterLen] = readVLQ(data, cursor);
        cursor = afterLen + length;
        running = 0;
      } else if (status >= 0x80) {
        running = status;
        const base = status & 0xf0;
        const channel = status & 0x0f;
        if (base === 0xc0 || base === 0xd0) {
          cursor += 1;
        } else {
          const d1 = data[cursor];
          const d2 = data[cursor + 1];
          cursor += 2;
          if (base === 0x90 && d2 > 0) {
            events.push({ tick, order: order++, kind: 'noteOn', channel, note: d1, velocity: d2 });
          } else if (base === 0x80 || (base === 0x90 && d2 === 0)) {
            events.push({ tick, order: order++, kind: 'noteOff', channel, note: d1, velocity: 0 });
          }
        }
      } else {
        cursor += 1;
      }
      endTick = Math.max(endTick, tick);
    }
    pos = trackEnd;
  }

  events.sort((a, b) => a.tick - b.tick || a.order - b.order);

  const tempos = events.filter((e) => e.kind === 'tempo' && (e.value ?? 0) > 0);
  if (tempos.length === 0 || tempos[0].tick > 0) {
    tempos.unshift({ tick: 0, order: -1, kind: 'tempo', value: 500000 });
  }
  const tempoSegments: Array<{ tick: number; sec: number; us: number }> = [];
  let accSec = 0;
  let lastTick = 0;
  let lastUs = 500000;
  tempos.forEach((tempo) => {
    accSec += ((tempo.tick - lastTick) / ticksPerQuarter) * (lastUs / 1e6);
    lastTick = tempo.tick;
    lastUs = tempo.value ?? 500000;
    tempoSegments.push({ tick: tempo.tick, sec: accSec, us: lastUs });
  });
  const tickToSec = (tick: number): number => {
    let seg = tempoSegments[0];
    for (let i = 0; i < tempoSegments.length; i += 1) {
      if (tempoSegments[i].tick <= tick) seg = tempoSegments[i];
      else break;
    }
    return seg.sec + ((tick - seg.tick) / ticksPerQuarter) * (seg.us / 1e6);
  };

  // Note on/off pairing
  const active = new Map<string, Array<{ tick: number; velocity: number }>>();
  const notes: MidiNote[] = [];
  events.forEach((event) => {
    if (event.kind === 'noteOn') {
      const key = `${event.channel ?? 0}:${event.note ?? 0}`;
      const list = active.get(key) ?? [];
      list.push({ tick: event.tick, velocity: event.velocity ?? 90 });
      active.set(key, list);
    } else if (event.kind === 'noteOff') {
      const key = `${event.channel ?? 0}:${event.note ?? 0}`;
      const list = active.get(key);
      if (list && list.length > 0) {
        const start = list.shift()!;
        const durTicks = Math.max(1, event.tick - start.tick);
        notes.push({
          midi: event.note ?? 60,
          start: tickToSec(start.tick),
          dur: Math.max(0.03, tickToSec(start.tick + durTicks) - tickToSec(start.tick)),
          velocity: start.velocity,
          channel: event.channel ?? 0,
        });
      }
    }
  });
  active.forEach((list, key) => {
    const note = Number(key.split(':')[1]);
    list.forEach((start) => {
      const durTicks = Math.max(1, endTick - start.tick);
      notes.push({
        midi: note,
        start: tickToSec(start.tick),
        dur: Math.max(0.05, tickToSec(start.tick + durTicks) - tickToSec(start.tick)),
        velocity: start.velocity,
        channel: 0,
      });
    });
  });
  notes.sort((a, b) => a.start - b.start);

  let lyricEvents = events.filter((e) => e.kind === 'lyric');
  if (lyricEvents.length === 0) lyricEvents = events.filter((e) => e.kind === 'text');
  const lyrics: LyricLine[] = [];
  lyricEvents.forEach((event) => {
    let text = (event.text ?? '').replace(/\r/g, '');
    if (text.includes('@')) text = text.replace(/^@[A-Za-z]/, '');
    text = text.replace(/\\/g, ' ').trim();
    if (!text || text === '/') return;
    const time = tickToSec(event.tick);
    // Frasi che iniziano con "/" o nuova riga: accumula nella riga precedente se ravvicinata
    const prev = lyrics[lyrics.length - 1];
    if (prev && time - prev.time < 0.01) {
      prev.text = `${prev.text} ${text}`.trim();
    } else if (text.startsWith('/') && prev && time - prev.time < 1.2) {
      prev.text = `${prev.text} / ${text.slice(1).trim()}`.trim();
    } else {
      lyrics.push({ time, text });
    }
  });

  const nameEvent = events.find((e) => e.kind === 'name' && (e.text ?? '').length > 0);
  const title = nameEvent?.text ?? '';
  const firstTempo = tempos[0]?.value ?? 500000;
  const bpm = Math.round(60000000 / firstTempo);
  const lastNoteEnd = notes.reduce((max, note) => Math.max(max, note.start + note.dur), 0);
  const lastLyric = lyrics.reduce((max, line) => Math.max(max, line.time), 0);
  return {
    title,
    notes,
    lyrics,
    duration: Math.max(lastNoteEnd, lastLyric + 4, tickToSec(endTick), 1),
    ticksPerQuarter,
    bpm,
  };
}

/* -------------------------------------------------------------------------- */
/*                                   CD+G                                    */
/* -------------------------------------------------------------------------- */

interface CdgState {
  pixels: Uint8Array; // 300*216 indici colore 0..15
  palette: Array<[number, number, number]>;
  borderColor: number;
  transparent: number;
  hOffset: number;
  vOffset: number;
}

export class CdgRenderer {
  private state: CdgState;
  private packets: Uint8Array;
  private applied = 0;

  constructor(packets: Uint8Array) {
    this.packets = packets;
    const palette: Array<[number, number, number]> = Array.from({ length: 16 }, () => [0, 0, 0] as [number, number, number]);
    palette[0] = [0, 0, 0];
    palette[1] = [255, 255, 255];
    this.state = {
      pixels: new Uint8Array(300 * 216),
      palette,
      borderColor: 0,
      transparent: 0,
      hOffset: 0,
      vOffset: 0,
    };
  }

  reset(): void {
    this.applied = 0;
    this.state.pixels.fill(0);
    this.state.borderColor = 0;
    this.state.transparent = 0;
    this.state.hOffset = 0;
    this.state.vOffset = 0;
  }

  private applyPacket(offset: number): void {
    const p = this.packets;
    const command = p[offset] & 0x3f;
    if (command !== 9) return; // solo pacchetti CD+G
    const instruction = p[offset + 1] & 0x3f;
    const d = offset + 4;
    const s = this.state;
    const setPixel = (x: number, y: number, color: number) => {
      if (x < 0 || x >= 300 || y < 0 || y >= 216) return;
      s.pixels[y * 300 + x] = color & 0x0f;
    };
    switch (instruction) {
      case 1: {
        // Memory Preset
        const color = p[d] & 0x0f;
        s.pixels.fill(color);
        break;
      }
      case 2: {
        // Border Preset
        s.borderColor = p[d] & 0x0f;
        break;
      }
      case 6:
      case 38: {
        // Tile Block Normal / XOR (12 righe x 6 pixel)
        const color0 = p[d] & 0x0f;
        const color1 = p[d + 1] & 0x0f;
        const row = p[d + 2] & 0x1f;
        const col = p[d + 3] & 0x3f;
        const xor = instruction === 38;
        const baseX = col * 6;
        const baseY = row * 12;
        for (let line = 0; line < 12; line += 1) {
          const bits = p[d + 4 + line] & 0x3f;
          for (let px = 0; px < 6; px += 1) {
            const set = (bits & (1 << (5 - px))) !== 0;
            const color = set ? color1 : color0;
            const x = baseX + px;
            const y = baseY + line;
            if (x < 0 || x >= 300 || y < 0 || y >= 216) continue;
            if (xor) s.pixels[y * 300 + x] ^= color;
            else s.pixels[y * 300 + x] = color;
          }
        }
        break;
      }
      case 20:
      case 24: {
        // Scroll Preset / Copy
        const fillColor = p[d] & 0x0f;
        const hScroll = p[d + 1] & 0x3f;
        const vScroll = p[d + 2] & 0x3f;
        const hCmd = (hScroll & 0x30) >> 4;
        const vCmd = (vScroll & 0x30) >> 4;
        s.hOffset = hScroll & 0x07;
        s.vOffset = vScroll & 0x0f;
        const copy = instruction === 24;
        const src = s.pixels;
        const dst = new Uint8Array(src);
        if (hCmd === 1 || hCmd === 2) {
          const dx = hCmd === 1 ? 6 : -6;
          for (let y = 0; y < 216; y += 1) {
            for (let x = 0; x < 300; x += 1) {
              const sx = x - dx;
              if (sx >= 0 && sx < 300) dst[y * 300 + x] = src[y * 300 + sx];
              else if (copy) dst[y * 300 + x] = src[y * 300 + ((sx + 300) % 300)];
              else dst[y * 300 + x] = fillColor;
            }
          }
        }
        const mid = new Uint8Array(dst);
        if (vCmd === 1 || vCmd === 2) {
          const dy = vCmd === 1 ? 12 : -12;
          for (let y = 0; y < 216; y += 1) {
            for (let x = 0; x < 300; x += 1) {
              const sy = y - dy;
              if (sy >= 0 && sy < 216) mid[y * 300 + x] = dst[sy * 300 + x];
              else if (copy) mid[y * 300 + x] = dst[((sy + 216) % 216) * 300 + x];
              else mid[y * 300 + x] = fillColor;
            }
          }
        }
        s.pixels = mid;
        break;
      }
      case 28: {
        s.transparent = p[d] & 0x0f;
        break;
      }
      case 30:
      case 31: {
        const base = instruction === 30 ? 0 : 8;
        for (let i = 0; i < 8; i += 1) {
          const hi = p[d + i * 2] & 0x3f;
          const lo = p[d + i * 2 + 1] & 0x3f;
          const r = ((hi >> 2) & 0x0f) * 17;
          const g = (((hi & 0x03) << 2) | ((lo >> 4) & 0x03)) * 17;
          const b = (lo & 0x0f) * 17;
          s.palette[base + i] = [r, g, b];
        }
        break;
      }
      default:
        break;
    }
  }

  /** Applica i pacchetti fino al tempo indicato (300 pacchetti/sec). */
  renderTo(seconds: number, ctx: CanvasRenderingContext2D, canvas: HTMLCanvasElement): void {
    const target = Math.min(Math.floor(this.packets.length / 24), Math.max(0, Math.floor(seconds * 300)));
    if (target < this.applied) this.reset();
    const maxPerCall = 6000;
    let count = 0;
    while (this.applied < target && count < maxPerCall) {
      this.applyPacket(this.applied * 24);
      this.applied += 1;
      count += 1;
    }
    this.paint(ctx, canvas);
  }

  paint(ctx: CanvasRenderingContext2D, canvas: HTMLCanvasElement): void {
    if (canvas.width !== 300) canvas.width = 300;
    if (canvas.height !== 216) canvas.height = 216;
    const img = ctx.createImageData(300, 216);
    const data = img.data;
    const s = this.state;
    const bc = s.borderColor;
    const borderRgb = s.palette[bc] ?? [0, 0, 0];
    for (let y = 0; y < 216; y += 1) {
      for (let x = 0; x < 300; x += 1) {
        const isBorder = x < 6 || x >= 294 || y < 12 || y >= 204;
        const colorIndex = isBorder ? bc : s.pixels[y * 300 + x];
        const rgb = isBorder ? borderRgb : (s.palette[colorIndex] ?? [0, 0, 0]);
        const offset = (y * 300 + x) * 4;
        data[offset] = rgb[0];
        data[offset + 1] = rgb[1];
        data[offset + 2] = rgb[2];
        data[offset + 3] = 255;
      }
    }
    ctx.putImageData(img, 0, 0);
  }
}
