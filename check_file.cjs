const fs = require('fs');
const content = fs.readFileSync('src/views/StudioDesktopView.tsx', 'utf8');
const lines = content.split('\n');
for (let i = 345; i <= 355; i++) {
  if (i < lines.length) {
    console.log('Line ' + (i+1) + ': "' + lines[i].replace('\r','') + '" (len=' + lines[i].length + ')');
  }
}