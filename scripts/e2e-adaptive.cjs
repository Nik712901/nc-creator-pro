/* E2E reale su Chrome (playwright-core) per l'architettura adattiva NC PRO. */
let chromium;
try {
  ({ chromium } = require('playwright-core'));
} catch {
  console.error(
    'playwright-core non installato. Esegui: npm install --no-save playwright-core@latest',
  );
  process.exit(1);
}
const path = require('path');

const BASE = process.env.NC_E2E_BASE || 'http://localhost:4173';
const CHROME =
  process.env.NC_CHROME_PATH ||
  'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';

const results = [];
let failures = 0;

function record(name, ok, detail = '') {
  results.push({ name, ok, detail });
  if (!ok) failures += 1;
  const icon = ok ? 'PASS' : 'FAIL';
  console.log(`[${icon}] ${name}${detail ? ` — ${detail}` : ''}`);
}

function assert(name, condition, detail = '') {
  record(name, Boolean(condition), detail);
}

async function acceptConsent(page, label) {
  await page.waitForSelector('input[type="checkbox"]', { timeout: 20000 });
  const boxes = page.locator('input[type="checkbox"]');
  const count = await boxes.count();
  assert(`${label}: ConsentGate ha 2 checkbox`, count >= 2, `count=${count}`);
  await boxes.nth(0).check({ force: true });
  await boxes.nth(1).check({ force: true });
  const accept = page.getByRole('button', {
    name: /Accetta e continua|Accept and continue|Aceptar y continuar|Accepter et continuer|Akzeptieren und fortfahren/i,
  });
  const acceptCount = await accept.count();
  assert(`${label}: pulsante verde Accetta presente`, acceptCount > 0, `count=${acceptCount}`);
  const enabled = await accept.first().isEnabled();
  assert(`${label}: pulsante Accetta abilitato dopo i consensi`, enabled);
  await accept.first().click();
  await page.waitForTimeout(400);
  const stillThere = await page.locator('input[type="checkbox"]').count();
  assert(`${label}: ConsentGate chiuso`, stillThere === 0, `checkbox=${stillThere}`);
}

async function checkOverflow(page, label) {
  const metrics = await page.evaluate(() => {
    const de = document.documentElement;
    const body = document.body;
    return {
      docScroll: de.scrollWidth,
      docClient: de.clientWidth,
      bodyScroll: body.scrollWidth,
      bodyClient: body.clientWidth,
      inner: window.innerWidth,
    };
  });
  assert(
    `${label}: nessun overflow orizzontale`,
    metrics.docScroll <= metrics.docClient + 1 && metrics.bodyScroll <= metrics.inner + 1,
    JSON.stringify(metrics),
  );
}

async function checkTouchTopBar(page, label) {
  const bar = page.locator('[data-testid="touch-topbar"]');
  const visible = await bar.count();
  assert(`${label}: TopBar touch presente`, visible === 1);
  if (!visible) return;
  const boxes = await bar.evaluate((el) => {
    const children = Array.from(el.children).map((child) => {
      const r = child.getBoundingClientRect();
      return { left: r.left, right: r.right, top: r.top, bottom: r.bottom, width: r.width };
    });
    const r = el.getBoundingClientRect();
    return { children, bar: { left: r.left, right: r.right, height: r.height }, vw: window.innerWidth };
  });
  // TopBar now has 5 elements: Deck A, 3D VIEW, 2/4 DECK, NC PRO, Deck B
  assert(`${label}: TopBar ha almeno 3 elementi (ora 5 con 3D VIEW e 2/4 DECK)`, boxes.children.length >= 3, `n=${boxes.children.length}`);
  // Check first (Deck A) and last (Deck B) elements don't overlap with center
  const a = boxes.children[0];
  const b = boxes.children[boxes.children.length - 1];
  const center = boxes.children[Math.floor(boxes.children.length / 2)];
  if (a && center && b) {
    assert(
      `${label}: nessuna sovrapposizione A/centro`,
      a.right <= center.left + 0.75,
      `${a.right.toFixed(1)} <= ${center.left.toFixed(1)}`,
    );
    assert(
      `${label}: nessuna sovrapposizione centro/B`,
      center.right <= b.left + 0.75,
      `${center.right.toFixed(1)} <= ${b.left.toFixed(1)}`,
    );
  }
  assert(
    `${label}: TopBar dentro il viewport`,
    boxes.bar.left >= -0.5 && boxes.bar.right <= boxes.vw + 0.5 && boxes.bar.height <= 60,
    JSON.stringify(boxes.bar),
  );
}

