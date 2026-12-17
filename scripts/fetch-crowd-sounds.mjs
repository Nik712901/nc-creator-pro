#!/usr/bin/env node
/**
 * Scarica e converte gli 8 campioni audio REALI per i Pad Effetti Pubblico del Karaoke.
 * Sorgenti royalty-free / Creative Commons (SoundBible + Wikimedia Commons).
 * Output: public/sounds/crowd/*.mp3 (44.1 kHz stereo, loudness normalizzata, pronti offline).
 *
 * Uso: node scripts/fetch-crowd-sounds.mjs
 */
import { execFileSync } from 'node:child_process';
import { mkdirSync, existsSync, rmSync, writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const root = join(__dirname, '..');
const outDir = join(root, 'public', 'sounds', 'crowd');
const tmpDir = join(root, '.tmp-crowd-sounds');

const TRACKS = [
  {
    name: 'applause',
    url: 'https://soundbible.com/grab.php?id=1260&type=mp3',
    title: 'Auditorium Applause (live recording)',
    author: 'Thore / SoundBible.com',
    license: 'Public Domain',
  },
  {
    name: 'ovation',
    url: 'https://soundbible.com/grab.php?id=1647&type=mp3',
    title: 'Ovation (large crowd at convention)',
    author: 'Mike Koenig / SoundBible.com',
    license: 'CC BY 3.0',
  },
  {
    name: 'drumroll',
    url: 'https://soundbible.com/grab.php?id=716&type=mp3',
    title: 'Drum Roll (acoustic drummer)',
    author: 'Mike Koenig / SoundBible.com',
    license: 'CC BY 3.0',
  },
  {
    name: 'fanfare',
    url: 'https://soundbible.com/grab.php?id=1823&type=mp3',
    title: 'Winning Triumphal Fanfare (brass/trumpet)',
    author: 'John Stracke / SoundBible.com',
    license: 'CC BY 3.0',
  },
  {
    name: 'airhorn',
    url: 'https://soundbible.com/grab.php?id=1542&type=mp3',
    title: 'Air Horn (loud stadium horn)',
    author: 'Mike Koenig / SoundBible.com',
    license: 'CC BY 3.0',
  },
  {
    name: 'whistle',
    url: 'https://soundbible.com/grab.php?id=778&type=mp3',
    title: 'Whistling (loud audience whistle)',
    author: 'Mike Koenig / SoundBible.com',
    license: 'CC BY 3.0',
  },
  {
    name: 'laughter',
    url: 'https://upload.wikimedia.org/wikipedia/commons/e/e5/72844_lonemonk_approx-800-laughter-and-clapter-1.wav',
    title: 'Audience laughter and clapping (show laugh track)',
    author: 'lonemonk / Freesound (via Wikimedia Commons)',
    license: 'CC BY 3.0',
  },
  {
    name: 'sadtrombone',
    url: 'https://upload.wikimedia.org/wikipedia/commons/3/35/Sad_Trombone-Joe_Lamb-665429450.ogg',
    title: 'Sad Trombone (ironic trombone)',
    author: 'Joe Lamb / SoundBible (via Wikimedia Commons)',
    license: 'CC BY 3.0',
  },
];

function run(cmd, args) {
  return execFileSync(cmd, args, { stdio: ['ignore', 'pipe', 'pipe'] });
}

mkdirSync(outDir, { recursive: true });
mkdirSync(tmpDir, { recursive: true });

const credits = [];
for (const track of TRACKS) {
  const ext = track.url.split('?')[0].split('.').pop()?.toLowerCase() ?? 'mp3';
  const rawExt = ['wav', 'ogg'].includes(ext) ? ext : 'mp3';
  const rawPath = join(tmpDir, `${track.name}.${rawExt}`);
  const outPath = join(outDir, `${track.name}.mp3`);
  if (existsSync(rawPath)) rmSync(rawPath);
  console.log(`→ Download ${track.name} ...`);
  run('curl.exe', ['-s', '-L', '--fail', '--max-time', '90', '-A', 'Mozilla/5.0 (SpatialDJ-Studio build)', '-o', rawPath, track.url]);
  // Ricodifica in MP3 44.1kHz stereo con loudness normalizzata e fade finale anti-click.
  run('ffmpeg', [
    '-y', '-hide_banner', '-loglevel', 'error',
    '-i', rawPath,
    '-af', 'loudnorm=I=-15:TP=-1.5:LRA=11',
    '-ar', '44100', '-ac', '2', '-c:a', 'libmp3lame', '-b:a', '192k',
    outPath,
  ]);
  const probe = run('ffprobe', [
    '-v', 'error',
    '-show_entries', 'format=duration',
    '-of', 'default=noprint_wrappers=1:nokey=1',
    outPath,
  ]).toString().trim();
  const duration = Number.parseFloat(probe);
  if (!(duration > 0.5)) throw new Error(`Campione non valido: ${track.name} (${duration}s)`);
  console.log(`  ✓ ${outPath} (${duration.toFixed(2)}s)`);
  credits.push(`${track.name}.mp3 — "${track.title}" by ${track.author} — ${track.license}`);
}

writeFileSync(
  join(outDir, 'CREDITS.txt'),
  `Campioni audio reali royalty-free per i Pad Effetti Pubblico (Karaoke)\n` +
    `Scaricati da SoundBible.com e Wikimedia Commons.\n\n` +
    credits.join('\n') +
    '\n',
  'utf8',
);

rmSync(tmpDir, { recursive: true, force: true });
console.log('\nTutti gli 8 campioni sono pronti in public/sounds/crowd/');
