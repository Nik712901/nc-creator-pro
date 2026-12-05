import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { EULA_VERSION, PRIVACY_POLICY_VERSION } from '@/licensing/publicKey';
import { readJson, removeAllAppStorage, STORAGE_KEYS, writeJson } from '@/licensing/storage';

export interface ConsentStamp {
  accepted: boolean;
  version: string;
  acceptedAt: string | null;
  revokedAt: string | null;
}

export interface ConsentRecord {
  privacy: ConsentStamp;
  eula: ConsentStamp;
  updatedAt: string;
}

interface ConsentContextValue {
  record: ConsentRecord;
  hasAcceptedAll: boolean;
  needsConsent: boolean;
  acceptConsents: () => void;
  revokePrivacy: () => void;
  revokeEula: () => void;
  revokeAll: () => void;
  eraseLocalData: () => void;
}

const ConsentContext = createContext<ConsentContextValue | null>(null);

function emptyStamp(version: string): ConsentStamp {
  return { accepted: false, version, acceptedAt: null, revokedAt: null };
}

function emptyRecord(): ConsentRecord {
  return {
    privacy: emptyStamp(PRIVACY_POLICY_VERSION),
    eula: emptyStamp(EULA_VERSION),
    updatedAt: new Date().toISOString(),
  };
}

function loadRecord(): ConsentRecord {
  const stored = readJson<ConsentRecord>(STORAGE_KEYS.consents);
  if (!stored) return emptyRecord();
  return {
    privacy: {
      ...emptyStamp(PRIVACY_POLICY_VERSION),
      ...stored.privacy,
    },
    eula: {
      ...emptyStamp(EULA_VERSION),
      ...stored.eula,
    },
    updatedAt: stored.updatedAt ?? new Date().toISOString(),
  };
}

export function ConsentProvider({ children }: { children: ReactNode }) {
  const [record, setRecord] = useState<ConsentRecord>(() => loadRecord());

  const persist = useCallback((next: ConsentRecord) => {
    const stamped = { ...next, updatedAt: new Date().toISOString() };
    setRecord(stamped);
    writeJson(STORAGE_KEYS.consents, stamped);
  }, []);

  const acceptConsents = useCallback(() => {
    const now = new Date().toISOString();
    persist({
      privacy: {
        accepted: true,
        version: PRIVACY_POLICY_VERSION,
        acceptedAt: now,
        revokedAt: null,
      },
      eula: {
        accepted: true,
        version: EULA_VERSION,
        acceptedAt: now,
        revokedAt: null,
      },
      updatedAt: now,
    });
  }, [persist]);

  const revokePrivacy = useCallback(() => {
    persist({
      ...record,
      privacy: {
        accepted: false,
        version: PRIVACY_POLICY_VERSION,
        acceptedAt: record.privacy.acceptedAt,
        revokedAt: new Date().toISOString(),
      },
    });
  }, [persist, record]);

  const revokeEula = useCallback(() => {
    persist({
      ...record,
      eula: {
        accepted: false,
        version: EULA_VERSION,
        acceptedAt: record.eula.acceptedAt,
        revokedAt: new Date().toISOString(),
      },
    });
  }, [persist, record]);

  const revokeAll = useCallback(() => {
    const now = new Date().toISOString();
    persist({
      privacy: {
        accepted: false,
        version: PRIVACY_POLICY_VERSION,
        acceptedAt: record.privacy.acceptedAt,
        revokedAt: now,
      },
      eula: {
        accepted: false,
        version: EULA_VERSION,
        acceptedAt: record.eula.acceptedAt,
        revokedAt: now,
      },
      updatedAt: now,
    });
  }, [persist, record]);

  const eraseLocalData = useCallback(() => {
    removeAllAppStorage();
    setRecord(emptyRecord());
    window.setTimeout(() => window.location.reload(), 120);
  }, []);

  // Un consenso è valido solo se accettato E relativo alla versione corrente:
  // al cambio di versione di Privacy/EULA l'utente viene richiamato al gate.
  const hasAcceptedAll =
    record.privacy.accepted &&
    record.privacy.version === PRIVACY_POLICY_VERSION &&
    record.eula.accepted &&
    record.eula.version === EULA_VERSION;

  const value = useMemo<ConsentContextValue>(
    () => ({
      record,
      hasAcceptedAll,
      needsConsent: !hasAcceptedAll,
      acceptConsents,
      revokePrivacy,
      revokeEula,
      revokeAll,
      eraseLocalData,
    }),
    [record, hasAcceptedAll, acceptConsents, revokePrivacy, revokeEula, revokeAll, eraseLocalData],
  );

  return <ConsentContext.Provider value={value}>{children}</ConsentContext.Provider>;
}

export function useConsent(): ConsentContextValue {
  const context = useContext(ConsentContext);
  if (!context) throw new Error('useConsent deve essere usato dentro ConsentProvider');
  return context;
}

export function formatConsentDate(value: string | null): string {
  if (!value) return '—';
  try {
    return new Date(value).toLocaleString('it-IT', {
      dateStyle: 'medium',
      timeStyle: 'short',
    });
  } catch {
    return value;
  }
}
