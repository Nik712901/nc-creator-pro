import { useEffect } from 'react';
import { useLicense } from '@/licensing/LicenseContext';
import type { Feature } from '@/licensing/config';
import type { LayoutId } from '@/utils/theme';

const LAYOUT_FEATURE: Record<LayoutId, Feature> = {
  '2-deck': 'layout.2deck',
  '4-deck': 'layout.4deck',
  video: 'layout.video',
  studio: 'layout.studio',
  automix: 'layout.automix',
};

interface LayoutLicenseGuardProps {
  layout: LayoutId;
  onLayoutChange: (layout: LayoutId) => void;
}

/** Se il piano non consente la vista attiva (es. downgrade/scadenza), torna a 2 Deck. */
export default function LayoutLicenseGuard({ layout, onLayoutChange }: LayoutLicenseGuardProps) {
  const { hasFeature, ready, status } = useLicense();

  useEffect(() => {
    if (!ready) return;
    if (status === 'loading') return;
    if (!hasFeature(LAYOUT_FEATURE[layout])) onLayoutChange('2-deck');
  }, [layout, hasFeature, onLayoutChange, ready, status]);

  return null;
}
