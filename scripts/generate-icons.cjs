const sharp = require('sharp');
const fs = require('fs');

const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#0a0a12" />
      <stop offset="1" stop-color="#050508" />
    </linearGradient>
    <linearGradient id="ring" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#00f3ff" />
      <stop offset="1" stop-color="#bc13fe" />
    </linearGradient>
  </defs>
  <rect width="512" height="512" rx="96" fill="url(#bg)" />
  <circle cx="256" cy="256" r="182" fill="none" stroke="url(#ring)" stroke-width="20" />
  <circle cx="256" cy="256" r="56" fill="none" stroke="#ffffff" stroke-width="12" opacity="0.85" />
  <circle cx="256" cy="256" r="18" fill="#00f3ff" />
</svg>`;

async function main() {
  fs.mkdirSync('public/icons', { recursive: true });
  const sizes = [72, 96, 128, 144, 152, 192, 384, 512];
  for (const size of sizes) {
    const buf = await sharp(Buffer.from(svg), { density: 512 })
      .resize(size, size)
      .png()
      .toBuffer();
    fs.writeFileSync(`public/icons/icon-${size}x${size}.png`, buf);
    console.log('generated', size);
  }
}

main().catch((e) => { console.error(e); process.exit(1); });