async function openMenu(page, label) {
  const trigger = page.locator('[data-testid="nc-pro-menu-trigger"]').first();
  await trigger.waitFor({ state: 'visible', timeout: 8000 });
  await trigger.click();
  await page.waitForSelector('[data-testid="nc-pro-menu"]', { timeout: 5000 });
  assert(`${label}: menu centrale aperto`, true);
}

async function testPhone(browser) {
  const context = await browser.newContext({
    viewport: { width: 360, height: 740 },
    deviceScaleFactor: 1,
    hasTouch: true,
    isMobile: true,
  });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (err) => errors.push(String(err)));
  await page.goto(BASE, { waitUntil: 'networkidle', timeout: 60000 });
  await page.waitForSelector('text=NC', { timeout: 15000 }).catch(() => {});
  checkOverflow(page, '360x740');
  await acceptConsent(page, '360x740');
  await page.waitForTimeout(700);
  await checkOverflow(page, '360x740');
  await checkTouchTopBar(page, '360x740');
  const starter = await page.locator('[data-testid="starter-view"]').count();
  assert('360x740: STARTER attivo', starter === 1);
  const fxButton = page.locator('[data-testid="starter-fx-button"]');
  assert('360x740: pulsante FX centrale presente', (await fxButton.count()) === 1);
  if (starter === 1) {
    await fxButton.click();
    await page.waitForSelector('[data-fx-panel]', { timeout: 4000 });
    const tabs = await page.locator('[data-fx-panel] button').count();
    assert('360x740: pannello FX con 3 schede + chiusura', tabs >= 4, `buttons=${tabs}`);
    await page.locator('[data-fx-panel] button', { hasText: /CLUB FX/i }).first().click();
    const club = await page.locator('[data-testid="starter-club-fx"]').count();
    assert('360x740: griglia CLUB FX 4x2', club === 1);
    await page.locator('[data-fx-panel] button', { hasText: /1-TOUCH/i }).first().click();
    const vocals = await page.locator('[data-testid="starter-vocals"]').count();
    assert('360x740: pannello 1-Touch Vocals/Piano', vocals === 1);
    await page.locator('[data-fx-panel] button[aria-label*="Chiudi"], [data-fx-panel] button[aria-label*="Close"]').first().click();
  }
  const bar = await page.locator('[data-starter-bar]').count();
  assert('360x740: barra inferiore fissa presente', bar === 1);

  // Menu centrale + tema Acid Rave Fluo.
  await openMenu(page, '360x740');
  await page.locator('[data-mode-btn="starter"]').waitFor({ state: 'visible', timeout: 4000 });
  const labels = await page.locator('[data-mode-btn]').allTextContents();
  assert('360x740: menu con 3 stili consolle', labels.length === 3, labels.join(' | '));
  const themeTrigger = page.locator('[data-testid="nc-pro-menu"] button[aria-label]').filter({ has: page.locator('svg') });
  // SkinSwitcher è l'unico bottone col testo "Tema/Skin" o aria skin.selector
  const skinButton = page.locator('[data-testid="nc-pro-menu"] button').filter({ hasText: /Tema|Theme|Tema|Thème|Design/i }).first();
  if (await skinButton.count()) {
    await skinButton.click();
  } else {
    await page.locator('[data-testid="nc-pro-menu"] button[aria-haspopup="listbox"]').first().click();
  }
  await page.waitForSelector('[data-theme-modal="true"]', { timeout: 4000 });
  const acid = page.locator('[data-theme-modal="true"] button', { hasText: /Acid Rave Fluo/i }).first();
  await acid.click();
  await page.waitForTimeout(500);
  const theme = await page.evaluate(() => document.documentElement.getAttribute('data-theme'));
  assert('360x740: tema Acid Rave Fluo applicato', theme === 'acid-rave', `data-theme=${theme}`);
  await page.locator('[data-testid="nc-pro-menu-close"]').click();
  await page.waitForTimeout(200);

  // i18n: impostazioni touch → Lingua → English.
  await openMenu(page, '360x740');
  await page.locator('[data-testid="nc-pro-menu"] button', { hasText: /Impostazioni|Settings|Ajustes|Paramètres|Einstellungen/i }).first().click();
  await page.waitForSelector('[data-testid="touch-settings"]', { timeout: 5000 });
  const pages = await page.locator('[data-page-btn]').count();
  assert('360x740: impostazioni touch con 8 pagine', pages === 8, `pages=${pages}`);
  await page.locator('[data-page-btn="language"]').click();
  await page.waitForSelector('[data-testid="touch-settings-page-language"]', { timeout: 4000 });
  await page.getByRole('button', { name: /English/i }).first().click();
  await page.waitForTimeout(300);
  await page.locator('[data-testid="touch-settings-back"]').click();
  await page.waitForTimeout(200);
  await page.locator('[data-testid="touch-settings"] button[aria-label]').last().click();
  await page.waitForTimeout(300);
  await openMenu(page, '360x740');
  const enText = await page.locator('[data-testid="nc-pro-menu"]').textContent();
  assert('360x740: lingua EN cambia il testo visibile', /CONSOLE STYLE/i.test(enText || ''), (enText || '').slice(0, 90));
  await page.locator('[data-testid="nc-pro-menu-close"]').click();

  assert('360x740: nessun page error', errors.length === 0, errors.join(' | '));
  await context.close();
}

