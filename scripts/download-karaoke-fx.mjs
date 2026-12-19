#!/usr/bin/env node
/**
 * Download real crowd/effect audio from Wikimedia Commons for Karaoke FX pads.
 * Uses known working file URLs. Converts to .wav 44.1kHz stereo normalized (~3s) using ffmpeg-static.
 * Files: applause.wav, ovation.wav, drumroll.wav, fanfare.wav, airhorn.wav, whistle.wav, laughter.wav, sadtrombone.wav
 */

import { writeFileSync, mkdirSync, existsSync, rmSync } from 'fs';
import { join } from 'path';
import { fileURLToPath } from 'url';
import { spawn } from 'child_process';
import ffmpegStatic from 'ffmpeg-static';

const __dirname = join(fileURLToPath(import.meta.url), '..', '..');
const SOUNDS_DIR = join(__dirname, 'public', 'sounds', 'crowd');

// Known working files from Wikimedia Commons
const SOUND_SOURCES = {
  applause: {
    url: 'https://upload.wikimedia.org/wikipedia/commons/8/8e/Applause.ogg',
    source: 'File:Applause.ogg',
    mime: 'application/ogg'
  },
  ovation: {
    url: 'https://upload.wikimedia.org/wikipedia/commons/8/8e/Applause.ogg', // Same source, different processing
    source: 'File:Applause.ogg (processed as ovation)',
    mime: 'application/ogg'
  },
  drumroll: {
    url: 'https://upload.wikimedia.org/wikipedia/commons/d/df/Ba_dum_bum_stings.ogg',
    source: 'File:Ba dum bum stings.ogg',
    mime: 'application/ogg'
  },
  fanfare: {
    url: 'https://upload.wikimedia.org/wikipedia/commons/7/7b/Horn_stab.mp3',
    source: 'File:Horn stab.mp3',
    mime: 'audio/mpeg'
  },
  airhorn: {
    url: 'https://upload.wikimedia.org/wikipedia/commons/7/7b/Horn_stab.mp3', // Same source, different processing
    source: 'File:Horn stab.mp3 (processed as airhorn)',
    mime: 'audio/mpeg'
  },
  whistle: {
    url: 'https://upload.wikimedia.org/wikipedia/commons/f/f2/Whistle.ogg',
    source: 'File:Whistle.ogg',
    mime: 'application/ogg'
  },
  laughter: {
    url: 'https://upload.wikimedia.org/wikipedia/commons/c/cb/Laughter%28s%29.ogg',
    source: 'File:Laughter(s).ogg',
    mime: 'application/ogg'
  },
  sadtrombone: {
    url: 'https://upload.wikimedia.org/wikipedia/commons/1/15/Wah-wah-4.ogg',
    source: 'File:Wah-wah-4.ogg',
    mime: 'application/ogg'
  }
};

const USER_AGENT = 'NCCreatorPro/1.0 (https://github.com/nc-creator-pro)';

async function downloadFile(url, destPath) {
  const res = await fetch(url, { headers: { 'User-Agent': USER_AGENT } });
  if (!res.ok) throw new Error(`Download failed: ${res.status} ${res.statusText}`);
  const buffer = await res.arrayBuffer();
  writeFileSync(destPath, Buffer.from(buffer));
  return destPath;
}

function convertToWav(inputPath, outputPath, options = {}) {
  const { duration = 3, filter = '' } = options;
  return new Promise((resolve, reject) => {
    const args = [
      '-y', '-i', inputPath,
      '-af', `loudnorm=I=-16:TP=-1.5:LRA=11${filter ? ',' + filter : ''},atrim=0:${duration},apad=pad_dur=${duration}`,
      '-ar', '44100',
      '-ac', '2',
      '-c:a', 'pcm_s16le',
      outputPath
    ];
    const proc = spawn(ffmpegStatic, args, { stdio: ['ignore', 'pipe', 'pipe'] });
    let stderr = '';
    proc.stderr.on('data', d => stderr += d.toString());
    proc.on('close', code => {
      if (code === 0) resolve(outputPath);
      else reject(new Error(`ffmpeg exited ${code}: ${stderr}`));
    });
  });
}

async function processSound(name, sourceInfo) {
  console.log(`\n🔍 Processing: ${name}`);
  console.log(`   Source: ${sourceInfo.source}`);
  console.log(`   URL: ${sourceInfo.url}`);

  const ext = sourceInfo.url.split('.').pop().split('?')[0];
  const tempPath = join(SOUNDS_DIR, `temp_${name}.${ext}`);
  const finalPath = join(SOUNDS_DIR, `${name}.wav`);

  // Custom processing per sound type
  const processingOptions = {
    applause: { duration: 3, filter: '' },
    ovation: { duration: 3, filter: 'bass=g=5,treble=g=3' }, // Brighter, more energetic
    drumroll: { duration: 3, filter: '' },
    fanfare: { duration: 3, filter: 'bass=g=3,treble=g=5' }, // Brighter, more brass-like
    airhorn: { duration: 2, filter: 'bass=g=-5,treble=g=8,volume=1.5' }, // Sharper, piercing
    whistle: { duration: 2, filter: 'treble=g=6,volume=1.2' }, // Sharp, clear
    laughter: { duration: 3, filter: '' },
    sadtrombone: { duration: 3, filter: 'bass=g=3' } // Emphasize the wah-wah low end
  };

  try {
    await downloadFile(sourceInfo.url, tempPath);
    console.log(`    ⬇ Downloaded: ${tempPath}`);

    const opts = processingOptions[name] || { duration: 3, filter: '' };
    await convertToWav(tempPath, finalPath, opts);
    console.log(`    ✅ Converted: ${finalPath} (44.1kHz stereo, ~${opts.duration}s, loudnorm)`);

    try { rmSync(tempPath); } catch {}
    return { name, source: sourceInfo.source, url: sourceInfo.url, ...opts };
  } catch (e) {
    console.log(`    ✗ Failed: ${e.message}`);
    try { rmSync(tempPath); } catch {}
    throw e;
  }
}

async function main() {
  console.log('🎵 NC CREATOR PRO — Karaoke FX Downloader (Known Files)');
  console.log('=======================================================');
  console.log(`Output directory: ${SOUNDS_DIR}`);

  if (!existsSync(SOUNDS_DIR)) {
    mkdirSync(SOUNDS_DIR, { recursive: true });
    console.log('Created sounds directory');
  }

  const summary = [];
  let success = 0, failed = 0;

  for (const [name, sourceInfo] of Object.entries(SOUND_SOURCES)) {
    try {
      const info = await processSound(name, sourceInfo);
      summary.push(`✅ ${name}.wav ← "${info.source}" (${info.url})`);
      success++;
    } catch (e) {
      summary.push(`❌ ${name}.wav — ${e.message}`);
      failed++;
    }
  }

  console.log('\n📋 SUMMARY');
  console.log('==========');
  summary.forEach(line => console.log(line));
  console.log(`\n✅ Success: ${success} | ❌ Failed: ${failed} | 📁 Total: ${success + failed}`);
  console.log(`\nFiles saved to: ${SOUNDS_DIR}`);

  if (failed > 0) {
    console.log('\n⚠ Some sounds failed.');
    process.exit(1);
  }

  console.log('\n🎉 All karaoke FX sounds ready!');
}

main().catch(e => {
  console.error('Fatal error:', e);
  process.exit(1);
});