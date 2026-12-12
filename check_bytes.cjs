const fs = require('fs');
const content = fs.readFileSync('src/views/StudioDesktopView.tsx', 'utf8');
const lines = content.split('\n');
// Line 348 (0-indexed: 347)
const line = lines[347];
console.log('Line 348:', JSON.stringify(line));
console.log('Length:', line.length);
console.log('Bytes:', Buffer.from(line, 'utf8'));