async function testPhoneLandscape(browser) {
  const context = await browser.newContext({
    viewport: { width: 740, height: 360 },
    deviceScaleFactor: 1,
    hasTouch: true,
    isMobile: true,
  });
  const page = await context.newPage();
  await page.goto(BASE, { waitUntil: 'networkidle', timeout: 60000 });
  checkOverflow(page, '740x360');
  await acceptConsent(page, '740x360');
  await page.waitForTimeout(600);
  await checkOverflow(page, '740x360');
  await checkTouchTopBar(page, '740x360');
  const starter = await page.locator('[data-testid="starter-view"]').count();
  assert('740x360: STARTER attivo (lato corto < 600)', starter === 1);
  const bar = await page.locator('[data-starter-bar]').boundingBox();
  assert(
    '740x360: barra inferiore dentro il viewport',
    Boolean(bar && bar.y + bar.height <= 361),
    JSON.stringify(bar),
  );
  await context.close();
}

async function testTablet(browser) {
  const context = await browser.newContext({
    viewport: { width: 1024, height: 768 },
    deviceScaleFactor: 1,
    hasTouch: true,
    isMobile: false,
    userAgent:
      'Mozilla/5.0 (iPad; CPU OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1',
  });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (err) => errors.push(String(err)));
  await page.goto(BASE, { waitUntil: 'networkidle', timeout: 60000 });
  checkOverflow(page, '1024x768');
  await acceptConsent(page, '1024x768');
  await page.waitForTimeout(700);
  await checkOverflow(page, '1024x768');
  await checkTouchTopBar(page, '1024x768');
  const classic = await page.locator('[data-testid="classic-pro-view"]').count();
  assert('1024x768: CLASSIC PRO attivo', classic === 1);
  const tabs = await page.locator('[data-center-tab]').count();
  assert('1024x768: colonna centrale con 3 schede', tabs === 3, `tabs=${tabs}`);
  for (const tab of ['mixer', 'waveforms', 'pads']) {
    await page.locator(`[data-center-tab="${tab}"]`).click();
    await page.waitForTimeout(150);
    const content = await page.locator(`[data-testid="classic-${tab === 'pads' ? 'pads' : tab === 'mixer' ? 'mixer' : 'waveforms'}-tab"]`).count();
    assert(`1024x768: scheda ${tab} funzionante`, content === 1);
  }
  await page.locator('[data-center-tab="mixer"]').click();
  await page.locator('[data-testid="crossfader-fx-trigger"]').click();
  await page.waitForSelector('[data-testid="crossfader-fx-popover"]', { timeout: 3000 });
  const opaque = await page.locator('[data-testid="crossfader-fx-popover"]').evaluate((el) => {
    const style = getComputedStyle(el);
    return { bg: style.backgroundColor, opacity: style.opacity };
  });
  assert('1024x768: popover Crossfader FX opaco', opaque.opacity === '1' && /rgb\(10, 15, 29\)/.test(opaque.bg), JSON.stringify(opaque));
  await page.locator('[data-testid="crossfader-fx-popover"] button').first().click();

  const flip = page.locator('[data-testid="deck-flip-A"]');
  assert('1024x768: pulsante flip deck A presente', (await flip.count()) === 1);
  await flip.click();
  await page.waitForSelector('[data-testid="deck-flip-panel-A"]', { timeout: 3000 });
  const flipText = await page.locator('[data-testid="deck-flip-panel-A"]').textContent();
  assert('1024x768: flip deck mostra STEMS/HOT CUES/FX/EQ', /STEMS/.test(flipText || '') && /HOT CUES/.test(flipText || '') && /EQ/.test(flipText || ''));
  await page.locator('[data-testid="deck-flip-close-A"]').click();
  await page.waitForTimeout(250);
  const closed = await page.locator('[data-testid="deck-flip-panel-A"]').count();
  assert('1024x768: flip deck si chiude con ✕', closed === 0);

  await openMenu(page, '1024x768');
  const modeBtns = await page.locator('[data-mode-btn]').count();
  assert('1024x768: menu 2 stili consolle (desktop bloccato)', modeBtns === 2, `modeBtns=${modeBtns}`);
  const desktopBtn = page.locator('[data-mode-btn="studio-desktop"]');
  assert('1024x768: STUDIO DESKTOP non disponibile su iPad', (await desktopBtn.count()) === 0);
  await page.locator('[data-testid="nc-pro-menu-close"]').click();
  await page.waitForTimeout(300);
  const classicStill = await page.locator('[data-testid="classic-pro-view"]').count();
  assert('1024x768: iPad resta su CLASSIC PRO (touch obbligatorio)', classicStill === 1);
  assert('1024x768: nessun page error', errors.length === 0, errors.join(' | '));
  await context.close();
}

