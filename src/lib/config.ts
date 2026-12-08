export function resolveAppOrigin() {
  return process.env.APP_ORIGIN || process.env.RENDER_EXTERNAL_URL || undefined;
}
export function validateConfiguration() {
  const firebase = ['FIREBASE_PROJECT_ID', 'FIREBASE_CLIENT_EMAIL', 'FIREBASE_PRIVATE_KEY'];
  const publicFields = [
    'NEXT_PUBLIC_FIREBASE_API_KEY',
    'NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN',
    'NEXT_PUBLIC_FIREBASE_PROJECT_ID',
    'NEXT_PUBLIC_FIREBASE_APP_ID',
  ];
  for (const group of [firebase, publicFields]) {
    const configured = group.filter((k) => process.env[k]);
    if (configured.length && configured.length !== group.length)
      throw Error('Incomplete Firebase configuration; consult .env.example.');
  }
  const appOrigin = resolveAppOrigin();
  if (process.env.NODE_ENV === 'production' && appOrigin) {
    const origin = new URL(appOrigin);
    if (
      origin.protocol !== 'https:' &&
      origin.hostname !== 'localhost' &&
      origin.hostname !== '127.0.0.1'
    )
      throw Error('Production APP_ORIGIN must use HTTPS.');
  }
  if (
    process.env.FIREBASE_PROJECT_ID &&
    (!appOrigin ||
      !process.env.DATABASE_URL ||
      !process.env.SESSION_SECRET ||
      process.env.SESSION_SECRET.length < 32)
  )
    throw Error('Authenticated operations require database, origin and a strong session secret.');
  if (process.env.GEMINI_API_KEY && !process.env.GEMINI_MODEL)
    throw Error('Set GEMINI_MODEL for the configured Gemini account.');
}
