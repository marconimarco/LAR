import { getApp, getApps, initializeApp } from 'firebase-admin/app';
import { getAuth, type Auth } from 'firebase-admin/auth';
import firebaseConfig from '../../firebase-applet-config.json' with { type: 'json' };

const projectId =
  process.env.FIREBASE_PROJECT_ID?.trim() ||
  process.env.VITE_FIREBASE_PROJECT_ID?.trim() ||
  firebaseConfig.projectId;

const isPlaceholderProject = !projectId || projectId === 'remixed-project-id';

const adminApp = isPlaceholderProject
  ? null
  : getApps().length
    ? getApp()
    : initializeApp({ projectId });

export const adminAuth: Auth | null = adminApp ? getAuth(adminApp) : null;

export function isFirebaseAdminReady(): boolean {
  return adminAuth !== null;
}
