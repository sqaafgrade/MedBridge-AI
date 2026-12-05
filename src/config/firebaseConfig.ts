// ============================================================
// src/config/firebaseConfig.ts
// Non-secret client Firebase configuration scaffold
// ============================================================

export interface FirebaseClientConfig {
  apiKey: string;
  authDomain: string;
  projectId: string;
}

export function getFirebaseConfig(): FirebaseClientConfig {
  return {
    apiKey: import.meta.env.VITE_FIREBASE_API_KEY ?? '',
    authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN ?? '',
    projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID ?? '',
  };
}

export function isCloudSyncConfigured(): boolean {
  const cfg = getFirebaseConfig();
  return Boolean(cfg.apiKey && cfg.projectId);
}
