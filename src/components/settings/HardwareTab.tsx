import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import {
  Bluetooth,
  Check,
  Copy,
  ExternalLink,
  Headphones,
  MonitorPlay,
  QrCode,
  Radio,
  RefreshCw,
  Router,
  Wifi,
  WifiOff,
} from 'lucide-react';
import * as QRCode from 'qrcode';
import { useLicense } from '@/licensing/LicenseContext';
import { FeatureLock } from '@/components/licensing/ProFeatureGate';
import { cn } from '@/utils/cn';
import { useLanguage } from '@/context/LanguageContext';

interface AudioDeviceInfo {
  deviceId: string;
  label: string;
  kind: 'audiooutput' | 'audioinput';
}

interface MidiInputInfo {
  id: string;
  name?: string;
  state?: string;
}

interface MidiAccessLike {
  inputs?: Record<string, MidiInputInfo>;
}

type MidiStatus = 'idle' | 'searching' | 'ready' | 'denied';
type BluetoothStatus = 'idle' | 'pairing' | 'connected' | 'unsupported' | 'error';
type BluetoothAvailability = 'unknown' | 'available' | 'unavailable';

interface BluetoothDeviceLike {
  id: string;
  name?: string;
}

interface BluetoothLike {
  getAvailability?: () => Promise<boolean>;
  requestDevice: (options: {
    acceptAllDevices?: boolean;
    optionalServices?: string[];
  }) => Promise<BluetoothDeviceLike>;
}

interface NetworkInformationLike {
  effectiveType?: string;
  type?: string;
  downlink?: number;
  rtt?: number;
  addEventListener?: (type: string, listener: () => void) => void;
  removeEventListener?: (type: string, listener: () => void) => void;
}

function getBluetooth(): BluetoothLike | null {
  if (typeof navigator === 'undefined') return null;
  return (navigator as Navigator & { bluetooth?: BluetoothLike }).bluetooth ?? null;
}

function getConnection(): NetworkInformationLike | null {
  if (typeof navigator === 'undefined') return null;
  return (
    (navigator as Navigator & { connection?: NetworkInformationLike }).connection ?? null
  );
}

/** Rileva l'IP LAN tramite i candidati ICE locali (WebRTC). */
function detectLocalIp(): Promise<string | null> {
  return new Promise((resolve) => {
    if (typeof window === 'undefined' || typeof window.RTCPeerConnection === 'undefined') {
      resolve(null);
      return;
    }
    let settled = false;
    const pc = new window.RTCPeerConnection({ iceServers: [] });
    const finish = (value: string | null) => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timer);
      try {
        pc.close();
      } catch {
        // no-op
      }
      resolve(value);
    };
    const timer = window.setTimeout(() => finish(null), 2200);

    try {
      pc.createDataChannel('nc-lan-link');
      pc.onicecandidate = (event) => {
        const candidate = event.candidate?.candidate;
        if (!candidate) return;
        const matches = candidate.match(/(?:\d{1,3}\.){3}\d{1,3}/g);
        if (!matches) return;
        const ip = matches.find(
          (value) =>
            !value.startsWith('0.') &&
            value !== '0.0.0.0' &&
            !value.startsWith('127.') &&
            !value.startsWith('169.254.'),
        );
        if (ip) finish(ip);
      };
      void pc
        .createOffer()
        .then((offer) => pc.setLocalDescription(offer))
        .catch(() => finish(null));
    } catch {
      finish(null);
    }
  });
}

function StatusDot({ active }: { active: boolean }) {
  return (
    <span
      className={cn(
        'h-2 w-2 shrink-0 rounded-full',
        active ? 'bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.8)]' : 'bg-rose-400/80',
      )}
      aria-hidden="true"
    />
  );
}

function SectionCard({
  icon,
  title,
  description,
  action,
  children,
}: {
  icon: ReactNode;
  title: string;
  description: string;
  action?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section className="rounded-2xl border border-white/10 bg-black/35 p-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="flex min-w-0 items-start gap-3">
          <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-spatial-cyan/30 bg-spatial-cyan/10 text-spatial-cyan">
            {icon}
          </span>
          <div className="min-w-0">
            <h3 className="text-sm font-black uppercase tracking-wider text-white">{title}</h3>
            <p className="mt-0.5 text-[11px] leading-snug text-white/45">{description}</p>
          </div>
        </div>
        {action}
      </div>
      <div className="mt-3">{children}</div>
    </section>
  );
}

