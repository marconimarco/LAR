import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import {
  TotpMultiFactorGenerator,
  createUserWithEmailAndPassword,
  firebaseAuth,
  getMultiFactorResolver,
  isFirebaseConfigured,
  multiFactor,
  onAuthStateChanged,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signOut,
  updateProfile,
  type MultiFactorResolver,
  type TotpSecret,
  type User,
} from '../lib/firebase';

export interface LocalAuthLogEntry {
  id: string;
  email: string;
  event: string;
  timestamp: string;
  detail: string;
}

export interface MfaPendingChallenge {
  resolver: MultiFactorResolver;
  email: string;
  hintUid: string;
  displayName: string;
}

export interface TotpEnrollmentPayload {
  secret: TotpSecret;
  qrCodeUrl: string;
  manualKey: string;
}

interface LoginResult {
  ok: boolean;
  mfaRequired?: boolean;
  message: string;
}

interface AuthContextValue {
  user: User | null;
  authReady: boolean;
  isFirebaseConfigured: boolean;
  authMode: 'firebase' | 'demo';
  demoNotice: string | null;
  mfaPending: MfaPendingChallenge | null;
  failedAuthLogs: LocalAuthLogEntry[];
  login: (email: string, password: string) => Promise<LoginResult>;
  registerAccount: (
    email: string,
    password: string,
    fullName: string
  ) => Promise<{ ok: boolean; message: string }>;
  verifyTotpSignIn: (code: string) => Promise<LoginResult>;
  cancelMfaChallenge: () => void;
  logout: () => Promise<void>;
  resetPassword: (email: string) => Promise<{ ok: boolean; message: string }>;
  startTotpEnrollment: () => Promise<TotpEnrollmentPayload>;
  completeTotpEnrollment: (
    secret: TotpSecret,
    verificationCode: string,
    displayName?: string
  ) => Promise<{ ok: boolean; message: string }>;
  getIdToken: () => Promise<string | null>;
  enableDemoMode: () => void;
}

const LOCAL_AUTH_LOGS_KEY = 'lar_local_auth_logs_v1';

