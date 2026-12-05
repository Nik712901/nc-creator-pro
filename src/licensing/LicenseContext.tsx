import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import type { Feature, LicenseStatus, PaidPlanId, PlanId } from './config';
import { FEATURE_LABELS, planHasFeature, statusToPlan } from './config';
import { getDeviceId } from './device';
import { verifyLicenseToken, type LicensePayload } from './licenseToken';
import {
  CLOCK_ROLLBACK_TOLERANCE_MS,
  TIME_PERSIST_INTERVAL_MS,
  TRIAL_DURATION_MS,
} from './publicKey';
import {
  readNumber,
  readStorage,
  removeStorage,
  STORAGE_KEYS,
  writeNumber,
  writeStorage,
} from './storage';
import { persistMaxObservedTime, resolveTrustedTime } from './trustedTime';

export interface UpgradePrompt {
  title: string;
  feature?: Feature;
}

interface LicenseContextValue {
  ready: boolean;
  deviceId: string;
  status: LicenseStatus;
  plan: PlanId;
  planLabel: string;
  license: LicensePayload | null;
  licenseError: string | null;
  trialStart: number | null;
  trialEndsAt: number | null;
  trialRemainingMs: number;
  clockTampered: boolean;
  timeSource: 'server' | 'local';
  now: number;
  refreshingTime: boolean;
  activationError: string | null;
  activationSuccess: string | null;
  upgradePrompt: UpgradePrompt | null;
  licenseCenterOpen: boolean;
  hasFeature: (feature: Feature) => boolean;
  activateLicense: (token: string) => Promise<boolean>;
  deactivateLicense: () => void;
  refreshTrustedTime: () => Promise<void>;
  openUpgrade: (feature?: Feature, title?: string) => void;
  openLicenseCenter: () => void;
  closeLicenseCenter: () => void;
  clearActivationMessages: () => void;
  resetTrial: () => void;
}

const LicenseContext = createContext<LicenseContextValue | null>(null);

function buildTimeFloor(): number {
  try {
    return typeof __NC_BUILD_TIME__ === 'number' ? __NC_BUILD_TIME__ : 0;
  } catch {
    return 0;
  }
}

function initialMaxSeen(): number {
  return Math.max(readNumber(STORAGE_KEYS.maxTrustedTime) ?? 0, buildTimeFloor());
}

function formatRemaining(ms: number): string {
  const totalMinutes = Math.max(0, Math.ceil(ms / 60000));
  const days = Math.floor(totalMinutes / (24 * 60));
  const hours = Math.floor((totalMinutes % (24 * 60)) / 60);
  if (days > 0) return `${days}g ${hours}h`;
  const minutes = totalMinutes % 60;
  if (hours > 0) return `${hours}h ${minutes}m`;
  return `${minutes}m`;
}

