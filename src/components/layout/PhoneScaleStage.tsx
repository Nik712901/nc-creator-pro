import { useEffect, useState, type ReactNode } from 'react';
import { useLogarithmicPhoneScale } from '@/hooks/useLogarithmicPhoneScale';

/**
 * Palco di precisione per smartphone: racchiude l'intera interfaccia mobile
 * in un contenitore centrato fisso baseW x baseH scalato con l'algoritmo
 * logaritmico (useLogarithmicPhoneScale).
 *
 * Attivo SOLO quando isPhone e' vero (target phone o lato corto < 600px).
 * Tablet / iPad / PC renderizzano i figli senza alcun wrapper ne' trasformazione.
 */

const STAGE_CSS = `
.phone-log-scale-root {
  position: fixed;
  inset: 0;
  width: 100vw;
  height: 100dvh;
  max-width: 100vw;
  max-height: 100dvh;
  overflow: hidden;
  display: flex;
  align-items: center;
  justify-content: center;
  background: #06070a;
  overscroll-behavior: none;
  -webkit-tap-highlight-color: transparent;
}
.phone-log-scale-stage {
  position: relative;
  flex: 0 0 auto;
  overflow: hidden;
  contain: layout paint;
}
.phone-log-scale-content {
  width: 100%;
  height: 100%;
  min-width: 0;
  min-height: 0;
  overflow: hidden;
  display: flex;
  flex-direction: column;
}
.phone-log-scale-stage .shell-mobile {
  width: 100% !important;
  max-width: 100% !important;
  height: 100% !important;
  max-height: 100% !important;
  min-width: 0 !important;
  min-height: 0 !important;
}
.phone-log-scale-stage .shell-mobile .hw-workstation {
  width: 100% !important;
  max-width: 100% !important;
  height: 100% !important;
  max-height: 100% !important;
}
.phone-log-scale-stage .shell-mobile main,
.phone-log-scale-stage .shell-mobile .panel,
.phone-log-scale-stage .shell-mobile .hw-chassis,
.phone-log-scale-stage .shell-mobile .hw-stage-rack {
  max-width: 100% !important;
}
.phone-log-scale-stage html,
.phone-log-scale-stage body {
  overflow: hidden !important;
}
.phone-log-scale-stage ::-webkit-scrollbar {
  width: 0 !important;
  height: 0 !important;
  display: none !important;
}
.phone-log-scale-stage * {
  scrollbar-width: none;
}
`;

function readIsTvRoute(): boolean {
  if (typeof window === 'undefined') return false;
  const hash = window.location.hash.replace(/^#\/?/, '').split('?')[0].toLowerCase();
  return hash === 'karaoke-tv' || hash === 'video-tv';
}

export function PhoneScaleStage({ children }: { children: ReactNode }) {
  const { enabled, baseW, baseH, scale } = useLogarithmicPhoneScale();
  const [isTvRoute, setIsTvRoute] = useState<boolean>(() => readIsTvRoute());

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const onHash = () => setIsTvRoute(readIsTvRoute());
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  // Tablet / iPad / PC (e pagine TV out) restano esattamente come prima.
  if (!enabled || isTvRoute) {
    return <>{children}</>;
  }

  return (
    <div className="phone-log-scale-root" data-phone-scale-root="">
      <div
        className="phone-log-scale-stage"
        data-phone-scale-stage=""
        data-phone-base={`${baseW}x${baseH}`}
        data-phone-scale={scale.toFixed(6)}
        style={{
          width: `${baseW}px`,
          height: `${baseH}px`,
          minWidth: `${baseW}px`,
          minHeight: `${baseH}px`,
          transform: `scale(${scale})`,
          transformOrigin: 'center center',
        }}
      >
        <style>{STAGE_CSS}</style>
        <div className="phone-log-scale-content">{children}</div>
      </div>
    </div>
  );
}
