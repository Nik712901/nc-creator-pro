// Entrypoint legacy mantenuto per compatibilità.
// L'ingresso ufficiale è `electron/main.cjs` (hardened: DevTools disabilitati in
// produzione, navigazione ristretta, preload con contesto isolato).
// Questo file inoltra al medesimo processo per evitare due implementazioni.
import './main.cjs';
