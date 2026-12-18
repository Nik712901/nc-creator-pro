#!/usr/bin/env node
/**
 * Download real crowd FX audio files from Wikimedia Commons
 * Converts to .wav stereo 44.1kHz normalized (~3 seconds) using ffmpeg-static
 * 
 * Usage: node scripts/download-crowd-fx.mjs
 */

import { createWriteStream, existsSync, mkdirSync } from 'fs';
import { resolve, dirname } from 'path';
import { fileURLToPath } from 'url';
import { pipeline } from 'stream/promises';
import https from 'https';
import ffmpegStatic from 'ffmpeg-static';
import { spawn } from 'child_process';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);
const PROJECT_ROOT = resolve(__dirname, '..');
const OUTPUT_DIR = resolve(PROJECT_ROOT, 'public/sounds/crowd');

// Target files with Wikimedia Commons search terms
const CROWD_FX = [
  { id: 'applause', search: 'Applause crowd', duration: 3 },
  { id: 'ovation', search: 'Standing ovation crowd', duration: 3 },
  { id: 'drumroll', search: 'Drum roll', duration: 2.5 },
  { id: 'fanfare', search: 'Fanfare trumpet', duration: 3 },
  { id: 'airhorn', search: 'Air horn', duration: 2 },
  { id: 'whistle', search: 'Whistle crowd', duration: 2 },
  { id: 'laughter', search: 'Laughter crowd', duration: 3 },
  { id: 'sadtrombone', search: 'Sad trombone', duration: 2.5 },
];

// Category mapping for fallback search
const CATEGORY_MAP = {
  applause: 'Applause',
  ovation: 'Ovation',
  drumroll: 'Drum_rolls',
  fanfare: 'Fanfares',
  airhorn: 'Air_horns',
  whistle: 'Whistles',
  laughter: 'Laughter',
  sadtrombone: 'Trombone',
};

// Wikimedia Commons API
const WIKIMEDIA_API = 'https://commons.wikimedia.org/w/api.php';

async function fetchJson(url) {
  const response = await fetch(url);
  const text = await response.text();
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}

async function searchWikimedia(query) {
  const params = new URLSearchParams({
    action: 'query',
    list: 'search',
    srsearch: `${query} filetype:audio`,
    srlimit: '10',
    format: 'json',
    origin: '*',
  });
  
  const url = `${WIKIMEDIA_API}?${params}`;
  const data = await fetchJson(url);
  return data?.query?.search || [];
}

async function searchWikimediaByCategory(category) {
  const params = new URLSearchParams({
    action: 'query',
    list: 'categorymembers',
    cmtitle: `Category:${category}`,
    cmlimit: '20',
    cmtype: 'file',
    format: 'json',
    origin: '*',
  });
  
  const url = `${WIKIMEDIA_API}?${params}`;
  const data = await fetchJson(url);
  return data?.query?.categorymembers || [];
}

async function getFileInfo(title) {
  const params = new URLSearchParams({
    action: 'query',
    titles: title,
    prop: 'fileinfo',
    format: 'json',
    origin: '*',
  });
  
  const url = `${WIKIMEDIA_API}?${params}`;
  const data = await fetchJson(url);
  if (!data) return null;
  const pages = data.query?.pages || {};
  const page = Object.values(pages)[0];
  return page?.fileinfo?.[0];
}

async function downloadFile(url, destPath) {
  return new Promise((resolve, reject) => {
    const file = createWriteStream(destPath);
    https.get(url, (response) => {
      if (response.statusCode !== 200) {
        reject(new Error(`HTTP ${response.statusCode}: ${url}`));
        return;
      }
      pipeline(response, file)
        .then(() => resolve())
        .catch(reject);
    }).on('error', reject);
  });
}