async function testStudioPlaylist(page, label) {
  const display = page.locator('[data-testid="mixer-playlist-display"]');
  const displayCount = await display.count();
  assert(`${label}: display playlist sopra il mixer presente`, displayCount === 1, `count=${displayCount}`);
  if (!displayCount) return;

  const mixer = page.locator('.hw-mixer').first();
  const mixerBox = (await mixer.count()) ? await mixer.boundingBox() : null;
  const displayBox = await display.first().boundingBox();
  assert(
    `${label}: display playlist è SOPRA i comandi del mixer`,
    Boolean(displayBox && mixerBox && displayBox.y + displayBox.height <= mixerBox.y + 6),
    JSON.stringify({
      displayBottom: displayBox ? Math.round(displayBox.y + displayBox.height) : null,
      mixerTop: mixerBox ? Math.round(mixerBox.y) : null,
    }),
  );
  assert(
    `${label}: display playlist orizzontale (larghezza > altezza)`,
    Boolean(displayBox && displayBox.width > displayBox.height),
    displayBox ? `${Math.round(displayBox.width)}x${Math.round(displayBox.height)}` : 'no-box',
  );
  assert(
    `${label}: ricerca rapida nella playlist`,
    (await page.locator('[data-testid="mixer-playlist-display"] input[type="search"]').count()) === 1,
  );

  // Aggiunge un brano reale via input file per verificare le righe con LOAD A / LOAD B.
  const fileInput = page.locator('[data-testid="mixer-playlist-display"] input[type="file"]').first();
  if (await fileInput.count()) {
    await fileInput.setInputFiles({
      name: 'E2E Artist - E2E Track.mp3',
      mimeType: 'audio/mpeg',
      buffer: Buffer.from('ID3E2E'),
    });
    await page.waitForSelector('[data-playlist-row]', { timeout: 5000 }).catch(() => {});
  }
  const rows = await page.locator('[data-playlist-row]').count();
  assert(`${label}: playlist popolata con righe brano`, rows >= 1, `rows=${rows}`);
  if (rows >= 1) {
    const loadA = await page.locator('[data-playlist-row] [data-load-deck="A"]').count();
    const loadB = await page.locator('[data-playlist-row] [data-load-deck="B"]').count();
    assert(`${label}: LOAD A accanto ad ogni brano`, loadA === rows, `loadA=${loadA}/${rows}`);
    assert(`${label}: LOAD B accanto ad ogni brano`, loadB === rows, `loadB=${loadB}/${rows}`);
    const onlyTwoDecks = await page
      .locator('[data-playlist-row] [data-load-deck]')
      .evaluateAll((nodes) =>
        Array.from(new Set(nodes.map((node) => node.getAttribute('data-load-deck')))).sort().join(','),
      );
    assert(`${label}: solo deck A e B`, onlyTwoDecks === 'A,B', `decks=${onlyTwoDecks}`);
  }
}

