import nextVitals from 'eslint-config-next/core-web-vitals';
import nextTs from 'eslint-config-next/typescript';
const config = [
  ...nextVitals,
  ...nextTs,
  {
    ignores: [
      '.next/**',
      'node_modules/**',
      '.local/**',
      'test-results/**',
      'playwright-report/**',
      'MedBridge-AI-Specifications/**',
    ],
  },
];
export default config;
