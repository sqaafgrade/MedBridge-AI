// ============================================================
// src/lib/constants/translations.ts
// UI strings across English, Spanish, Arabic (RTL), and Hindi
// ============================================================

import { LanguageCode, TabId } from '@/types';

export interface UiCopy {
  appName: string;
  tagline: string;
  liveBadge: string;
  tabs: Record<TabId, string>;
  generateAi: string;
  generatingAi: string;
  approveTransfer: string;
  declineTransfer: string;
}

export const UI_TRANSLATIONS: Record<LanguageCode, UiCopy> = {
  [LanguageCode.English]: {
    appName: 'MedBridge AI',
    tagline: 'Predictive Medicine Supply & Redistribution Intelligence',
    liveBadge: 'LIVE NETWORK',
    tabs: {
      [TabId.Overview]: 'Stockout Radar',
      [TabId.Expiry]: 'Expiry Intelligence',
      [TabId.Redistribution]: 'Smart Redistribution',
      [TabId.Procurement]: 'Procurement Plan',
      [TabId.Intelligence]: 'AI Decision Brief',
    },
    generateAi: 'Generate AI Decision Brief',
    generatingAi: 'Analyzing supply network…',
    approveTransfer: 'Authorize Transfer',
    declineTransfer: 'Decline',
  },
  [LanguageCode.Spanish]: {
    appName: 'MedBridge AI',
    tagline: 'Inteligencia Predictiva de Suministro Médico',
    liveBadge: 'RED EN VIVO',
    tabs: {
      [TabId.Overview]: 'Radar de Escasez',
      [TabId.Expiry]: 'Control de Caducidad',
      [TabId.Redistribution]: 'Redistribución',
      [TabId.Procurement]: 'Plan de Compras',
      [TabId.Intelligence]: 'Informe de IA',
    },
    generateAi: 'Generar Informe de IA',
    generatingAi: 'Analizando red de suministro…',
    approveTransfer: 'Autorizar Envío',
    declineTransfer: 'Rechazar',
  },
  [LanguageCode.Arabic]: {
    appName: 'MedBridge AI',
    tagline: 'ذكاء سلسلة الإمداد الطبي وإعادة التوزيع',
    liveBadge: 'شبكة مباشرة',
    tabs: {
      [TabId.Overview]: 'رادار النقص',
      [TabId.Expiry]: 'ذكاء الصلاحية',
      [TabId.Redistribution]: 'إعادة التوزيع الذكية',
      [TabId.Procurement]: 'تخطيط المشتريات',
      [TabId.Intelligence]: 'قرار الذكاء الاصطناعي',
    },
    generateAi: 'إنشاء تحليل الذكاء الاصطناعي',
    generatingAi: 'جارٍ تحليل شبكة الإمداد…',
    approveTransfer: 'اعتماد التحويل',
    declineTransfer: 'رفض',
  },
  [LanguageCode.Hindi]: {
    appName: 'MedBridge AI',
    tagline: 'पूर्वानुमानित औषधि आपूर्ति और पुनर्वितरण बुद्धिमत्ता',
    liveBadge: 'लाइव नेटवर्क',
    tabs: {
      [TabId.Overview]: 'स्टॉकआउट रडार',
      [TabId.Expiry]: 'एक्सपायरी विश्लेषण',
      [TabId.Redistribution]: 'स्मार्ट पुनर्वितरण',
      [TabId.Procurement]: 'खरीद योजना',
      [TabId.Intelligence]: 'एआई निर्णय रिपोर्ट',
    },
    generateAi: 'एआई निर्णय रिपोर्ट बनाएं',
    generatingAi: 'आपूर्ति नेटवर्क का विश्लेषण…',
    approveTransfer: 'स्थानांतरण स्वीकृत करें',
    declineTransfer: 'अस्वीकार करें',
  },
};