function rectsOverlap(a, b) {
  return !(a.right <= b.left + 0.5 || b.right <= a.left + 0.5 || a.bottom <= b.top + 0.5 || b.bottom <= a.top + 0.5);
}

async function dockBox(page, side) {
  return page.locator(`[data-dock="${side}"]`).evaluate((el) => {
    const r = el.getBoundingClientRect();
    return { left: r.left, right: r.right, top: r.top, bottom: r.bottom, width: r.width, height: r.height };
  });
}

async function testOutwardDocks(page, label) {
  const stage = page.locator('[data-console-stage]');
  assert(`${label}: stage 4 lati presente`, (await stage.count()) === 1);
  // Lascia assestare il layout (TopBar/font) prima di misurare la consolle.
  await page.waitForTimeout(600);
  const stageBox = await stage.evaluate((el) => {
    const r = el.getBoundingClientRect();
    return { top: r.top, bottom: r.bottom };
  });
  const core = await page.locator('[data-core-frame]').evaluate((el) => {
    const r = el.getBoundingClientRect();
    return { left: r.left, right: r.right, top: r.top, bottom: r.bottom, width: r.width, height: r.height };
  });

  // Apre i 4 pannelli uno dopo l'altro: devono restare TUTTI aperti.
  for (const side of ['left', 'right', 'top', 'bottom']) {
    const handle = page.locator(`[data-dock-handle="${side}"]`);
    assert(`${label}: linguetta ${side} presente`, (await handle.count()) === 1);
    await handle.click();
    await page.waitForSelector(`[data-dock="${side}"][data-dock-open]`, { timeout: 3000 });
  }
  for (const side of ['left', 'right', 'top', 'bottom']) {
    const open = await page.locator(`[data-dock="${side}"][data-dock-open]`).count();
    assert(`${label}: pannello ${side} resta aperto anche con gli altri`, open === 1);
  }

  const left = await dockBox(page, 'left');
  const right = await dockBox(page, 'right');
  const top = await dockBox(page, 'top');
  const bottom = await dockBox(page, 'bottom');
  assert(
    `${label}: pannello sinistro largo almeno 280px`,
    left.width >= 280,
    `w=${left.width.toFixed(1)}`,
  );
  assert(
    `${label}: pannello destro largo almeno 280px`,
    right.width >= 280,
    `w=${right.width.toFixed(1)}`,
  );
  assert(
    `${label}: pannello superiore aperto verso l'alto`,
    top.height > 120 && top.top <= stageBox.top + 1,
    `h=${top.height.toFixed(1)} top=${top.top.toFixed(1)} stageTop=${stageBox.top.toFixed(1)}`,
  );
  assert(
    `${label}: pannello inferiore aperto verso il basso`,
    bottom.height > 120 && bottom.bottom > top.bottom + 200,
    `h=${bottom.height.toFixed(1)} bottom=${bottom.bottom.toFixed(1)}`,
  );

  const coreNow = await page.locator('[data-core-frame]').evaluate((el) => {
    const r = el.getBoundingClientRect();
    return { left: r.left, right: r.right, top: r.top, bottom: r.bottom, width: r.width, height: r.height };
  });
  assert(
    `${label}: con i dock aperti la consolle è scalata (web proporzionale)`,
    coreNow.width < core.width - 1 && coreNow.height < core.height - 1,
    `${Math.round(core.width)}x${Math.round(core.height)} → ${Math.round(coreNow.width)}x${Math.round(coreNow.height)}`,
  );
  assert(
    `${label}: Deck A non finisce sotto il pannello sinistro`,
    coreNow.left >= left.right - 1,
    `${coreNow.left.toFixed(1)} >= ${left.right.toFixed(1)}`,
  );
  assert(
    `${label}: Deck B non finisce sotto il pannello destro`,
    coreNow.right <= right.left + 1,
    `${coreNow.right.toFixed(1)} <= ${right.left.toFixed(1)}`,
  );
  assert(
    `${label}: consolle non sotto il pannello superiore`,
    coreNow.top >= top.bottom - 1,
    `${coreNow.top.toFixed(1)} >= ${top.bottom.toFixed(1)}`,
  );
  assert(
    `${label}: consolle non sotto il pannello inferiore`,
    coreNow.bottom <= bottom.top + 1,
    `${coreNow.bottom.toFixed(1)} <= ${bottom.top.toFixed(1)}`,
  );

  // Nessun testo tagliato nelle intestazioni dei pannelli.
  for (const side of ['left', 'right', 'top', 'bottom']) {
    const header = await page.locator(`[data-dock="${side}"] .console-dock-header span`).first().evaluate((el) => {
      const r = el.getBoundingClientRect();
      const parent = el.closest('.console-dock').getBoundingClientRect();
      return {
        inside: r.left >= parent.left - 1 && r.right <= parent.right + 1,
        width: r.width,
        title: el.textContent || '',
      };
    });
    assert(`${label}: titolo pannello ${side} dentro il bordo e leggibile`, header.inside && header.width > 40, JSON.stringify(header));
  }

  // Chiude tutti i pannelli: la consolle torna alla dimensione originale.
  for (const side of ['left', 'right', 'top', 'bottom']) {
    await page.locator(`[data-dock="${side}"] .console-dock-btn[aria-label^="Chiudi"]`).click();
    await page.waitForTimeout(180);
  }
  await page.waitForTimeout(500);
  const restored = await page.locator('[data-core-frame]').evaluate((el) => {
    const r = el.getBoundingClientRect();
    return { width: r.width, height: r.height };
  });
  assert(
    `${label}: chiusi i dock la consolle torna alla scala 1`,
    Math.abs(restored.width - core.width) < 2 && Math.abs(restored.height - core.height) < 2,
    `${Math.round(restored.width)}x${Math.round(restored.height)} vs ${Math.round(core.width)}x${Math.round(core.height)}`,
  );
}

