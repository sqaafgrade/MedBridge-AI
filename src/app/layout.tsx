import type { Metadata } from 'next';
import './globals.css';
export const metadata: Metadata = {
  title: {
    default: 'MedBridge AI — Healthcare Supply Intelligence',
    template: '%s · MedBridge AI',
  },
  description:
    'Predict Shortages. Prevent Waste. Protect Lives. Explainable healthcare supply-chain intelligence with clearly labeled simulated data.',
};
export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" data-scroll-behavior="smooth">
      <body>{children}</body>
    </html>
  );
}