function loadLocalAuthLogs(): LocalAuthLogEntry[] {
  try {
    const raw = window.localStorage.getItem(LOCAL_AUTH_LOGS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as LocalAuthLogEntry[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function saveLocalAuthLogs(logs: LocalAuthLogEntry[]): void {
  try {
    window.localStorage.setItem(LOCAL_AUTH_LOGS_KEY, JSON.stringify(logs.slice(0, 50)));
  } catch {
    // Ignora errori quota
  }
}

const AuthContext = createContext<AuthContextValue | null>(null);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState<boolean>(!isFirebaseConfigured);
  const [authMode, setAuthMode] = useState<'firebase' | 'demo'>(
    isFirebaseConfigured ? 'firebase' : 'demo'
  );
  const [mfaPending, setMfaPending] = useState<MfaPendingChallenge | null>(null);
  const [failedAuthLogs, setFailedAuthLogs] = useState<LocalAuthLogEntry[]>(() =>
    loadLocalAuthLogs()
  );

  useEffect(() => {
    if (!firebaseAuth) {
      setAuthReady(true);
      setAuthMode('demo');
      return;
    }

    const unsubscribe = onAuthStateChanged(firebaseAuth, (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
      if (nextUser) {
        setAuthMode('firebase');
      }
    });

    return unsubscribe;
  }, []);

  const recordFailedAttempt = useCallback((email: string, reason: string) => {
    const entry: LocalAuthLogEntry = {
      id: `AUTH-${Date.now().toString(36).toUpperCase()}`,
      email,
      event: 'LOGIN_FAILED',
      timestamp: new Date().toISOString(),
      detail: reason,
    };
    setFailedAuthLogs((prev) => {
      const next = [entry, ...prev].slice(0, 50);
      saveLocalAuthLogs(next);
      return next;
    });

    void fetch('/api/auth/failed-attempt', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, reason }),
    }).catch(() => undefined);
  }, []);

  const login = useCallback(
    async (rawEmail: string, password: string): Promise<LoginResult> => {
      const email = rawEmail.trim();
      if (!firebaseAuth) {
        return {
          ok: false,
          message: 'Auth Firebase non configurata — modalità demo attiva.',
        };
      }
      try {
        await signInWithEmailAndPassword(firebaseAuth, email, password);
        setMfaPending(null);
        setAuthMode('firebase');
        return { ok: true, message: 'Accesso effettuato con successo.' };
      } catch (error: unknown) {
        const firebaseCode =
          typeof error === 'object' && error !== null && 'code' in error
            ? String((error as { code: unknown }).code)
            : '';

        if (firebaseCode === 'auth/multi-factor-auth-required') {
          const resolver = getMultiFactorResolver(
            firebaseAuth,
            error as Parameters<typeof getMultiFactorResolver>[1]
          );
          const totpHint =
            resolver.hints.find(
              (h) => h.factorId === TotpMultiFactorGenerator.FACTOR_ID
            ) ?? resolver.hints[0];

          if (!totpHint) {
            return {
              ok: false,
              message: 'Secondo fattore MFA richiesto ma nessun fattore TOTP trovato.',
            };
          }

          setMfaPending({
            resolver,
            email,
            hintUid: totpHint.uid,
            displayName: totpHint.displayName ?? 'Authenticator TOTP',
          });
          return {
            ok: false,
            mfaRequired: true,
            message: 'Inserisci il codice a 6 cifre della tua app Authenticator (TOTP).',
          };
        }

        const errMessage =
          error instanceof Error ? error.message : 'Credenziali email o password non valide.';
        recordFailedAttempt(email, firebaseCode || errMessage);
        return {
          ok: false,
          message: 'Accesso non riuscito: verifica email e password.',
        };
      }
    },
    [recordFailedAttempt]
  );

  const verifyTotpSignIn = useCallback(
    async (code: string): Promise<LoginResult> => {
      if (!mfaPending) {
        return { ok: false, message: 'Nessuna verifica 2FA TOTP in corso.' };
      }
      const cleanCode = code.trim().replace(/\s+/g, '');
      if (!/^\d{6}$/.test(cleanCode)) {
        return { ok: false, message: 'Inserisci un codice TOTP valido a 6 cifre.' };
      }
      try {
        const assertion = TotpMultiFactorGenerator.assertionForSignIn(
          mfaPending.hintUid,
          cleanCode
        );
        await mfaPending.resolver.resolveSignIn(assertion);
        setMfaPending(null);
        setAuthMode('firebase');
        return { ok: true, message: 'Verifica 2FA TOTP completata.' };
      } catch (error) {
        const reason = error instanceof Error ? error.message : 'TOTP_INVALID';
        recordFailedAttempt(mfaPending.email, `TOTP_INVALID:${reason}`);
        return { ok: false, message: 'Codice TOTP non valido o scaduto.' };
      }
    },
    [mfaPending, recordFailedAttempt]
  );

  const registerAccount = useCallback(
    async (
      rawEmail: string,
      password: string,
      fullName: string
    ): Promise<{ ok: boolean; message: string }> => {
      const email = rawEmail.trim();
      if (!firebaseAuth) {
        return {
          ok: false,
          message: 'Auth Firebase non configurata in locale — registrazione salvata in modalità locale.',
        };
      }
      try {
        const cred = await createUserWithEmailAndPassword(firebaseAuth, email, password);
        if (fullName.trim()) {
          await updateProfile(cred.user, { displayName: fullName.trim() }).catch(() => undefined);
        }
        setUser(cred.user);
        setMfaPending(null);
        setAuthMode('firebase');
        return { ok: true, message: 'Account Firebase creato correttamente.' };
      } catch (error: unknown) {
        const code =
          typeof error === 'object' && error !== null && 'code' in error
            ? String((error as { code: unknown }).code)
            : '';
        if (code === 'auth/email-already-in-use') {
          return { ok: false, message: 'Questa email risulta già registrata. Esegui il login.' };
        }
        if (code === 'auth/weak-password') {
          return { ok: false, message: 'Password troppo debole: usa almeno 8 caratteri.' };
        }
        return {
          ok: false,
          message:
            error instanceof Error ? error.message : 'Impossibile creare l’account Firebase.',
        };
      }
    },
    []
  );

  const cancelMfaChallenge = useCallback(() => {
    setMfaPending(null);
  }, []);

  const logout = useCallback(async () => {
    setMfaPending(null);
    if (firebaseAuth) {
      await signOut(firebaseAuth).catch(() => undefined);
    }
    setUser(null);
  }, []);

  const resetPassword = useCallback(
    async (rawEmail: string): Promise<{ ok: boolean; message: string }> => {
      const email = rawEmail.trim();
      if (!email || !email.includes('@')) {
        return { ok: false, message: 'Inserisci un indirizzo email valido.' };
      }
      if (!firebaseAuth) {
        return {
          ok: false,
          message: 'Auth Firebase non configurata — modalità demo attiva.',
        };
      }
      try {
        await sendPasswordResetEmail(firebaseAuth, email);
        return {
          ok: true,
          message: `Email di reimpostazione password inviata a ${email}.`,
        };
      } catch {
        return {
          ok: false,
          message: 'Impossibile inviare il link di reset password. Controlla l’indirizzo.',
        };
      }
    },
    []
  );

  const startTotpEnrollment = useCallback(async (): Promise<TotpEnrollmentPayload> => {
    if (!firebaseAuth?.currentUser) {
      throw new Error('Devi prima accedere con Email/Password Firebase per attivare la 2FA TOTP.');
    }
    const session = await multiFactor(firebaseAuth.currentUser).getSession();
    const secret = await TotpMultiFactorGenerator.generateSecret(session);
    const emailLabel = firebaseAuth.currentUser.email || 'utente@lar-rete.it';
    const qrCodeUrl = secret.generateQrCodeUrl(emailLabel, 'L.A.R. Smart Network');
    return {
      secret,
      qrCodeUrl,
      manualKey: secret.secretKey,
    };
  }, []);

  const completeTotpEnrollment = useCallback(
    async (
      secret: TotpSecret,
      verificationCode: string,
      displayName = 'L.A.R. Authenticator'
    ): Promise<{ ok: boolean; message: string }> => {
      if (!firebaseAuth?.currentUser) {
        return { ok: false, message: 'Utente non autenticato.' };
      }
      const cleanCode = verificationCode.trim().replace(/\s+/g, '');
      if (!/^\d{6}$/.test(cleanCode)) {
        return { ok: false, message: 'Codice TOTP a 6 cifre obbligatorio.' };
      }
      try {
        const assertion = TotpMultiFactorGenerator.assertionForEnrollment(secret, cleanCode);
        await multiFactor(firebaseAuth.currentUser).enroll(assertion, displayName);
        const token = await firebaseAuth.currentUser.getIdToken(true);
        await fetch('/api/users/me/2fa-status', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({ enabled: true }),
        }).catch(() => undefined);

        return { ok: true, message: 'Autenticazione a due fattori (TOTP) attivata con successo.' };
      } catch (error) {
        const detail = error instanceof Error ? error.message : 'Verifica TOTP non riuscita.';
        return { ok: false, message: `Attivazione TOTP fallita: ${detail}` };
      }
    },
    []
  );

  const getIdToken = useCallback(async (): Promise<string | null> => {
    if (!firebaseAuth) return null;
    await firebaseAuth.authStateReady();
    if (!firebaseAuth.currentUser) return null;
    return firebaseAuth.currentUser.getIdToken();
  }, []);

  const enableDemoMode = useCallback(() => {
    setAuthMode('demo');
    setMfaPending(null);
  }, []);

  const demoNotice = !isFirebaseConfigured
    ? 'Auth Firebase non configurata — modalità demo attiva'
    : authMode === 'demo' && !user
      ? 'Modalità demo (localStorage) attiva — accesso offline o senza sessione Firebase'
      : null;

  return (
    <AuthContext.Provider
      value={{
        user,
        authReady,
        isFirebaseConfigured,
        authMode,
        demoNotice,
        mfaPending,
        failedAuthLogs,
        login,
        registerAccount,
        verifyTotpSignIn,
        cancelMfaChallenge,
        logout,
        resetPassword,
        startTotpEnrollment,
        completeTotpEnrollment,
        getIdToken,
        enableDemoMode,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth deve essere utilizzato dentro AuthProvider');
  }
  return ctx;
}