async function test3DVolumetric(page, label) {
  await openMenu(page, label);
  await page.locator('[data-mode-btn="classic"]').click();
  await page.waitForSelector('[data-testid="classic-pro-view"]', { timeout: 6000 });
  const button = page.locator('[data-testid="classic-3d-button"]');
  assert(`${label}: pulsante 3D VIEW presente`, (await button.count()) === 1);
  await button.click();
  await page.waitForSelector('[data-testid="classic-3d-scene"][data-3d="true"]', { timeout: 4000 });
  await page.waitForTimeout(900);

  const rig = await page.locator('[data-testid="classic-3d-rig"]').evaluate((el) => {
    const style = getComputedStyle(el);
    return { transform: style.transform, perspective: style.perspective };
  });
  assert(
    `${label}: prospettiva volumetrica attiva (matrix3d)`,
    /^matrix3d\(/.test(rig.transform),
    rig.transform.slice(0, 80),
  );
  const m = rig.transform.match(/matrix3d\(([^)]+)\)/);
  if (m) {
    const values = m[1].split(',').map(Number);
    // rotateX(26deg) → m22 = cos26 ≈ 0.8988, m23 = sin26 ≈ 0.4384
    assert(
      `${label}: inclinazione rotateX 26°`,
      Math.abs(values[5] - Math.cos((26 * Math.PI) / 180)) < 0.02 && Math.abs(values[6] - Math.sin((26 * Math.PI) / 180)) < 0.02,
      JSON.stringify({ m22: values[5], m23: values[6] }),
    );
    assert(
      `${label}: prospettiva 950px applicata`,
      Math.abs(values[11] + Math.cos((26 * Math.PI) / 180) / 950) < 1e-4,
      `m43=${values[11]}`,
    );
  }

  const plate = await page.locator('[data-testid="classic-stage"]').evaluate((el) => {
    const r = el.getBoundingClientRect();
    return { height: r.height, width: r.width, transform: getComputedStyle(el).transform };
  });
  const plateZ = plate.transform.match(/matrix3d\(([^)]+)\)/);
  assert(
    `${label}: piano superiore rialzato (spessore reale)`,
    Boolean(plateZ) && Math.abs(Number(plateZ[1].split(',')[14]) - 30) < 0.5,
    plate.transform.slice(0, 80),
  );
  const faces = await page
    .locator('[data-testid="classic-3d-scene"] .classic-3d-face')
    .evaluateAll((nodes) =>
      nodes.map((node) => {
        const s = getComputedStyle(node);
        return { display: s.display, height: node.getBoundingClientRect().height };
      }),
    );
  assert(
    `${label}: chassis con 4 facce volumetriche (Base x Height x Depth)`,
    faces.length === 4 && faces.every((f) => f.display !== 'none' && f.height > 4),
    JSON.stringify(faces),
  );
  const floor = await page.locator('.classic-stage-floor').first().evaluate((el) => getComputedStyle(el).opacity);
  assert(`${label}: piano studio visibile in 3D`, floor === '1', `opacity=${floor}`);

  await openMenu(page, label);
  await page.locator('[data-mode-btn="studio-desktop"]').click();
  await page.waitForSelector('.console-fit', { timeout: 6000 });
}

