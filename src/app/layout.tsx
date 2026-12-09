import type { Metadata } from 'next';
import './globals.css';
import './landing-theme.css';
import '@fontsource-variable/noto-sans-devanagari/index.css';
import { cookies } from 'next/headers';
import { LocaleProvider } from '@/components/locale-provider';
import { normalizeLanguage } from '@/lib/i18n/config';
export const metadata: Metadata = {
  title: {
    default: 'MedBridge AI — Healthcare Supply Intelligence',
    template: '%s · MedBridge AI',
  },
  description:
    'Predict Shortages. Prevent Waste. Protect Lives. Explainable healthcare supply-chain intelligence with clearly labeled simulated data.',
};
export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const language = normalizeLanguage((await cookies()).get('medbridge-language')?.value);
  return (
    <html lang={language} data-scroll-behavior="smooth">
      <body>
        <LocaleProvider initialLanguage={language}>{children}</LocaleProvider>
      </body>
    </html>
  );
}
