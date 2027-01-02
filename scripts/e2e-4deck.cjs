/**
 * E2E 4-DECK PRO (Playwright) — verifica la consolle Pro su http://localhost:5173
 *
 * Controlli:
 *  - 2-DECK:  2 deck (A,B), mixer 2CH (2 canali, 2 fader), waveform 2 corsie,
 *             libreria con LOAD A/B, 12 pad sampler.
 *  - 4-DECK:  4 deck (A,B,C,D), mixer 4CH (4 canali, 4 fader + clip), waveform
 *             4 corsie, libreria con LOAD A/B/C/D, 12 pad sampler.
 *  - Interazioni: hot cue (set/clear), pad sampler, crossfader, master,
 *    tab STEMS, tab pad LOOP/HOT CUE, toggle 2↔4 e persistenza layout.
 *  - Zero errori console / pageerror / richieste fallite / HTTP >= 400.
 *  - Nessun overflow orizzontale/verticale a 1920×1080 e 1440×900.
 *
 * Uso: node scripts/e2e-4deck.cjs   (richiede il dev server attivo su :5173)
 */
const path = require('path');

const URL = process.env.E2E_URL || 'http://localhost:5173';
const VIEWPORTS = [
  { width: 1920, height: 1080 },
  { width: 1440, height: 900 },
];

function loadPlaywright() {
  const candidates = [
    'playwright-core',
    'playwright',
    path.join(process.env.LOCALAPPDATA || '', 'npm-cache', '_npx', '9833c18b2d85bc59', 'node_modules', 'playwright-core'),
    'C:/Users/x/AppData/Local/npm-cache/_npx/9833c18b2d85bc59/node_modules/playwright-core',
  ];
  for (const candidate of candidates) {
    if (!candidate) continue;
    try {
      return require(candidate);
    } catch {
      // prova il prossimo
    }
  }
  throw new Error('playwright-core non trovato: installa playwright-core o imposta il percorso nel script.');
}

function browserExecutable() {
  const fs = require('fs');
  const candidates = [
    process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE,
    'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
    'C:/Program Files/Microsoft/Edge/Application/msedge.exe',
    'C:/Program Files/Google/Chrome/Application/chrome.exe',
    'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
  ].filter(Boolean);
  for (const candidate of candidates) {
    if (fs.existsSync(candidate)) return candidate;
  }
  return undefined;
}

let failures = 0;
function check(condition, label, details) {
  if (condition) {
    console.log(`  PASS  ${label}`);
  } else {
    failures += 1;
    console.log(`  FAIL  ${label}${details !== undefined ? ` :: ${JSON.stringify(details)}` : ''}`);
  }
}

async function snapshot(page) {
  return page.evaluate(() => {
    const de = document.documentElement;
    const count = (sel) => document.querySelectorAll(sel).length;
    const deckIds = Array.from(document.querySelectorAll('[data-testid^="deck-"][data-deck]')).map((el) => el.getAttribute('data-deck'));
    const overflowing = Array.from(document.querySelectorAll('body *'))
      .filter((el) => {
        const r = el.getBoundingClientRect();
        return r.width > 1 && r.height > 1 && (r.right > window.innerWidth + 1 || r.left < -1 || r.bottom > window.innerHeight + 1 || r.top < -1);
      })
      .slice(0, 6)
      .map((el) => `${el.tagName}.${String(el.className).slice(0, 50)}`);
    const band = document.querySelector('[data-testid="library-band"]')?.getBoundingClientRect();
    const topNav = document.querySelector('[data-testid="top-nav"]')?.getBoundingClientRect();
    return {
      innerW: window.innerWidth,
      innerH: window.innerHeight,
      docScrollW: de.scrollWidth,
      docScrollH: de.scrollHeight,
      layout: document.querySelector('[data-testid="pro-console"]')?.getAttribute('data-layout'),
      deckIds,
      decks: count('[data-testid^="deck-"][data-deck]'),
      mixer2: count('[data-testid="mixer-2ch"]'),
      mixer4: count('[data-testid="mixer-4ch"]'),
      mixer2Channels: count('[data-testid^="mixer2-ch-"]'),
      mixer2Faders: count('[data-testid^="mixer2-fader-"]'),
      mixer4Channels: count('[data-testid^="mixer4-ch-"]'),
      mixer4Faders: count('[data-testid^="mixer4-fader-"]'),
      mixer4Clips: count('[data-testid^="mixer4-clip-"]'),
      waveLanes: document.querySelector('[data-testid="wave-full"]')?.getAttribute('data-lanes'),
      libCols: Array.from(document.querySelectorAll('[data-testid^="library-col-"]')).map((el) => el.textContent),
      samplerPads: count('[data-testid^="sampler-pad-"]'),
      hotcuesA: count('[data-testid^="deck-A-hotcue-"]'),
      overflowing,
      bandBottom: band ? Math.round(band.bottom) : null,
      topNavH: topNav ? Math.round(topNav.height) : null,
    };
  });
}