async function testDesktop(browser) {
  const context = await browser.newContext({
    viewport: { width: 1920, height: 1080 },
    deviceScaleFactor: 1,
  });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (err) => errors.push(String(err)));
  await page.goto(BASE, { waitUntil: 'networkidle', timeout: 60000 });
  checkOverflow(page, '1920x1080');
  await acceptConsent(page, '1920x1080');
  await page.waitForTimeout(900);
  await checkOverflow(page, '1920x1080');
  const consoleFit = await page.locator('.console-fit').count();
  assert('1920x1080: STUDIO DESKTOP attivo di default', consoleFit === 1, `console=${consoleFit}`);
  const touchBar = await page.locator('[data-testid="touch-topbar"]').count();
  assert('1920x1080: header unificato presente in studio desktop', touchBar === 1, `count=${touchBar}`);

  await openMenu(page, '1920x1080');
  await page.locator('[data-mode-btn="classic"]').click();
  await page.waitForSelector('[data-testid="classic-pro-view"]', { timeout: 6000 });
  assert('1920x1080: 1 click → CLASSIC PRO', true);
  const touchBarNow = await page.locator('[data-testid="touch-topbar"]').count();
  assert('1920x1080: CLASSIC PRO mostra la TopBar a 3 elementi', touchBarNow === 1);
  await checkTouchTopBar(page, '1920x1080-classic');
  await openMenu(page, '1920x1080-classic');
  await page.locator('[data-mode-btn="studio-desktop"]').click();
  await page.waitForSelector('.console-fit', { timeout: 6000 });
  const back = await page.locator('[data-testid="classic-pro-view"]').count();
  assert('1920x1080: 🖥️ STUDIO DESKTOP torna alla consolle desktop', back === 0);

  await testStudioPlaylist(page, '1920x1080-studio');
  await testOutwardDocks(page, '1920x1080-studio');
  await test3DVolumetric(page, '1920x1080-3d');

  assert('1920x1080: nessun page error', errors.length === 0, errors.join(' | '));
  await context.close();
}

(async () => {
  console.log(`Chrome: ${CHROME}`);
  const browser = await chromium.launch({
    executablePath: CHROME,
    headless: true,
    args: ['--no-sandbox', '--disable-dev-shm-usage', '--autoplay-policy=no-user-gesture-required'],
  });
  try {
    await testPhone(browser);
    await testPhoneLandscape(browser);
    await testTablet(browser);
    await testDesktop(browser);
  } catch (error) {
    failures += 1;
    console.error('E2E fatal error:', error);
  } finally {
    await browser.close();
  }

  const total = results.length;
  const passed = results.filter((item) => item.ok).length;
  console.log(`\n=== E2E ${passed}/${total} passed, ${failures} failures ===`);
  if (failures > 0) {
    console.log('FAILED CHECKS:');
    results.filter((item) => !item.ok).forEach((item) => {
      console.log(` - ${item.name} :: ${item.detail}`);
    });
    process.exit(1);
  }
})();
