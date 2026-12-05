export interface GuideStep {
  emoji: string;
  titleKey: string;
  descriptionKey: string;
  /** Selettore CSS della sezione da illuminare nella consolle. */
  selector: string;
  /** Selettore alternativo quando la sezione non è presente nella vista corrente. */
  fallbackSelector?: string;
}

export const GUIDE_STEPS: GuideStep[] = [
  {
    emoji: '🎹',
    titleKey: 'guide.step1.title',
    descriptionKey: 'guide.step1.desc',
    selector: '[data-guide="piano"]',
  },
  {
    emoji: '〰️',
    titleKey: 'guide.step2.title',
    descriptionKey: 'guide.step2.desc',
    selector: '[data-guide="waveforms"]',
  },
  {
    emoji: '💿',
    titleKey: 'guide.step3.title',
    descriptionKey: 'guide.step3.desc',
    selector: '[data-deck]',
  },
  {
    emoji: '🎚️',
    titleKey: 'guide.step4.title',
    descriptionKey: 'guide.step4.desc',
    selector: '[data-console-part="mixer"]',
  },
  {
    emoji: '🎛️',
    titleKey: 'guide.step5.title',
    descriptionKey: 'guide.step5.desc',
    selector: '[data-guide="dock"]',
  },
  {
    emoji: '📺',
    titleKey: 'guide.step6.title',
    descriptionKey: 'guide.step6.desc',
    selector: '[data-guide="video"]',
    fallbackSelector: '[data-guide="layout"]',
  },
];
