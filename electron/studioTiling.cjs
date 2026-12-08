'use strict';

/**
 * Studio Window Tiling Manager — matematica pura, deterministica.
 *
 * Tutte le coordinate sono calcolate dentro `workArea` (x, y, width, height)
 * restituito da `screen.getPrimaryDisplay().workArea`. Nessuna finestra può
 * uscire dai bordi: ogni rettangolo viene ritagliato sull'area utile.
 *
 * Regole:
 * - 0 moduli  -> la finestra principale occupa tutta l'area centrale.
 * - 1..3      -> principale a sinistra, moduli impilati in colonna a destra.
 * - 4..5      -> principale a sinistra, moduli in griglia 2 colonne a destra
 *                (solo se la larghezza lo consente, altrimenti colonna singola).
 * - Schermi stretti (< 1000px) -> principale in alto, moduli in basso.
 */

const GAP = 12;
const OUTER_MARGIN = 8;
const MAIN_MIN_WIDTH = 600;
const MAIN_MIN_HEIGHT = 480;
const MODULE_MIN_WIDTH = 220;
const MODULE_MIN_HEIGHT = 120;

function clamp(value, min, max) {
  if (max < min) return min;
  return Math.min(max, Math.max(min, value));
}

function roundRect(rect) {
  return {
    x: Math.round(rect.x),
    y: Math.round(rect.y),
    width: Math.round(rect.width),
    height: Math.round(rect.height),
  };
}

/** Ritaglia un rettangolo dentro l'area utile: zero sbavature fuori schermo. */
function clampRectToArea(rect, area) {
  const x = clamp(rect.x, area.x, area.x + area.width - 1);
  const y = clamp(rect.y, area.y, area.y + area.height - 1);
  const width = clamp(rect.width, 1, area.x + area.width - x);
  const height = clamp(rect.height, 1, area.y + area.height - y);
  return roundRect({ x, y, width, height });
}

/** Area utile interna, con margine esterno uniforme. */
function insetArea(workArea) {
  const x = Math.round(workArea.x + OUTER_MARGIN);
  const y = Math.round(workArea.y + OUTER_MARGIN);
  const width = Math.max(1, Math.round(workArea.width - OUTER_MARGIN * 2));
  const height = Math.max(1, Math.round(workArea.height - OUTER_MARGIN * 2));
  return { x, y, width, height };
}

/**
 * Calcola il layout completo.
 * @param {{x:number,y:number,width:number,height:number}} workArea
 * @param {number} moduleCount numero di finestre modulo aperte (0..5)
 * @returns {{main: {x:number,y:number,width:number,height:number}, modules: Array<{x:number,y:number,width:number,height:number}>}}
 */
function computeStudioLayout(workArea, moduleCount) {
  const area = insetArea(workArea);
  const count = clamp(Math.floor(Number(moduleCount) || 0), 0, 5);

  if (count === 0) {
    return { main: roundRect(area), modules: [] };
  }

  // Schermi stretti: split verticale (principale sopra, moduli sotto).
  if (area.width < 1000) {
    return computeVerticalLayout(area, count);
  }

  return computeHorizontalLayout(area, count);
}

function computeHorizontalLayout(area, count) {
  // 4/5 moduli entrano in 2 colonne solo se c'è spazio reale per main + moduli.
  const canUseTwoColumns =
    count >= 4 &&
    area.width >= MAIN_MIN_WIDTH + GAP + MODULE_MIN_WIDTH * 2 + GAP;
  const columns = canUseTwoColumns ? 2 : 1;
  const rows = Math.ceil(count / columns);

  const ratio = count === 1 ? 0.34 : count === 2 ? 0.36 : count === 3 ? 0.4 : 0.48;
  const minRight = columns === 1 ? MODULE_MIN_WIDTH : MODULE_MIN_WIDTH * 2 + GAP;
  const maxRight = Math.max(minRight, area.width - MAIN_MIN_WIDTH - GAP);
  let rightWidth = clamp(Math.round(area.width * ratio), minRight, maxRight);
  let mainWidth = area.width - rightWidth - GAP;

  // Garanzia matematica: la principale non scende sotto la sua larghezza minima
  // (se lo schermo lo permette), poi il pannello moduli si adatta.
  if (mainWidth < MAIN_MIN_WIDTH) {
    mainWidth = Math.min(MAIN_MIN_WIDTH, area.width - GAP - minRight);
    rightWidth = area.width - mainWidth - GAP;
  }
  mainWidth = Math.max(1, mainWidth);
  rightWidth = Math.max(1, rightWidth);

  const main = { x: area.x, y: area.y, width: mainWidth, height: area.height };
  const rightX = area.x + mainWidth + GAP;
  const cellWidth = Math.floor((rightWidth - (columns - 1) * GAP) / columns);
  const cellHeight = Math.floor((area.height - (rows - 1) * GAP) / rows);

  const modules = [];
  for (let index = 0; index < count; index += 1) {
    const column = index % columns;
    const row = Math.floor(index / columns);
    modules.push(
      clampRectToArea(
        {
          x: rightX + column * (cellWidth + GAP),
          y: area.y + row * (cellHeight + GAP),
          width: cellWidth,
          height: cellHeight,
        },
        area,
      ),
    );
  }

  return { main: clampRectToArea(main, area), modules };
}

function computeVerticalLayout(area, count) {
  // Principale sopra, moduli sotto in 2/3 colonne.
  const columns = count <= 2 ? count : count <= 4 ? 2 : 3;
  const rows = Math.ceil(count / columns);
  const minBandHeight = MODULE_MIN_HEIGHT * rows + GAP * (rows - 1);
  const maxMainHeight = Math.max(1, area.height - GAP - minBandHeight);
  const mainHeight = clamp(
    Math.round(area.height * 0.6),
    Math.min(MAIN_MIN_HEIGHT, maxMainHeight),
    maxMainHeight,
  );
  const bandY = area.y + mainHeight + GAP;
  const bandHeight = Math.max(1, area.height - mainHeight - GAP);
  const cellWidth = Math.floor((area.width - (columns - 1) * GAP) / columns);
  const cellHeight = Math.floor((bandHeight - (rows - 1) * GAP) / rows);

  const main = { x: area.x, y: area.y, width: area.width, height: mainHeight };
  const modules = [];
  for (let index = 0; index < count; index += 1) {
    const column = index % columns;
    const row = Math.floor(index / columns);
    modules.push(
      clampRectToArea(
        {
          x: area.x + column * (cellWidth + GAP),
          y: bandY + row * (cellHeight + GAP),
          width: cellWidth,
          height: cellHeight,
        },
        area,
      ),
    );
  }

  return { main: clampRectToArea(main, area), modules };
}

module.exports = {
  GAP,
  OUTER_MARGIN,
  MAIN_MIN_WIDTH,
  MAIN_MIN_HEIGHT,
  MODULE_MIN_WIDTH,
  MODULE_MIN_HEIGHT,
  computeStudioLayout,
  clampRectToArea,
};
