import { getApp, getApps, initializeApp, type FirebaseApp } from 'firebase/app';
import {
  EmailAuthProvider,
  TotpMultiFactorGenerator,
  createUserWithEmailAndPassword,
  getAuth,
  getMultiFactorResolver,
  multiFactor,
  onAuthStateChanged,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signOut,
  updateProfile,
  type Auth,
  type MultiFactorResolver,
  type TotpSecret,
  type User,
} from 'firebase/auth';
import firebaseAppletConfig from '../../firebase-applet-config.json';

interface FirebaseWebConfig {
  apiKey: string;
  authDomain: string;
  projectId: string;
  storageBucket: string;
  messagingSenderId: string;
  appId: string;
}

function resolveFirebaseConfig(): FirebaseWebConfig | null {
  const envApiKey = import.meta.env.VITE_FIREBASE_API_KEY?.trim();
  const envAuthDomain = import.meta.env.VITE_FIREBASE_AUTH_DOMAIN?.trim();
  const envProjectId = import.meta.env.VITE_FIREBASE_PROJECT_ID?.trim();
  const envStorageBucket = import.meta.env.VITE_FIREBASE_STORAGE_BUCKET?.trim();
  const envSenderId = import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID?.trim();
  const envAppId = import.meta.env.VITE_FIREBASE_APP_ID?.trim();

  if (envApiKey && envAuthDomain && envProjectId && envAppId) {
    return {
      apiKey: envApiKey,
      authDomain: envAuthDomain,
      projectId: envProjectId,
      storageBucket: envStorageBucket || `${envProjectId}.firebasestorage.app`,
      messagingSenderId: envSenderId || '',
      appId: envAppId,
    };
  }

  if (
    firebaseAppletConfig.apiKey &&
    firebaseAppletConfig.projectId &&
    firebaseAppletConfig.projectId !== 'remixed-project-id' &&
    firebaseAppletConfig.appId
  ) {
    return firebaseAppletConfig;
  }

  return null;
}

const resolvedConfig = resolveFirebaseConfig();

export const isFirebaseConfigured = Boolean(resolvedConfig);

let firebaseApp: FirebaseApp | null = null;
let firebaseAuth: Auth | null = null;

if (resolvedConfig) {
  firebaseApp = getApps().length ? getApp() : initializeApp(resolvedConfig);
  firebaseAuth = getAuth(firebaseApp);
}

export {
  EmailAuthProvider,
  TotpMultiFactorGenerator,
  createUserWithEmailAndPassword,
  firebaseApp,
  firebaseAuth,
  getMultiFactorResolver,
  multiFactor,
  onAuthStateChanged,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signOut,
  updateProfile,
  type MultiFactorResolver,
  type TotpSecret,
  type User,
};