export default function HardwareTab() {
  const { t } = useLanguage();
  const { hasFeature } = useLicense();
  const [audioOutputs, setAudioOutputs] = useState<AudioDeviceInfo[]>([]);
  const [audioInputs, setAudioInputs] = useState<AudioDeviceInfo[]>([]);
  const [audioLoading, setAudioLoading] = useState(false);

  const [midiStatus, setMidiStatus] = useState<MidiStatus>('idle');
  const [midiInputs, setMidiInputs] = useState<MidiInputInfo[]>([]);

  const [btStatus, setBtStatus] = useState<BluetoothStatus>('idle');
  const [btAvailability, setBtAvailability] = useState<BluetoothAvailability>('unknown');
  const [btDeviceName, setBtDeviceName] = useState<string | null>(null);
  const [btMessage, setBtMessage] = useState<string | null>(null);

  const [online, setOnline] = useState(() =>
    typeof navigator === 'undefined' ? true : navigator.onLine,
  );
  const [networkType, setNetworkType] = useState<string>('unknown');
  const [ip, setIp] = useState<string | null>(null);
  const [ipLoading, setIpLoading] = useState(true);
  const [qrDataUrl, setQrDataUrl] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [screenRequested, setScreenRequested] = useState(false);
  const copyTimerRef = useRef<number | null>(null);

  const refreshAudio = useCallback(async () => {
    setAudioLoading(true);
    try {
      if (!navigator.mediaDevices?.enumerateDevices) {
        setAudioOutputs([]);
        setAudioInputs([]);
        return;
      }
      const devices = await navigator.mediaDevices.enumerateDevices();
      const outputs: AudioDeviceInfo[] = [];
      const inputs: AudioDeviceInfo[] = [];
      devices.forEach((device) => {
        if (device.kind === 'audiooutput') {
          outputs.push({
            deviceId: device.deviceId,
            label: device.label || t('hw.audio.outputs'),
            kind: 'audiooutput',
          });
        }
        if (device.kind === 'audioinput') {
          inputs.push({
            deviceId: device.deviceId,
            label: device.label || t('hw.audio.inputs'),
            kind: 'audioinput',
          });
        }
      });
      setAudioOutputs(outputs);
      setAudioInputs(inputs);
    } catch {
      setAudioOutputs([]);
      setAudioInputs([]);
    } finally {
      setAudioLoading(false);
    }
  }, [t]);

  const scanMidi = useCallback(async () => {
    setMidiStatus('searching');
    const midiNavigator = navigator as Navigator & {
      requestMIDIAccess?: () => Promise<MidiAccessLike>;
    };
    if (!midiNavigator.requestMIDIAccess) {
      setMidiStatus('denied');
      return;
    }
    try {
      const access = await midiNavigator.requestMIDIAccess();
      const inputs = Object.values(access.inputs ?? {}).map((input) => ({
        id: input.id,
        name: input.name,
        state: input.state,
      }));
      setMidiInputs(inputs);
      setMidiStatus('ready');
    } catch {
      setMidiInputs([]);
      setMidiStatus('denied');
    }
  }, []);

  const checkBluetooth = useCallback(async () => {
    const bluetooth = getBluetooth();
    if (!bluetooth) {
      setBtStatus('unsupported');
      setBtAvailability('unavailable');
      return;
    }
    try {
      const available = await bluetooth.getAvailability?.();
      setBtAvailability(available === false ? 'unavailable' : 'available');
    } catch {
      setBtAvailability('available');
    }
  }, []);

  const pairBluetooth = useCallback(async () => {
    const bluetooth = getBluetooth();
    if (!bluetooth) {
      setBtStatus('unsupported');
      return;
    }
    setBtStatus('pairing');
    setBtMessage(null);
    try {
      const device = await bluetooth.requestDevice({ acceptAllDevices: true });
      setBtDeviceName(
        device.name || `${t('common.device')} ${device.id.slice(0, 6).toUpperCase()}`,
      );
      setBtStatus('connected');
      setBtAvailability('available');
    } catch (error) {
      const name = error instanceof DOMException ? error.name : '';
      if (name === 'NotFoundError') {
        setBtStatus('idle');
        setBtMessage(t('common.cancel'));
      } else {
        setBtStatus('error');
        setBtMessage(error instanceof Error ? error.message : t('hw.bluetooth.error'));
      }
    }
  }, [t]);

  const lanUrl = useMemo(() => {
    if (typeof window === 'undefined') return '';
    const { protocol, hostname, origin, port } = window.location;
    const isWeb = protocol === 'http:' || protocol === 'https:';
    const isLoopback = hostname === 'localhost' || hostname === '127.0.0.1' || hostname === '';
    if (isWeb && !isLoopback) return origin;
    if (ip) return `http://${ip}:${port || '5173'}`;
    if (isWeb && hostname) return origin;
    return `http://${ip ?? 'localhost'}:${port || '5173'}`;
  }, [ip]);

  useEffect(() => {
    void refreshAudio();
    void scanMidi();
    void checkBluetooth();

    const onDeviceChange = () => void refreshAudio();
    window.addEventListener('devicechange', onDeviceChange);
    window.addEventListener('online', onDeviceChange);
    window.addEventListener('offline', onDeviceChange);
    return () => {
      window.removeEventListener('devicechange', onDeviceChange);
      window.removeEventListener('online', onDeviceChange);
      window.removeEventListener('offline', onDeviceChange);
    };
  }, [refreshAudio, scanMidi, checkBluetooth]);

  useEffect(() => {
    const update = () => {
      setOnline(navigator.onLine);
      const connection = getConnection();
      setNetworkType(connection?.effectiveType ?? connection?.type ?? 'unknown');
    };
    update();
    const connection = getConnection();
    const onOnline = () => update();
    const onOffline = () => update();
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    connection?.addEventListener?.('change', update);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
      connection?.removeEventListener?.('change', update);
    };
  }, []);

  useEffect(() => {
    let cancelled = false;
    setIpLoading(true);
    void detectLocalIp().then((value) => {
      if (cancelled) return;
      setIp(value);
      setIpLoading(false);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    let cancelled = false;
    if (!lanUrl) return undefined;
    void QRCode.toDataURL(lanUrl, {
      width: 220,
      margin: 1,
      errorCorrectionLevel: 'M',
      color: { dark: '#050508', light: '#ffffff' },
    })
      .then((url) => {
        if (!cancelled) setQrDataUrl(url);
      })
      .catch(() => {
        if (!cancelled) setQrDataUrl(null);
      });
    return () => {
      cancelled = true;
    };
  }, [lanUrl]);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current !== null) window.clearTimeout(copyTimerRef.current);
    };
  }, []);

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(lanUrl);
      setCopied(true);
      if (copyTimerRef.current !== null) window.clearTimeout(copyTimerRef.current);
      copyTimerRef.current = window.setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  };

  const openExternalScreen = () => {
    window.dispatchEvent(new CustomEvent('nc:open-video-out'));
    setScreenRequested(true);
  };

  const networkLabel = !online
    ? t('common.offline')
    : networkType && networkType !== 'unknown'
      ? networkType.toUpperCase()
      : t('common.online');

  return (
    <div className="space-y-3">
      {!hasFeature('hardware.wireless') ? (
        <FeatureLock
          feature="hardware.wireless"
          title="Wi-Fi / Bluetooth / MIDI · PRO"
          description="Il collegamento di controller DJ, tastiere MIDI e schermi di rete è incluso nei piani TRIAL e PRO. Con BASIC restano disponibili audio, display, lingua e privacy."
        />
      ) : (
      <div className="grid gap-3 xl:grid-cols-2">
        <SectionCard
          icon={<Bluetooth size={18} />}
          title={t('hw.bluetooth.title')}
          description={t('hw.bluetooth.desc')}
          action={
            <span
              className={cn(
                'inline-flex items-center gap-1.5 rounded-lg border px-2 py-1 text-[9px] font-black uppercase tracking-wider',
                btStatus === 'connected'
                  ? 'border-emerald-400/40 bg-emerald-500/10 text-emerald-200'
                  : btStatus === 'unsupported'
                    ? 'border-rose-400/30 bg-rose-500/10 text-rose-200'
                    : 'border-white/10 bg-white/5 text-white/45',
              )}
            >
              <StatusDot active={btStatus === 'connected'} />
              {btStatus === 'connected'
                ? t('common.connected')
                : btAvailability === 'unavailable'
                  ? t('common.unavailable')
                  : t('common.ready')}
            </span>
          }
        >
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => void pairBluetooth()}
              disabled={btStatus === 'pairing' || btStatus === 'unsupported'}
              className="inline-flex min-h-9 items-center gap-2 rounded-xl border border-emerald-400/40 bg-emerald-500/10 px-3 py-1.5 text-[11px] font-black uppercase tracking-wider text-emerald-200 transition-all hover:bg-emerald-500/20 active:scale-95 disabled:pointer-events-none disabled:opacity-40"
            >
              <Bluetooth size={14} className={btStatus === 'pairing' ? 'animate-pulse' : ''} />
              {btStatus === 'pairing' ? t('hw.bluetooth.pairing') : t('hw.bluetooth.pair')}
            </button>
            {btDeviceName && btStatus === 'connected' && (
              <span className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-400/30 bg-black/40 px-2 py-1 text-[10px] font-mono text-emerald-200">
                <Check size={11} />
                {btDeviceName}
              </span>
            )}
          </div>
          {btStatus === 'unsupported' && (
            <p className="mt-2 rounded-lg border border-rose-400/30 bg-rose-500/10 px-2 py-1.5 text-[10px] text-rose-200/90">
              {t('hw.bluetooth.unsupported')}
            </p>
          )}
          {btStatus === 'error' && (
            <p className="mt-2 rounded-lg border border-amber-400/30 bg-amber-500/10 px-2 py-1.5 text-[10px] text-amber-200/90">
              {btMessage ?? t('hw.bluetooth.error')}
            </p>
          )}
          {btMessage && btStatus === 'idle' && (
            <p className="mt-2 text-[10px] text-white/35">{btMessage}</p>
          )}
          <p className="mt-2 text-[10px] leading-snug text-white/30">{t('hw.bluetooth.note')}</p>
        </SectionCard>

        <SectionCard
          icon={<Radio size={18} />}
          title={t('hw.midi.title')}
          description={t('hw.midi.desc')}
          action={
            <button
              type="button"
              onClick={() => void scanMidi()}
              className="inline-flex min-h-8 items-center gap-1.5 rounded-lg border border-spatial-cyan/40 bg-spatial-cyan/10 px-2.5 text-[10px] font-black uppercase tracking-wider text-spatial-cyan transition-all hover:bg-spatial-cyan/20 active:scale-95"
            >
              <RefreshCw size={12} className={midiStatus === 'searching' ? 'animate-spin' : ''} />
              {t('hw.midi.scan')}
            </button>
          }
        >
          <div className="mb-2 flex items-center gap-2 text-[10px] font-bold uppercase tracking-wider">
            <StatusDot active={midiStatus === 'ready' && midiInputs.length > 0} />
            <span
              className={cn(
                midiStatus === 'ready'
                  ? 'text-emerald-200'
                  : midiStatus === 'denied'
                    ? 'text-rose-200'
                    : 'text-white/45',
              )}
            >
              {midiStatus === 'searching'
                ? t('common.searching')
                : midiStatus === 'denied'
                  ? t('hw.midi.denied')
                  : midiStatus === 'ready'
                    ? t('hw.midi.ready')
                    : t('common.ready')}
            </span>
            <span className="ml-auto font-mono text-white/30">
              {midiInputs.length} {t('common.device')}
            </span>
          </div>

          <div className="max-h-32 space-y-1 overflow-y-auto pr-0.5">
            {midiInputs.length === 0 ? (
              <p className="rounded-lg border border-dashed border-white/10 bg-white/5 px-2 py-2 text-[10px] font-mono text-white/30">
                {t('hw.midi.none')}
              </p>
            ) : (
              midiInputs.map((input) => (
                <div
                  key={input.id}
                  className="flex items-center gap-2 rounded-lg border border-emerald-400/25 bg-emerald-500/10 px-2 py-1.5"
                >
                  <Radio size={11} className="shrink-0 text-emerald-300" />
                  <span className="min-w-0 truncate text-[10px] font-bold text-white/75">
                    {input.name ?? `MIDI ${input.id}`}
                  </span>
                  <span className="ml-auto shrink-0 rounded border border-white/10 bg-black/30 px-1.5 py-0.5 font-mono text-[8px] uppercase text-emerald-200/70">
                    {input.state ?? 'connected'}
                  </span>
                </div>
              ))
            )}
          </div>
          <p className="mt-2 text-[10px] leading-snug text-white/30">{t('hw.midi.note')}</p>
        </SectionCard>
      </div>
      )}

      <SectionCard
        icon={<Headphones size={18} />}
        title={t('hw.audio.title')}
        description={t('hw.audio.desc')}
        action={
          <button
            type="button"
            onClick={() => void refreshAudio()}
            className="inline-flex min-h-8 items-center gap-1.5 rounded-lg border border-white/15 bg-white/5 px-2.5 text-[10px] font-black uppercase tracking-wider text-white/60 transition-all hover:text-white hover:bg-white/10 active:scale-95"
          >
            <RefreshCw size={12} className={audioLoading ? 'animate-spin' : ''} />
            {t('hw.audio.refresh')}
          </button>
        }
      >
        <div className="grid gap-2 md:grid-cols-2">
          <div>
            <span className="text-[9px] font-black uppercase tracking-widest text-white/35">
              {t('hw.audio.outputs')} · {audioOutputs.length}
            </span>
            <div className="mt-1 max-h-28 space-y-1 overflow-y-auto pr-0.5">
              {audioOutputs.length === 0 ? (
                <p className="rounded-lg border border-dashed border-white/10 bg-white/5 px-2 py-1.5 text-[10px] font-mono text-white/30">
                  {t('hw.audio.none')}
                </p>
              ) : (
                audioOutputs.map((device) => (
                  <div
                    key={device.deviceId}
                    className="flex items-center gap-2 rounded-lg border border-white/10 bg-white/5 px-2 py-1.5"
                  >
                    <Headphones size={11} className="shrink-0 text-spatial-cyan" />
                    <span className="min-w-0 truncate text-[10px] text-white/65">
                      {device.label}
                    </span>
                  </div>
                ))
              )}
            </div>
          </div>
          <div>
            <span className="text-[9px] font-black uppercase tracking-widest text-white/35">
              {t('hw.audio.inputs')} · {audioInputs.length}
            </span>
            <div className="mt-1 max-h-28 space-y-1 overflow-y-auto pr-0.5">
              {audioInputs.length === 0 ? (
                <p className="rounded-lg border border-dashed border-white/10 bg-white/5 px-2 py-1.5 text-[10px] font-mono text-white/30">
                  {t('hw.audio.none')}
                </p>
              ) : (
                audioInputs.map((device) => (
                  <div
                    key={device.deviceId}
                    className="flex items-center gap-2 rounded-lg border border-white/10 bg-white/5 px-2 py-1.5"
                  >
                    <Radio size={11} className="shrink-0 text-spatial-purple" />
                    <span className="min-w-0 truncate text-[10px] text-white/65">
                      {device.label}
                    </span>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </SectionCard>

      <SectionCard
        icon={online ? <Wifi size={18} /> : <WifiOff size={18} />}
        title={t('hw.network.title')}
        description={t('hw.network.desc')}
        action={
          <span className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-white/5 px-2 py-1 text-[9px] font-black uppercase tracking-wider text-white/50">
            <StatusDot active={online} />
            {online ? t('common.online') : t('common.offline')}
          </span>
        }
      >
        <div className="grid gap-3 xl:grid-cols-[minmax(0,1fr)_220px]">
          <div className="space-y-2">
            <div className="grid gap-2 sm:grid-cols-2">
              <div className="rounded-xl border border-white/10 bg-white/5 px-3 py-2">
                <span className="text-[9px] font-black uppercase tracking-widest text-white/30">
                  {t('hw.network.status')}
                </span>
                <p className="mt-0.5 flex items-center gap-2 text-sm font-black text-white">
                  <Router size={14} className="text-spatial-cyan" />
                  {networkLabel}
                  <span className="ml-auto rounded border border-white/10 bg-black/30 px-1.5 py-0.5 font-mono text-[8px] uppercase tracking-wider text-white/35">
                    {t('hw.network.lanMode')}
                  </span>
                </p>
              </div>
              <div className="rounded-xl border border-white/10 bg-white/5 px-3 py-2">
                <span className="text-[9px] font-black uppercase tracking-widest text-white/30">
                  {t('hw.network.ip')}
                </span>
                <p className="mt-0.5 font-mono text-sm font-black text-spatial-cyan">
                  {ipLoading ? t('hw.network.detectIp') : ip ?? t('hw.network.noIp')}
                </p>
              </div>
            </div>

            <div className="rounded-xl border border-white/10 bg-white/5 px-3 py-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-[9px] font-black uppercase tracking-widest text-white/30">
                  {t('hw.network.link')}
                </span>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => void copyLink()}
                    className="inline-flex min-h-7 items-center gap-1 rounded-lg border border-spatial-cyan/40 bg-spatial-cyan/10 px-2 text-[9px] font-black uppercase tracking-wider text-spatial-cyan transition-all hover:bg-spatial-cyan/20 active:scale-95"
                  >
                    {copied ? <Check size={10} /> : <Copy size={10} />}
                    {copied ? t('common.copied') : t('hw.network.copy')}
                  </button>
                  <button
                    type="button"
                    onClick={openExternalScreen}
                    className="inline-flex min-h-7 items-center gap-1 rounded-lg border border-spatial-purple/40 bg-spatial-purple/10 px-2 text-[9px] font-black uppercase tracking-wider text-fuchsia-200 transition-all hover:bg-spatial-purple/20 active:scale-95"
                  >
                    <ExternalLink size={10} />
                    {t('hw.network.openScreen')}
                  </button>
                </div>
              </div>
              <p className="mt-1 break-all font-mono text-[11px] text-white/60">{lanUrl || '—'}</p>
              <p className="mt-1 text-[9px] leading-snug text-white/30">{t('hw.network.secureNote')}</p>
              {screenRequested && (
                <p className="mt-1 inline-flex items-center gap-1 text-[9px] font-bold uppercase tracking-wider text-emerald-300">
                  <MonitorPlay size={10} />
                  {t('hw.network.screenOpened')}
                </p>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2 text-[9px] font-mono uppercase tracking-wider text-white/30">
              <span>
                {t('hw.network.type')}: {networkType}
              </span>
              <span className="h-3 w-px bg-white/10" />
              <span>
                {t('hw.network.host')}: {typeof window === 'undefined' ? '—' : window.location.hostname || '—'}
              </span>
            </div>
          </div>

          <div className="mx-auto w-full max-w-[240px] rounded-xl border border-white/10 bg-white/[0.03] p-2">
            <div className="mb-1 flex items-center gap-1.5 text-[9px] font-black uppercase tracking-widest text-white/40">
              <QrCode size={11} className="text-spatial-cyan" />
              {t('hw.network.qr')}
            </div>
            <div className="flex aspect-square w-full items-center justify-center overflow-hidden rounded-lg border border-white/10 bg-white p-1">
              {qrDataUrl ? (
                <img
                  src={qrDataUrl}
                  alt={t('hw.network.qr')}
                  className="h-full w-full object-contain"
                />
              ) : (
                <QrCode size={48} className="text-slate-300" />
              )}
            </div>
            <p className="mt-1.5 text-center text-[9px] leading-snug text-white/30">
              {t('hw.network.qrHint')}
            </p>
          </div>
        </div>
      </SectionCard>
    </div>
  );
}