async function convertToWav(inputPath, outputPath, targetDuration) {
  return new Promise((resolve, reject) => {
    // ffmpeg command: normalize loudness, convert to stereo 44.1kHz WAV, trim to target duration
    const args = [
      '-y', // overwrite
      '-i', inputPath,
      '-af', `loudnorm=I=-16:TP=-1.5:LRA=11,atrim=0:${targetDuration},apad=whole_dur=${targetDuration}`,
      '-ar', '44100',
      '-ac', '2',
      '-c:a', 'pcm_s16le',
      outputPath
    ];
    
    const proc = spawn(ffmpegStatic, args, { stdio: ['ignore', 'pipe', 'pipe'] });
    
    let stderr = '';
    proc.stderr.on('data', (data) => { stderr += data.toString(); });
    
    proc.on('close', (code) => {
      if (code === 0) {
        resolve();
      } else {
        reject(new Error(`ffmpeg exited with code ${code}: ${stderr}`));
      }
    });
    
    proc.on('error', reject);
  });
}

async function processFx(fx) {
  console.log(`\n🔍 Searching for: ${fx.search}`);
  
  // Try search first
  let results = await searchWikimedia(fx.search);
  
  // If no results, try category search
  if (results.length === 0 && CATEGORY_MAP[fx.id]) {
    console.log(`  🔄 Trying category: ${CATEGORY_MAP[fx.id]}`);
    const catResults = await searchWikimediaByCategory(CATEGORY_MAP[fx.id]);
    results = catResults.map(r => ({ title: r.title }));
  }
  
  if (results.length === 0) {
    console.log(`  ❌ No results found for "${fx.search}"`);
    return false;
  }
  
  // Find first audio file with good duration
  for (const result of results) {
    const fileInfo = await getFileInfo(result.title);
    if (!fileInfo || !fileInfo.url) continue;
    
    // Check if it's an audio file
    const mime = fileInfo.mime || '';
    if (!mime.startsWith('audio/') && !mime.includes('ogg') && !mime.includes('wav') && !mime.includes('mp3')) {
      continue;
    }
    
    console.log(`  📥 Found: ${result.title} (${fileInfo.mime}, ${fileInfo.size} bytes)`);
    
    const tempPath = resolve(OUTPUT_DIR, `temp_${fx.id}.${fileInfo.extension || 'ogg'}`);
    const finalPath = resolve(OUTPUT_DIR, `${fx.id}.wav`);
    
    try {
      await downloadFile(fileInfo.url, tempPath);
      console.log(`  🔄 Converting to WAV...`);
      await convertToWav(tempPath, finalPath, fx.duration);
      
      // Clean up temp file
      try { await import('fs').then(fs => fs.promises.unlink(tempPath)); } catch {}
      
      console.log(`  ✅ Saved: ${fx.id}.wav`);
      return true;
    } catch (error) {
      console.log(`  ⚠️ Failed: ${error.message}`);
      // Try next result
      continue;
    }
  }
  
  console.log(`  ❌ All candidates failed for "${fx.search}"`);
  return false;
}

async function main() {
  console.log('🎵 NC CREATOR PRO - Crowd FX Downloader');
  console.log('==========================================');
  console.log(`Output directory: ${OUTPUT_DIR}`);
  
  // Ensure output directory exists
  if (!existsSync(OUTPUT_DIR)) {
    mkdirSync(OUTPUT_DIR, { recursive: true });
    console.log(`Created directory: ${OUTPUT_DIR}`);
  }
  
  // Check ffmpeg
  if (!ffmpegStatic || !existsSync(ffmpegStatic)) {
    console.error('❌ ffmpeg-static not found. Run: npm install ffmpeg-static');
    process.exit(1);
  }
  console.log(`✅ ffmpeg found: ${ffmpegStatic}`);
  
  let success = 0;
  let failed = 0;
  
  for (const fx of CROWD_FX) {
    const ok = await processFx(fx);
    if (ok) success++;
    else failed++;
  }
  
  console.log('\n==========================================');
  console.log(`✅ Completed: ${success} successful, ${failed} failed`);
  console.log(`Files saved to: ${OUTPUT_DIR}`);
  
  if (failed > 0) {
    console.log('\n⚠️ Some files failed. You may need to manually source them.');
    process.exit(1);
  }
}

main().catch(console.error);