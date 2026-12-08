import TouchSettingsPanel from './TouchSettingsPanel';

/**
 * Impostazioni v2.0: le stesse pagine intere con ← Indietro su TUTTE le
 * piattaforme (PC, iPad/Web, Android APK). Ogni sezione apre la propria
 * pagina dedicata: Generale, Suono, Automix, Libreria, Hardware, Lingua,
 * Licenza, Privacy.
 */
export default function SettingsPanel() {
  return <TouchSettingsPanel />;
}
