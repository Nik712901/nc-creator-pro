import sharp from 'sharp';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, '..');
const outDir = path.join(root, 'build', 'icons');
const publicIcons = path.join(root, 'public', 'icons');

const svg = (size) => {
  const r = Math.round(size * 0.18);
  const stroke = Math.max(2, Math.round(size * 0.018));
  const fontSize = Math.round(size * 0.34);
  const subSize = Math.round(size * 0.065);
  return Buffer.from(`<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#14141c"/>
      <stop offset="55%" stop-color="#07070b"/>
      <stop offset="100%" stop-color="#020204"/>
    </linearGradient>
    <linearGradient id="gold" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#fff0b0"/>
      <stop offset="35%" stop-color="#d4af37"/>
      <stop offset="70%" stop-color="#f5d97a"/>
      <stop offset="100%" stop-color="#8a6520"/>
    </linearGradient>
    <linearGradient id="cyan" x1="1" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#9ffcff"/>
      <stop offset="50%" stop-color="#00f3ff"/>
      <stop offset="100%" stop-color="#007a80"/>
    </linearGradient>
    <filter id="glow" x="-30%" y="-30%" width="160%" height="160%">
      <feGaussianBlur stdDeviation="${Math.max(1, size * 0.012)}" result="b"/>
      <feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge>
    </filter>
  </defs>
  <rect x="0" y="0" width="${size}" height="${size}" rx="${r}" fill="url(#bg)"/>
  <rect x="${stroke}" y="${stroke}" width="${size - stroke * 2}" height="${size - stroke * 2}" rx="${Math.max(0, r - stroke)}" fill="none" stroke="url(#gold)" stroke-opacity="0.55" stroke-width="${stroke}"/>
  <rect x="${size * 0.08}" y="${size * 0.08}" width="${size * 0.84}" height="${size * 0.84}" rx="${r * 0.7}" fill="none" stroke="url(#cyan)" stroke-opacity="0.18" stroke-width="${Math.max(1, stroke * 0.7)}"/>
  <g filter="url(#glow)">
    <text x="${size * 0.28}" y="${size * 0.56}" font-family="Arial Black, Arial, sans-serif" font-size="${fontSize}" font-weight="900" fill="url(#gold)" text-anchor="middle">N</text>
    <text x="${size * 0.72}" y="${size * 0.56}" font-family="Arial Black, Arial, sans-serif" font-size="${fontSize}" font-weight="900" fill="url(#cyan)" text-anchor="middle">C</text>
  </g>
  <text x="${size / 2}" y="${size * 0.78}" font-family="Arial, sans-serif" font-size="${subSize}" font-weight="700" fill="#d4af37" fill-opacity="0.82" text-anchor="middle" letter-spacing="${Math.max(1, size * 0.008)}">CREATOR PRO</text>
  <circle cx="${size * 0.5}" cy="${size * 0.67}" r="${Math.max(1, size * 0.008)}" fill="#00f3ff" fill-opacity="0.9"/>
</svg>`);
};

const pngSizes = [16, 24, 32, 48, 64, 72, 96, 128, 144, 152, 180, 192, 256, 384, 512, 1024];

async function makePng(size) {
  return sharp(svg(size)).png().resize(size, size).toBuffer();
}

function createIco(images) {
  // images: [{size, buffer}] where buffer is PNG
  const count = images.length;
  const headerSize = 6;
  const entrySize = 16;
  let offset = headerSize + entrySize * count;
  const entries = [];
  const chunks = [];
  for (const img of images) {
    const size = img.size >= 256 ? 0 : img.size;
    const buf = img.buffer;
    entries.push(Buffer.alloc(entrySize));
    const e = entries[entries.length - 1];
    e.writeUInt8(size, 0); // width
    e.writeUInt8(size, 1); // height
    e.writeUInt8(0, 2); // color palette
    e.writeUInt8(0, 3); // reserved
    e.writeUInt16LE(1, 4); // planes
    e.writeUInt16LE(32, 6); // bit count
    e.writeUInt32LE(buf.length, 8); // bytes in res
    e.writeUInt32LE(offset, 12); // offset
    offset += buf.length;
    chunks.push(buf);
  }
  const header = Buffer.alloc(headerSize);
  header.writeUInt16LE(0, 0); // reserved
  header.writeUInt16LE(1, 2); // type ico
  header.writeUInt16LE(count, 4);
  return Buffer.concat([header, ...entries, ...chunks]);
}

function pngChunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const typeBuf = Buffer.from(type, 'ascii');
  const crc = Buffer.alloc(4);
  // CRC32
  const table = pngChunk.table || (pngChunk.table = (() => {
    const t = new Uint32Array(256);
    for (let n = 0; n < 256; n++) {
      let c = n;
      for (let k = 0; k < 8; k++) c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
      t[n] = c >>> 0;
    }
    return t;
  })());
  let c = 0xffffffff;
  for (const b of Buffer.concat([typeBuf, data])) c = table[(c ^ b) & 0xff] ^ (c >>> 8);
  crc.writeUInt32BE((c ^ 0xffffffff) >>> 0, 0);
  return Buffer.concat([len, typeBuf, data, crc]);
}

function createIcns(entries) {
  // entries: [{type:'ic10', buffer:png}]
  const body = [];
  for (const e of entries) {
    const type = Buffer.from(e.type, 'ascii');
    const size = Buffer.alloc(4);
    size.writeUInt32BE(8 + e.buffer.length, 0);
    body.push(type, size, e.buffer);
  }
  const bodyBuf = Buffer.concat(body);
  const header = Buffer.alloc(8);
  header.write('icns', 0, 'ascii');
  header.writeUInt32BE(8 + bodyBuf.length, 4);
  return Buffer.concat([header, bodyBuf]);
}

async function main() {
  await fs.mkdir(outDir, { recursive: true });
  await fs.mkdir(publicIcons, { recursive: true });

  const pngMap = new Map();
  for (const size of pngSizes) {
    const buf = await makePng(size);
    pngMap.set(size, buf);
    await fs.writeFile(path.join(outDir, `icon-${size}.png`), buf);
  }

  // Standard public PWA icons
  for (const size of [72, 96, 128, 144, 152, 192, 384, 512]) {
    await fs.writeFile(path.join(publicIcons, `icon-${size}x${size}.png`), pngMap.get(size));
  }
  await fs.writeFile(path.join(publicIcons, 'apple-touch-icon.png'), pngMap.get(180));
  await fs.writeFile(path.join(root, 'public', 'favicon.png'), pngMap.get(32));

  // ICO (windows) - common sizes
  const icoSizes = [16, 24, 32, 48, 64, 128, 256];
  const ico = createIco(icoSizes.map((s) => ({ size: s, buffer: pngMap.get(s) })));
  await fs.writeFile(path.join(outDir, 'icon.ico'), ico);
  await fs.writeFile(path.join(root, 'public', 'favicon.ico'), ico);

  // ICNS (mac) - png types
  const icns = createIcns([
    { type: 'icp4', buffer: pngMap.get(16) }, // 16
    { type: 'icp5', buffer: pngMap.get(32) }, // 32
    { type: 'icp6', buffer: pngMap.get(64) }, // 64 (rare) use 64
    { type: 'ic07', buffer: pngMap.get(128) },
    { type: 'ic08', buffer: pngMap.get(256) },
    { type: 'ic09', buffer: pngMap.get(512) },
    { type: 'ic10', buffer: await sharp(svg(1024)).png().resize(1024, 1024).toBuffer() },
    { type: 'ic11', buffer: pngMap.get(32) }, // 16@2x
    { type: 'ic12', buffer: pngMap.get(64) }, // 32@2x
    { type: 'ic13', buffer: pngMap.get(256) }, // 128@2x
    { type: 'ic14', buffer: pngMap.get(512) }, // 256@2x
  ].filter(e => e.buffer));
  // Note: icp6 not standard; better use standard set. Rebuild cleanly.
  const icnsClean = createIcns([
    { type: 'ic07', buffer: pngMap.get(128) },
    { type: 'ic08', buffer: pngMap.get(256) },
    { type: 'ic09', buffer: pngMap.get(512) },
    { type: 'ic10', buffer: pngMap.get(1024) },
    { type: 'ic11', buffer: pngMap.get(32) },
    { type: 'ic12', buffer: pngMap.get(64) },
    { type: 'ic13', buffer: pngMap.get(256) },
    { type: 'ic14', buffer: pngMap.get(512) },
  ]);
  await fs.writeFile(path.join(outDir, 'icon.icns'), icnsClean);

  // Also copy main icon for electron-builder linux/general
  await fs.writeFile(path.join(outDir, 'icon.png'), pngMap.get(512));
  await fs.writeFile(path.join(outDir, 'icon-512.png'), pngMap.get(512));
  await fs.writeFile(path.join(outDir, 'icon-256.png'), pngMap.get(256));

  console.log('Icons generated in', outDir);
  console.log('Public icons updated in', publicIcons);
}

main().catch((err) => { console.error(err); process.exit(1); });
