import { cert, getApps, initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { AppError } from '../services/errors';
export function adminAuth() {
  const {
    FIREBASE_PROJECT_ID: projectId,
    FIREBASE_CLIENT_EMAIL: clientEmail,
    FIREBASE_PRIVATE_KEY: privateKey,
  } = process.env;
  if (!projectId || !clientEmail || !privateKey)
    throw new AppError(
      'AUTH_NOT_CONFIGURED',
      'Google sign-in is not configured. Explore the isolated demo or contact your administrator.',
      503,
    );
  const app =
    getApps().find((a) => a.name === 'medbridge') ||
    initializeApp(
      {
        credential: cert({ projectId, clientEmail, privateKey: privateKey.replace(/\\n/g, '\n') }),
      },
      'medbridge',
    );
  return getAuth(app);
}