async function runViewport(browser, vp) {
  console.log(`\n=== Viewport ${vp.width}x${vp.height} ===`);
  const context = await browser.newContext({ viewport: vp });
  const page = await context.newPage();
  const errors = [];
  page.on('console', (m) => {
    if (m.type() === 'error' || m.type() === 'warning') errors.push(`[console.${m.type()}] ${m.text()}`);
  });
  page.on('pageerror', (e) => errors.push(`[pageerror] ${e.message}`));
  page.on('requestfailed', (r) => {
    const failure = r.failure()?.errorText ?? '';
    // Chromium interrompe (ERR_ABORTED) la richiesta media su blob URL dopo
    // aver letto i metadati con preload="metadata": evento benigno del browser.
    if (r.resourceType() === 'media' && r.url().startsWith('blob:') && failure === 'net::ERR_ABORTED') return;
    errors.push(`[requestfailed ${r.resourceType()}] ${r.url()} :: ${failure}`);
  });
  page.on('response', (r) => {
    if (r.status() >= 400) errors.push(`[http ${r.status()}] ${r.url()}`);
  });

  await page.goto(URL, { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('[data-testid="pro-console"]', { timeout: 20000 });
  await page.waitForTimeout(900);

  /* ---------------- 2-DECK ---------------- */
  const two = await snapshot(page);
  check(two.layout === '2-DECK', '2-DECK: layout attivo', two.layout);
  check(two.decks === 2 && two.deckIds.join('') === 'AB', '2-DECK: 2 deck (A,B)', two.deckIds);
  check(two.mixer2 === 1 && two.mixer4 === 0, '2-DECK: mixer 2CH visibile, 4CH assente', { m2: two.mixer2, m4: two.mixer4 });
  check(two.mixer2Channels === 2 && two.mixer2Faders === 2, '2-DECK: 2 canali EQ + 2 fader', { ch: two.mixer2Channels, f: two.mixer2Faders });
  check(two.waveLanes === '2', '2-DECK: waveform 2 corsie', two.waveLanes);
  check(two.libCols.join('') === 'AB', '2-DECK: libreria LOAD A/B', two.libCols);
  check(two.samplerPads === 12, '2-DECK: 12 pad sampler (3×4)', two.samplerPads);
  check(two.hotcuesA === 8, '2-DECK: 8 hot cue sul Deck A', two.hotcuesA);
  check(two.docScrollW <= two.innerW, '2-DECK: nessun overflow orizzontale', { sw: two.docScrollW, iw: two.innerW });
  check(two.docScrollH <= two.innerH, '2-DECK: nessun overflow verticale', { sh: two.docScrollH, ih: two.innerH });
  check(two.overflowing.length === 0, '2-DECK: nessun elemento fuori viewport', two.overflowing);
  check(two.bandBottom !== null && two.bandBottom <= two.innerH + 1, '2-DECK: fascia libreria dentro il viewport', two.bandBottom);

  /* ---------------- Interazioni in 2-DECK ---------------- */
  await page.getByTestId('deck-B-hotcue-3').click();
  check((await page.getByTestId('deck-B-hotcue-3').getAttribute('data-filled')) === 'true', '2-DECK: hot cue 3 impostato sul Deck B');
  await page.getByTestId('sampler-pad-0').click();
  check((await page.getByTestId('sampler').getAttribute('data-triggers')) === '1', '2-DECK: pad sampler 0 triggerato (triggerCount=1)');

  /* ---------------- Toggle 4-DECK ---------------- */
  await page.getByTestId('layout-4').click();
  await page.waitForSelector('[data-testid="mixer-4ch"]', { timeout: 5000 });
  await page.waitForTimeout(500);
  const four = await snapshot(page);
  check(four.layout === '4-DECK', '4-DECK: layout attivo', four.layout);
  check(four.decks === 4 && four.deckIds.join('') === 'ABCD', '4-DECK: 4 deck (A,B,C,D)', four.deckIds);
  check(four.mixer4 === 1 && four.mixer2 === 0, '4-DECK: mixer 4CH visibile, 2CH assente', { m2: four.mixer2, m4: four.mixer4 });
  check(four.mixer4Channels === 4 && four.mixer4Faders === 4, '4-DECK: 4 canali EQ + 4 fader', { ch: four.mixer4Channels, f: four.mixer4Faders });
  check(four.mixer4Clips === 4, '4-DECK: 4 clip indicator', four.mixer4Clips);
  check(four.waveLanes === '4', '4-DECK: waveform 4 corsie', four.waveLanes);
  check(four.libCols.join('') === 'ABCD', '4-DECK: libreria LOAD A/B/C/D', four.libCols);
  check(four.samplerPads === 12, '4-DECK: 12 pad sampler (3×4)', four.samplerPads);
  check(four.docScrollW <= four.innerW, '4-DECK: nessun overflow orizzontale', { sw: four.docScrollW, iw: four.innerW });
  check(four.docScrollH <= four.innerH, '4-DECK: nessun overflow verticale', { sh: four.docScrollH, ih: four.innerH });
  check(four.overflowing.length === 0, '4-DECK: nessun elemento fuori viewport', four.overflowing);
  check(four.bandBottom !== null && four.bandBottom <= four.innerH + 1, '4-DECK: fascia libreria dentro il viewport', four.bandBottom);

  // Nessun testo tagliato negli header dei 4 deck né nel blocco MASTER del mixer 4CH
  const textClips = await page.evaluate(() => {
    const out = [];
    for (const id of ['A', 'B', 'C', 'D']) {
      const el = document.querySelector(`[data-testid="deck-${id}-title"]`);
      if (el && el.scrollWidth > el.clientWidth + 1) out.push(`deck-${id}-title sw=${el.scrollWidth} cw=${el.clientWidth}`);
      const t = document.querySelector(`[data-testid="deck-${id}-time"]`);
      if (t && t.scrollWidth > t.clientWidth + 1) out.push(`deck-${id}-time`);
    }
    const master = document.querySelector('[data-testid="mixer4-master-block"]');
    if (master && master.scrollWidth > master.clientWidth + 1) out.push('mixer4-master-block');
    const top = document.querySelector('[data-testid="top-nav"]');
    if (top && top.scrollWidth > top.clientWidth + 1) out.push(`top-nav sw=${top.scrollWidth} cw=${top.clientWidth}`);
    return out;
  });
  check(textClips.length === 0, '4-DECK: nessun testo tagliato (titoli deck, master, top bar)', textClips);

  // Colori badge deck C/D (giallo #ffb300, ciano #00f5ff)
  const badgeColors = await page.evaluate(() => {
    const bg = (id) => getComputedStyle(document.querySelector(`[data-testid="deck-${id}-badge"]`)).backgroundColor;
    return { A: bg('A'), B: bg('B'), C: bg('C'), D: bg('D') };
  });
  check(
    badgeColors.A === 'rgb(57, 255, 20)' && badgeColors.B === 'rgb(255, 49, 49)' && badgeColors.C === 'rgb(255, 179, 0)' && badgeColors.D === 'rgb(0, 245, 255)',
    '4-DECK: badge A verde, B rosso, C giallo, D ciano',
    badgeColors,
  );

  /* ---------------- Interazioni in 4-DECK ---------------- */
  const cueC = page.getByTestId('deck-C-hotcue-1');
  await cueC.click();
  check((await cueC.getAttribute('data-filled')) === 'true', '4-DECK: hot cue 1 impostato sul Deck C');
  await cueC.click({ button: 'right' });
  check((await cueC.getAttribute('data-filled')) === 'false', '4-DECK: hot cue 1 cancellato (click destro) sul Deck C');

  // Loop pad mode e ritorno a HOT CUE
  await page.getByTestId('deck-A-tab-loop').click();
  check((await page.getByTestId('deck-A-loop-1').count()) === 1, '4-DECK: tab LOOP mostra i pad loop');
  await page.getByTestId('deck-A-tab-hotCue').click();
  check((await page.getByTestId('deck-A-hotcue-1').count()) === 1, '4-DECK: tab HOT CUE ripristina i pad hot cue');

  // Sampler
  await page.getByTestId('sampler-pad-5').click();
  check((await page.getByTestId('sampler').getAttribute('data-triggers')) === '2', '4-DECK: pad sampler 5 triggerato (triggerCount=2)');

  // Crossfader (mixer 4CH)
  const xf = page.locator('[data-testid="mixer-4ch"] [aria-label="Crossfader"]');
  const xfBox = await xf.boundingBox();
  const beforeXf = await xf.getAttribute('aria-valuetext');
  if (xfBox) {
    await page.mouse.move(xfBox.x + xfBox.width * 0.5, xfBox.y + xfBox.height / 2);
    await page.mouse.down();
    await page.mouse.move(xfBox.x + xfBox.width * 0.88, xfBox.y + xfBox.height / 2, { steps: 6 });
    await page.mouse.up();
  }
  const afterXf = await xf.getAttribute('aria-valuetext');
  const afterXfNow = Number(await xf.getAttribute('aria-valuenow'));
  check(afterXf !== beforeXf && afterXfNow > 7, '4-DECK: crossfader spostato verso B (equal-power)', { beforeXf, afterXf, afterXfNow });

  // Master slider 4CH + top nav
  const master4 = page.getByTestId('mixer4-master');
  await master4.fill('62');
  check((await master4.inputValue()) === '62', '4-DECK: slider MASTER del mixer 4CH aggiornato a 62');
  const topMaster = page.locator('[data-testid="top-nav"] input[aria-label="Master Volume"]');
  check((await topMaster.inputValue()) === '62', '4-DECK: slider MASTER top bar sincronizzato (SSOT)');
  await topMaster.fill('80');
  check((await master4.inputValue()) === '80', '4-DECK: modifica top bar riflessa nel mixer 4CH (SSOT)');

  // Tab STEMS del mixer 4CH
  await page.getByTestId('mixer4-tab-stems').click();
  check((await page.getByTestId('mixer4-stems').count()) === 1, '4-DECK: tab STEMS apre il pannello stems');
  const stemBtn = page.getByTestId('mixer4-stem-A-vocal');
  await stemBtn.click();
  check((await stemBtn.getAttribute('aria-pressed')) === 'true', '4-DECK: stem VOCAL del Deck A attivato');
  await stemBtn.click();
  await page.getByTestId('mixer4-tab-mixer').click();
  check((await page.getByTestId('mixer4-channels').count()) === 1, '4-DECK: tab MIXER ripristina i 4 canali');

  /* ---------------- Libreria: Demo Loops, LOAD C, dettagli, ricerca, AI ---------------- */
  await page.getByTestId('library-section-demo').click();
  await page.waitForSelector('[data-testid="library-row"]', { timeout: 15000 });
  await page.waitForTimeout(500);
  const demoRows = await page.locator('[data-testid="library-row"]').count();
  check(demoRows > 0, 'Libreria: sezione Demo Loops genera i brani demo', demoRows);
  const loadCCount = await page.locator('[data-testid="lib-load-C"]').count();
  check(loadCCount === demoRows, 'Libreria 4-DECK: pulsante LOAD C su ogni riga', { loadCCount, demoRows });

  await page.locator('[data-testid="lib-load-C"]').first().click();
  await page.waitForFunction(
    () => document.querySelector('[data-testid="deck-C"]')?.getAttribute('data-loaded') === 'true',
    null,
    { timeout: 15000 },
  );
  const loadedTitle = (await page.getByTestId('deck-C-title').textContent()) ?? '';
  check(loadedTitle.length > 0 && !loadedTitle.includes('CARICA UN BRANO'), 'Libreria: LOAD C carica il brano sul Deck C', loadedTitle);
  check((await page.getByTestId('deck-C-play').count()) === 1, 'Deck C: trasporto PLAY presente dopo il caricamento');

  await page.locator('[data-testid="library-row"]').first().click();
  await page.waitForTimeout(200);
  const detailsText = await page.getByTestId('details-cover').innerText();
  check(
    detailsText.includes('DETTAGLI & COVER ART') && detailsText.includes('DECK C'),
    'DETTAGLI & COVER ART: brano selezionato e badge DECK C',
    detailsText.replace(/\n/g, ' | ').slice(0, 140),
  );

  await page.getByTestId('library-ai-prompt').fill('House 125 BPM');
  await page.getByTestId('library-create-set').click();
  await page.waitForTimeout(250);
  const libText = await page.getByTestId('library').innerText();
  check(/Libreria vuota|carica prima/.test(libText), 'AI Prompt + CREA SET: errore coerente con libreria locale vuota');

  await page.getByTestId('library-search').fill('zzzz-nessun-brano');
  await page.waitForTimeout(200);
  check((await page.locator('[data-testid="library-row"]').count()) === 0, 'Ricerca libreria: filtro applicato (0 risultati)');
  await page.getByTestId('library-search').fill('');
  await page.waitForTimeout(200);
  check((await page.locator('[data-testid="library-row"]').count()) === demoRows, 'Ricerca libreria: reset ripristina le righe');

  /* ---------------- Ritorno a 2-DECK ---------------- */
  await page.getByTestId('layout-2').click();
  await page.waitForSelector('[data-testid="mixer-2ch"]', { timeout: 5000 });
  await page.waitForTimeout(400);
  const back = await snapshot(page);
  check(
    back.decks === 2 && back.mixer2 === 1 && back.mixer4 === 0 && back.mixer2Channels === 2 && back.waveLanes === '2' && back.libCols.join('') === 'AB',
    '2-DECK (ritorno): 2 deck + 2 canali + 2 corsie + LOAD A/B',
    { decks: back.decks, m2: back.mixer2, ch: back.mixer2Channels, lanes: back.waveLanes, cols: back.libCols },
  );
  check(back.docScrollW <= back.innerW && back.overflowing.length === 0, '2-DECK (ritorno): nessun overflow', back.overflowing);

  /* ---------------- Persistenza layout dopo reload ---------------- */
  await page.getByTestId('layout-4').click();
  await page.waitForSelector('[data-testid="mixer-4ch"]', { timeout: 5000 });
  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.waitForSelector('[data-testid="pro-console"]', { timeout: 20000 });
  await page.waitForTimeout(700);
  const persisted = await snapshot(page);
  check(persisted.layout === '4-DECK' && persisted.decks === 4 && persisted.mixer4 === 1, 'Persistenza: il layout 4-DECK sopravvive al reload', persisted.layout);

  check(errors.length === 0, 'Zero errori console / pageerror / rete', errors.slice(0, 8));
  await context.close();
}

(async () => {
  const { chromium } = loadPlaywright();
  const executablePath = browserExecutable();
  const browser = await chromium.launch({
    executablePath,
    headless: true,
    args: ['--autoplay-policy=no-user-gesture-required', '--mute-audio'],
  });
  try {
    for (const vp of VIEWPORTS) {
      await runViewport(browser, vp);
    }
  } finally {
    await browser.close();
  }
  console.log(`\n==== ${failures === 0 ? 'E2E PASS' : `E2E FAIL (${failures} controlli falliti)`} ====`);
  process.exit(failures === 0 ? 0 : 1);
})().catch((e) => {
  console.error('E2E errore fatale:', e);
  process.exit(2);
});