export function LicenseProvider({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(false);
  const [deviceId, setDeviceId] = useState('');
  const [license, setLicense] = useState<LicensePayload | null>(null);
  const [licenseError, setLicenseError] = useState<string | null>(null);
  const [licenseToken, setLicenseToken] = useState<string | null>(null);
  const [trialStart, setTrialStart] = useState<number | null>(null);
  const [tampered, setTampered] = useState(false);
  const [timeSource, setTimeSource] = useState<'server' | 'local'>('local');
  const [now, setNow] = useState(() => Date.now());
  const [refreshingTime, setRefreshingTime] = useState(false);
  const [activationError, setActivationError] = useState<string | null>(null);
  const [activationSuccess, setActivationSuccess] = useState<string | null>(null);
  const [upgradePrompt, setUpgradePrompt] = useState<UpgradePrompt | null>(null);
  const [licenseCenterOpen, setLicenseCenterOpen] = useState(false);
  const maxSeenRef = useRef(initialMaxSeen());
  const lastPersistRef = useRef(Date.now());
  const mountedRef = useRef(true);

  const applyToken = useCallback(
    async (token: string, currentDevice: string, currentNow: number) => {
      const result = await verifyLicenseToken(token, currentDevice, currentNow);
      if (result.ok) {
        setLicense(result.payload);
        setLicenseError(null);
        return true;
      }
      setLicense(null);
      setLicenseError(result.message);
      return false;
    },
    [],
  );

  useEffect(() => {
    let alive = true;
    mountedRef.current = true;

    const boot = async () => {
      const currentDevice = await getDeviceId();
      if (!alive) return;

      const localNow = Date.now();
      const maxSeen = Math.max(initialMaxSeen(), localNow);
      const clockTampered = localNow + CLOCK_ROLLBACK_TOLERANCE_MS < initialMaxSeen();

      let start = readNumber(STORAGE_KEYS.trialStart);
      if (!start || !Number.isFinite(start) || start <= 0) {
        start = Math.max(localNow, initialMaxSeen());
        writeNumber(STORAGE_KEYS.trialStart, start);
      }

      const token = readStorage(STORAGE_KEYS.licenseToken);
      if (token) {
        setLicenseToken(token);
        await applyToken(token, currentDevice, localNow);
      }

      if (!alive) return;
      setDeviceId(currentDevice);
      setTrialStart(start);
      setTampered(clockTampered);
      setNow(Math.max(localNow, maxSeen));
      maxSeenRef.current = Math.max(maxSeen, localNow);
      setReady(true);

      // Sync server-side in background senza bloccare il primo render.
      try {
        const trusted = await resolveTrustedTime(true);
        if (!alive) return;
        setTimeSource(trusted.source);
        setTampered(trusted.tampered);
        setNow(trusted.ts);
        maxSeenRef.current = Math.max(maxSeenRef.current, trusted.ts);
        if (token) await applyToken(token, currentDevice, trusted.ts);
      } catch {
        // offline: resta valido il tempo locale monotono
      }
    };

    void boot();

    return () => {
      alive = false;
      mountedRef.current = false;
    };
  }, [applyToken]);

  useEffect(() => {
    const interval = window.setInterval(() => {
      const systemNow = Date.now();
      const maxSeen = maxSeenRef.current;
      const isRollback = systemNow + CLOCK_ROLLBACK_TOLERANCE_MS < maxSeen;
      if (isRollback) setTampered(true);

      const effectiveNow = Math.max(systemNow, maxSeen);
      if (effectiveNow > maxSeenRef.current) {
        maxSeenRef.current = effectiveNow;
        if (effectiveNow - lastPersistRef.current > TIME_PERSIST_INTERVAL_MS) {
          persistMaxObservedTime(effectiveNow);
          lastPersistRef.current = effectiveNow;
        }
      }
      setNow(isRollback ? maxSeen : effectiveNow);
    }, 1000);
    return () => window.clearInterval(interval);
  }, []);

  // Rivaluta la licenza quando cambia il tempo (scadenza) senza rifare fetch.
  useEffect(() => {
    if (!license) return;
    if (license.expiresAt !== null && now > license.expiresAt) {
      setLicense(null);
      setLicenseError('Licenza scaduta. Contatta l’assistenza per il rinnovo.');
    }
  }, [now, license]);

  const status = useMemo<LicenseStatus>(() => {
    if (!ready) return 'loading';
    if (license) {
      if (license.expiresAt !== null && now > license.expiresAt) {
        // fallback al trial se ancora attivo
      } else {
        return license.plan === 'PRO' ? 'pro' : 'basic';
      }
    }
    if (tampered) return 'tampered';
    const start = trialStart ?? now;
    if (now < start + TRIAL_DURATION_MS) return 'trial';
    if (licenseToken) return 'expired';
    return 'expired';
  }, [ready, license, tampered, trialStart, now, licenseToken]);

  const plan = useMemo<PlanId>(() => statusToPlan(status), [status]);

  const trialEndsAt = trialStart ? trialStart + TRIAL_DURATION_MS : null;
  const trialRemainingMs = trialEndsAt ? Math.max(0, trialEndsAt - now) : 0;

  const hasFeature = useCallback(
    (feature: Feature) => {
      if (status === 'loading') return true;
      if (status === 'pro' || status === 'trial') return true;
      if (status === 'basic') return planHasFeature('BASIC', feature);
      return false;
    },
    [status],
  );

  const activateLicense = useCallback(
    async (token: string) => {
      setActivationError(null);
      setActivationSuccess(null);
      const cleaned = token.trim();
      if (!cleaned) {
        setActivationError('Inserisci un codice di licenza.');
        return false;
      }
      if (!deviceId) {
        setActivationError('Device ID non ancora disponibile. Riprova tra un istante.');
        return false;
      }

      // Verifica PRIMA di toccare lo stato: un codice errato non deve mai
      // rimuovere una licenza BASIC/PRO già attiva sul dispositivo.
      const result = await verifyLicenseToken(cleaned, deviceId, now);
      if (!result.ok) {
        setActivationError(result.message);
        return false;
      }

      setLicense(result.payload);
      setLicenseError(null);
      setLicenseToken(cleaned);
      writeStorage(STORAGE_KEYS.licenseToken, cleaned);
      setActivationSuccess(
        `Licenza ${result.payload.plan} attivata per ${result.payload.customer}.`,
      );
      return true;
    },
    [deviceId, now],
  );

  const deactivateLicense = useCallback(() => {
    removeStorage(STORAGE_KEYS.licenseToken);
    setLicenseToken(null);
    setLicense(null);
    setLicenseError(null);
    setActivationSuccess('Licenza rimossa da questo dispositivo.');
    setActivationError(null);
  }, []);

  const refreshTrustedTime = useCallback(async () => {
    setRefreshingTime(true);
    try {
      const trusted = await resolveTrustedTime(true);
      if (!mountedRef.current) return;
      setTimeSource(trusted.source);
      setTampered(trusted.tampered);
      setNow(trusted.ts);
      maxSeenRef.current = Math.max(maxSeenRef.current, trusted.ts);
      if (licenseToken && deviceId) {
        await applyToken(licenseToken, deviceId, trusted.ts);
      }
    } finally {
      if (mountedRef.current) setRefreshingTime(false);
    }
  }, [applyToken, deviceId, licenseToken]);

  const openUpgrade = useCallback((feature?: Feature, title?: string) => {
    setUpgradePrompt({
      feature,
      title:
        title ??
        (feature ? FEATURE_LABELS[feature] ?? 'Funzione PRO' : 'Funzioni esclusive PRO'),
    });
    setLicenseCenterOpen(true);
    setActivationError(null);
    setActivationSuccess(null);
  }, []);

  const openLicenseCenter = useCallback(() => {
    setUpgradePrompt(null);
    setLicenseCenterOpen(true);
    setActivationError(null);
    setActivationSuccess(null);
  }, []);

  const closeLicenseCenter = useCallback(() => {
    setLicenseCenterOpen(false);
    setUpgradePrompt(null);
  }, []);

  const clearActivationMessages = useCallback(() => {
    setActivationError(null);
    setActivationSuccess(null);
  }, []);

  const resetTrial = useCallback(() => {
    const fresh = Math.max(Date.now(), maxSeenRef.current);
    writeNumber(STORAGE_KEYS.trialStart, fresh);
    setTrialStart(fresh);
    removeStorage(STORAGE_KEYS.clockFlag);
    setTampered(false);
  }, []);

  const value = useMemo<LicenseContextValue>(
    () => ({
      ready,
      deviceId,
      status,
      plan,
      planLabel: plan === 'TRIAL' ? 'TRIAL' : plan,
      license,
      licenseError,
      trialStart,
      trialEndsAt,
      trialRemainingMs,
      clockTampered: tampered,
      timeSource,
      now,
      refreshingTime,
      activationError,
      activationSuccess,
      upgradePrompt,
      licenseCenterOpen,
      hasFeature,
      activateLicense,
      deactivateLicense,
      refreshTrustedTime,
      openUpgrade,
      openLicenseCenter,
      closeLicenseCenter,
      clearActivationMessages,
      resetTrial,
    }),
    [
      ready,
      deviceId,
      status,
      plan,
      license,
      licenseError,
      trialStart,
      trialEndsAt,
      trialRemainingMs,
      tampered,
      timeSource,
      now,
      refreshingTime,
      activationError,
      activationSuccess,
      upgradePrompt,
      licenseCenterOpen,
      hasFeature,
      activateLicense,
      deactivateLicense,
      refreshTrustedTime,
      openUpgrade,
      openLicenseCenter,
      closeLicenseCenter,
      clearActivationMessages,
      resetTrial,
    ],
  );

  return <LicenseContext.Provider value={value}>{children}</LicenseContext.Provider>;
}

export function useLicense(): LicenseContextValue {
  const context = useContext(LicenseContext);
  if (!context) throw new Error('useLicense deve essere usato dentro LicenseProvider');
  return context;
}

export function formatTrialCountdown(ms: number): string {
  return formatRemaining(ms);
}

export type { PaidPlanId };
