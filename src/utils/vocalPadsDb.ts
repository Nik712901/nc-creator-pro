/**
 * Persistenza dei vocali caricati (.mp3/.wav) in IndexedDB.
 * Il Blob originale viene salvato: al riavvio dell'app i pad vengono
 * ricostruiti senza perdere il file caricato dall'utente.
 */

const DB_NAME = 'nc-creator-vocal-pads';
const DB_VERSION = 1;
const STORE = 'pads';

export interface StoredVocalPad {
  index: number;
  name: string;
  sampleBpm: number;
  mimeType: string;
  blob: Blob;
  updatedAt: number;
}

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB non disponibile'));
      return;
    }
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE)) {
        db.createObjectStore(STORE, { keyPath: 'index' });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error('Apertura IndexedDB fallita'));
  });
}

export async function saveVocalPad(pad: StoredVocalPad): Promise<void> {
  const db = await openDatabase();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE, 'readwrite');
    tx.objectStore(STORE).put(pad);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error ?? new Error('Salvataggio vocale fallito'));
  });
  db.close();
}

export async function listVocalPads(): Promise<StoredVocalPad[]> {
  const db = await openDatabase();
  const result = await new Promise<StoredVocalPad[]>((resolve, reject) => {
    const tx = db.transaction(STORE, 'readonly');
    const request = tx.objectStore(STORE).getAll();
    request.onsuccess = () => resolve((request.result ?? []) as StoredVocalPad[]);
    request.onerror = () => reject(request.error ?? new Error('Lettura vocali fallita'));
  });
  db.close();
  return result;
}

export async function deleteVocalPad(index: number): Promise<void> {
  const db = await openDatabase();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE, 'readwrite');
    tx.objectStore(STORE).delete(index);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error ?? new Error('Rimozione vocale fallita'));
  });
  db.close();
}
